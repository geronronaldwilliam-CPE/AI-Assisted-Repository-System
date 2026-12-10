import logging
import os
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from gitea import (
    GiteaRequestError,
    GiteaSyncResult,
    compensate_project_sync,
    delete_gitea_repo,
    slugify_repo_name,
    sync_project_to_gitea_result,
)
from auth import (
    check_login_attempt,
    clear_login_attempts,
    encode_session,
    get_current_user,
    hash_password,
    record_failed_login,
    require_admin,
    verify_password,
)
from config import GITEA_OWNER, GITEA_TOKEN, GITEA_URL
from database import get_db, SessionLocal
from docker_engine import (
    build_docker_image,
    get_docker_status,
    run_docker_container,
    stop_docker_container,
)
from hardware import detect_serial_ports, get_arduino_cli_bin, run_arduino_cli
from models import ActivityModel, CommitModel, ProjectModel, UserModel
from schemas import (
    AdminReview,
    DockerRequest,
    HardwareRequest,
    LoginRequest,
    ProjectCreate,
    ProjectUpdate,
)


router = APIRouter()
logger = logging.getLogger("cpehub.routes")


def compensate_gitea_after_database_failure(
    result: GiteaSyncResult,
    owner_name: str,
    owner_email: str,
    operation: str,
    database_error: SQLAlchemyError,
) -> None:
    try:
        compensate_project_sync(
            result,
            owner_name,
            owner_email,
            f"Restore Gitea after failed database {operation}",
        )
    except GiteaRequestError as compensation_error:
        logger.exception(
            "database_gitea_compensation_failed operation=%s",
            operation,
        )
        raise HTTPException(
            status_code=500,
            detail=(
                "The database operation failed and Gitea could not be restored. "
                "Administrator reconciliation is required."
            ),
        ) from compensation_error
    logger.error(
        "database_operation_failed_gitea_compensated operation=%s error_type=%s",
        operation,
        type(database_error).__name__,
    )
    raise HTTPException(
        status_code=500,
        detail=f"The database {operation} failed; the Gitea change was reverted.",
    ) from database_error


def ensure_gitea_sync_confirmed(
    result: GiteaSyncResult, owner_name: str, owner_email: str
) -> str:
    if result.commit_sha:
        return result.commit_sha
    try:
        compensate_project_sync(
            result,
            owner_name,
            owner_email,
            "Restore repository after an unconfirmed Gitea synchronization",
        )
    except GiteaRequestError as compensation_error:
        logger.exception("gitea_unconfirmed_sync_compensation_failed")
        raise HTTPException(
            status_code=502,
            detail=(
                "Gitea did not confirm the repository update and automatic "
                "compensation failed. Administrator reconciliation is required."
            ),
        ) from compensation_error
    raise HTTPException(
        status_code=502,
        detail="Gitea did not confirm the repository update.",
    )


def days_ago(n: int) -> str:
    return (datetime.now() - timedelta(days=n)).strftime("%Y-%m-%d")


def seed_initial_data():
    db = SessionLocal()
    try:
        if db.query(ProjectModel).count() == 0:
            p1 = ProjectModel(
                name="esp32-smart-irrigation",
                desc="Automated soil moisture monitoring and water pump controller using ESP32.",
                device="ESP32",
                file="main.ino",
                code='#include <WiFi.h>\n\nconst int moisturePin = 34;\nconst int relayPin = 26;\n\nvoid setup() {\n  Serial.begin(115200);\n  pinMode(relayPin, OUTPUT);\n}\n\nvoid loop() {\n  int moisture = analogRead(moisturePin);\n  if (moisture < 1500) digitalWrite(relayPin, HIGH);\n  else digitalWrite(relayPin, LOW);\n  delay(2000);\n}',
                ownerEmail="2320553@ub.edu.ph",
                ownerName="William",
                ownerId="2320553",
                status="Approved",
                profRemarks="Clean relay logic. Ready for hardware bench testing.",
                updatedAt=days_ago(1),
            )
            db.add(p1)
            db.flush()
            db.add_all(
                [
                    CommitModel(
                        project_id=p1.id,
                        version="v1.1",
                        message="Added threshold calibration",
                        date=days_ago(1),
                    ),
                    CommitModel(
                        project_id=p1.id,
                        version="v1.0",
                        message="Initial ESP32 sensor setup",
                        date=days_ago(5),
                    ),
                ]
            )
            db.add_all(
                [
                    ActivityModel(
                        email="2320553@ub.edu.ph",
                        date=days_ago(5),
                        count=2,
                    ),
                    ActivityModel(
                        email="2320553@ub.edu.ph",
                        date=days_ago(1),
                        count=3,
                    ),
                ]
            )
            db.commit()
    finally:
        db.close()


def seed_provisioned_users():
    db = SessionLocal()
    try:
        accounts = [
            {
                "email": os.getenv("STUDENT_EMAIL", ""),
                "name": os.getenv("STUDENT_NAME", "William"),
                "role": "Student",
                "studentId": os.getenv("STUDENT_ID", "2320553"),
                "password": os.getenv("STUDENT_PASSWORD", ""),
            },
            {
                "email": os.getenv("ADMIN_EMAIL", ""),
                "name": os.getenv("ADMIN_NAME", "Engr. Oscar Magtibay"),
                "role": "Admin",
                "studentId": "FACULTY-01",
                "password": os.getenv("ADMIN_PASSWORD", ""),
            },
        ]
        changed = False
        for account in accounts:
            email = account["email"].strip().lower()
            password = account["password"]
            if not email or not password:
                continue
            user = db.query(UserModel).filter(UserModel.email == email).first()
            if user is None:
                db.add(
                    UserModel(
                        email=email,
                        name=account["name"],
                        role=account["role"],
                        studentId=account["studentId"],
                        passwordHash=hash_password(password),
                        isActive=1,
                    )
                )
                changed = True
            elif (
                user.name != account["name"]
                or user.role != account["role"]
                or user.studentId != account["studentId"]
                or not verify_password(user.passwordHash, password)
            ):
                user.name = account["name"]
                user.role = account["role"]
                user.studentId = account["studentId"]
                user.passwordHash = hash_password(password)
                changed = True
        if changed:
            db.commit()
    finally:
        db.close()


def record_activity(db: Session, email: str):
    today = datetime.now().strftime("%Y-%m-%d")
    entry = (
        db.query(ActivityModel)
        .filter(ActivityModel.email == email, ActivityModel.date == today)
        .first()
    )
    if entry:
        entry.count += 1
    else:
        db.add(ActivityModel(email=email, date=today, count=1))


def serialize_project(p: ProjectModel):
    sorted_commits = sorted(p.commits, key=lambda c: c.id, reverse=True)
    slug = slugify_repo_name(p.name)
    return {
        "id": p.id,
        "name": p.name,
        "desc": p.desc,
        "device": p.device,
        "file": p.file,
        "code": p.code,
        "ownerEmail": p.ownerEmail,
        "ownerName": p.ownerName,
        "ownerId": p.ownerId,
        "status": p.status,
        "profRemarks": p.profRemarks,
        "updatedAt": p.updatedAt,
        "giteaUrl": f"{GITEA_URL}/{GITEA_OWNER}/{slug}",
        "cloneUrl": f"{GITEA_URL}/{GITEA_OWNER}/{slug}.git",
        "commits": [
            {"version": c.version, "message": c.message, "date": c.date}
            for c in sorted_commits
        ],
    }


@router.post("/api/login")
def login(data: LoginRequest, response: Response):
    from config import SESSION_COOKIE_NAME, SESSION_MAX_AGE

    email = data.email.strip().lower()
    if check_login_attempt(email):
        raise HTTPException(
            status_code=429,
            detail="Too many login attempts. Try again later.",
        )

    db = SessionLocal()
    try:
        account = db.query(UserModel).filter(UserModel.email == email).first()
    finally:
        db.close()

    if (
        account is None
        or account.isActive != 1
        or not verify_password(account.passwordHash, data.password)
    ):
        record_failed_login(email)
        raise HTTPException(status_code=401, detail="Invalid UB credentials.")

    clear_login_attempts(email)
    user = {
        "name": account.name,
        "email": account.email,
        "role": account.role,
        "studentId": account.studentId,
    }
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=encode_session(user),
        httponly=True,
        samesite="lax",
        max_age=SESSION_MAX_AGE,
        path="/",
    )
    return {"status": "success", "user": user}


@router.get("/api/me")
def current_session(current_user: dict = Depends(get_current_user)):
    return {"status": "success", "user": current_user}


@router.post("/api/logout")
def logout(response: Response):
    from config import SESSION_COOKIE_NAME

    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    return {"status": "success"}


@router.get("/api/projects")
def get_projects(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    query = db.query(ProjectModel)
    if current_user["role"] == "Student":
        query = query.filter(ProjectModel.ownerEmail == current_user["email"])
    projects = query.order_by(ProjectModel.id.desc()).all()
    return [serialize_project(p) for p in projects]


@router.post("/api/projects")
def create_project(
    project: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] != "Student":
        raise HTTPException(
            status_code=403,
            detail="Only students can enroll repositories.",
        )

    owner_email = current_user["email"]
    owner_name = current_user["name"]
    owner_id = current_user["studentId"]
    today = datetime.now().strftime("%Y-%m-%d")
    commit_msg = "Initial repository enrollment"

    try:
        gitea_result = sync_project_to_gitea_result(
            repo_name=project.name,
            desc=project.desc,
            file_path=project.file,
            code=project.code,
            commit_msg=commit_msg,
            owner_name=owner_name,
            owner_email=owner_email,
        )
    except GiteaRequestError as error:
        raise HTTPException(
            status_code=502,
            detail="Repository could not be synchronized with Gitea.",
        ) from error
    git_sha = (
        ensure_gitea_sync_confirmed(gitea_result, owner_name, owner_email)
        if GITEA_TOKEN
        else None
    )
    version_tag = f"v1.0 ({git_sha})" if git_sha else "v1.0"

    new_proj = ProjectModel(
        name=project.name,
        desc=project.desc,
        device=project.device,
        file=project.file,
        code=project.code,
        ownerEmail=owner_email,
        ownerName=owner_name,
        ownerId=owner_id,
        status="Pending Review",
        profRemarks="",
        updatedAt=today,
    )
    try:
        db.add(new_proj)
        db.flush()
        db.add(
            CommitModel(
                project_id=new_proj.id,
                version=version_tag,
                message=commit_msg,
                date=today,
            )
        )
        record_activity(db, owner_email)
        db.commit()
    except SQLAlchemyError as error:
        db.rollback()
        compensate_gitea_after_database_failure(
            gitea_result,
            owner_name,
            owner_email,
            "create",
            error,
        )
    db.refresh(new_proj)
    return serialize_project(new_proj)


@router.put("/api/projects/{project_id}")
def update_project(
    project_id: int,
    data: ProjectUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    today = datetime.now().strftime("%Y-%m-%d")
    proj = db.query(ProjectModel).filter(ProjectModel.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    if (
        current_user["role"] != "Student"
        or proj.ownerEmail != current_user["email"]
    ):
        raise HTTPException(
            status_code=403,
            detail="Only the repository owner can update this project.",
        )
    project_owner_name = proj.ownerName
    project_owner_email = proj.ownerEmail

    commit_msg = data.commitMessage or "Updated source code"
    try:
        gitea_result = sync_project_to_gitea_result(
            repo_name=data.name,
            desc=data.desc,
            file_path=data.file,
            code=data.code,
            commit_msg=commit_msg,
            owner_name=project_owner_name,
            owner_email=project_owner_email,
        )
    except GiteaRequestError as error:
        raise HTTPException(
            status_code=502,
            detail="Repository update could not be synchronized with Gitea.",
        ) from error
    git_sha = (
        ensure_gitea_sync_confirmed(
            gitea_result, project_owner_name, project_owner_email
        )
        if GITEA_TOKEN
        else None
    )

    try:
        proj.name = data.name
        proj.desc = data.desc
        proj.device = data.device
        proj.file = data.file
        proj.code = data.code
        proj.updatedAt = today

        base_ver = f"v1.{len(proj.commits)}"
        version_tag = f"{base_ver} ({git_sha})" if git_sha else base_ver
        db.add(
            CommitModel(
                project_id=proj.id,
                version=version_tag,
                message=commit_msg,
                date=today,
            )
        )
        record_activity(db, proj.ownerEmail)
        db.commit()
    except SQLAlchemyError as error:
        db.rollback()
        compensate_gitea_after_database_failure(
            gitea_result,
            project_owner_name,
            project_owner_email,
            "update",
            error,
        )
    db.refresh(proj)
    return serialize_project(proj)


@router.put("/api/projects/{project_id}/review")
def review_project(
    project_id: int,
    review: AdminReview,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_admin),
):
    del current_user
    proj = db.query(ProjectModel).filter(ProjectModel.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    proj.status = review.status
    proj.profRemarks = review.profRemarks
    db.commit()
    db.refresh(proj)
    return serialize_project(proj)


@router.delete("/api/projects/{project_id}")
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    proj = db.query(ProjectModel).filter(ProjectModel.id == project_id).first()
    if not proj:
        return {"status": "deleted"}
    if (
        current_user["role"] != "Student"
        or proj.ownerEmail != current_user["email"]
    ):
        raise HTTPException(
            status_code=403,
            detail="Only the repository owner can delete this project.",
        )
    repository_snapshot = {
        "name": proj.name,
        "desc": proj.desc,
        "file": proj.file,
        "code": proj.code,
        "ownerName": proj.ownerName,
        "ownerEmail": proj.ownerEmail,
    }
    try:
        deleted = delete_gitea_repo(repository_snapshot["name"])
    except GiteaRequestError as error:
        raise HTTPException(
            status_code=502,
            detail="Gitea repository could not be deleted.",
        ) from error
    if not deleted:
        raise HTTPException(
            status_code=502,
            detail="Gitea repository could not be deleted.",
        )
    try:
        db.delete(proj)
        db.commit()
    except SQLAlchemyError as error:
        db.rollback()
        detail = "The database deletion failed; the database rollback preserved the project."
        if GITEA_TOKEN:
            try:
                restored = sync_project_to_gitea_result(
                    repo_name=repository_snapshot["name"],
                    desc=repository_snapshot["desc"],
                    file_path=repository_snapshot["file"],
                    code=repository_snapshot["code"],
                    commit_msg="Restore repository after failed database deletion",
                    owner_name=repository_snapshot["ownerName"],
                    owner_email=repository_snapshot["ownerEmail"],
                )
                if not restored.commit_sha:
                    raise GiteaRequestError(
                        "Gitea did not confirm repository restoration."
                    )
            except GiteaRequestError as compensation_error:
                logger.exception(
                    "database_gitea_compensation_failed operation=delete"
                )
                raise HTTPException(
                    status_code=500,
                    detail=(
                        "The database deletion failed and Gitea could not be restored. "
                        "Administrator reconciliation is required."
                    ),
                ) from compensation_error
            detail = (
                "The database deletion failed; the Gitea repository content was restored. "
                "Its prior remote commit history could not be restored."
            )
        logger.error(
            "database_operation_failed operation=delete external_compensation_enabled=%s error_type=%s",
            bool(GITEA_TOKEN),
            type(error).__name__,
        )
        raise HTTPException(
            status_code=500,
            detail=detail,
        ) from error
    return {"status": "deleted"}


@router.get("/api/activity/{email}")
def get_activity(
    email: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if (
        current_user["role"] == "Student"
        and email.lower() != current_user["email"].lower()
    ):
        raise HTTPException(
            status_code=403,
            detail="You cannot view another student's activity.",
        )
    logs = db.query(ActivityModel).filter(ActivityModel.email == email).all()
    return [
        {"email": a.email, "date": a.date, "count": a.count}
        for a in logs
    ]


@router.get("/api/hardware/ports")
def list_hardware_ports(current_user: dict = Depends(get_current_user)):
    del current_user
    cli_bin = get_arduino_cli_bin()
    return {
        "status": "ready" if cli_bin else "unavailable",
        "cliInstalled": bool(cli_bin),
        "cliPath": cli_bin,
        "ports": detect_serial_ports(),
    }


@router.post("/api/hardware/compile")
def compile_hardware_sketch(
    req: HardwareRequest,
    current_user: dict = Depends(get_current_user),
):
    del current_user
    return run_arduino_cli(code=req.code, device=req.device, port=None, upload=False)


@router.post("/api/hardware/upload")
def upload_hardware_sketch(
    req: HardwareRequest,
    current_user: dict = Depends(get_current_user),
):
    del current_user
    return run_arduino_cli(
        code=req.code,
        device=req.device,
        port=req.port,
        upload=True,
    )


@router.get("/api/docker/status")
def docker_status(current_user: dict = Depends(get_current_user)):
    del current_user
    return get_docker_status()


@router.post("/api/docker/build")
def build_docker_endpoint(
    req: DockerRequest,
    current_user: dict = Depends(get_current_user),
):
    del current_user
    return build_docker_image(repo_name=req.repoName, dockerfile_code=req.code)


@router.post("/api/docker/run")
def run_docker_endpoint(
    req: DockerRequest,
    current_user: dict = Depends(get_current_user),
):
    del current_user
    return run_docker_container(
        repo_name=req.repoName,
        dockerfile_code=req.code,
        host_port=req.hostPort,
    )


@router.post("/api/docker/stop")
def stop_docker_endpoint(
    req: DockerRequest,
    current_user: dict = Depends(get_current_user),
):
    del current_user
    return stop_docker_container(repo_name=req.repoName)
