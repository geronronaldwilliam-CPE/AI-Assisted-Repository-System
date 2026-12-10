import asyncio
import json
import logging
import os
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Response, WebSocket, WebSocketDisconnect
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from ai_assistant import generate_ai_reply
from gitea import (
    GiteaRequestError,
    GiteaSyncResult,
    compensate_project_sync,
    delete_gitea_repo,
    get_repo_commit_diff,
    get_repo_file_content,
    list_repo_tree,
    slugify_repo_name,
    sync_additional_files_to_gitea,
    sync_project_to_gitea_result,
)
from auth import (
    check_login_attempt,
    clear_login_attempts,
    decode_session,
    encode_session,
    get_current_user,
    hash_password,
    record_failed_login,
    require_admin,
    verify_password,
)
from config import ALLOWED_ORIGINS, GITEA_OWNER, GITEA_TOKEN, GITEA_URL, SESSION_COOKIE_NAME
from database import get_db, SessionLocal
from docker_engine import (
    build_docker_image,
    get_docker_status,
    run_docker_container,
    stop_docker_container,
)
from hardware import (
    detect_serial_ports,
    get_arduino_cli_bin,
    open_serial_port,
    register_serial_session,
    run_arduino_cli,
    unregister_serial_session,
)
from models import ActivityModel, CommitModel, ProjectModel, UserModel
from schemas import (
    AdminReview,
    AiChatRequest,
    DockerRequest,
    HardwareRequest,
    LoginRequest,
    ProjectCreate,
    ProjectUpdate,
    RegisterRequest,
    _validate_safe_relative_path,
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


def _parse_files_json(raw: Optional[str]) -> list[dict]:
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            return [
                {
                    "path": str(item.get("path", "")),
                    "content": str(item.get("content", "")),
                    "encoding": item.get("encoding", "utf8"),
                }
                for item in parsed
                if isinstance(item, dict) and item.get("path")
            ]
    except (ValueError, TypeError):
        pass
    return []


def _build_extra_gitea_files(
    entry_file: str,
    readme: str,
    extra_files: list[dict],
) -> list[dict]:
    collected: list[dict] = []
    seen = {entry_file.strip().lower()}
    if readme.strip():
        collected.append({"path": "README.md", "content": readme, "encoding": "utf8"})
        seen.add("readme.md")
    for item in extra_files:
        path = str(item.get("path", "")).strip()
        if not path or path.lower() in seen:
            continue
        collected.append(
            {
                "path": path,
                "content": str(item.get("content", "")),
                "encoding": item.get("encoding", "utf8"),
            }
        )
        seen.add(path.lower())
    return collected


def _get_authorized_project(
    db: Session,
    project_id: int,
    current_user: dict,
) -> ProjectModel:
    proj = db.query(ProjectModel).filter(ProjectModel.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    if (
        current_user["role"] == "Student"
        and proj.ownerEmail != current_user["email"]
    ):
        raise HTTPException(
            status_code=403,
            detail="You do not have access to this repository.",
        )
    return proj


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
        "readme": getattr(p, "readme", "") or "",
        "files": _parse_files_json(getattr(p, "filesJson", "[]")),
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


@router.post("/api/register", status_code=201)
def register(data: RegisterRequest, response: Response, db: Session = Depends(get_db)):
    from config import SESSION_COOKIE_NAME, SESSION_MAX_AGE

    existing = db.query(UserModel).filter(UserModel.email == data.email).first()
    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="An account with this institutional email already exists.",
        )

    new_user = UserModel(
        email=data.email,
        name=data.name,
        role="Student",
        studentId=data.studentId,
        passwordHash=hash_password(data.password),
        isActive=1,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    user = {
        "name": new_user.name,
        "email": new_user.email,
        "role": new_user.role,
        "studentId": new_user.studentId,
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

    extra_files_payload = [item.model_dump() for item in project.files]
    new_proj = ProjectModel(
        name=project.name,
        desc=project.desc,
        device=project.device,
        file=project.file,
        code=project.code,
        readme=project.readme,
        filesJson=json.dumps(extra_files_payload),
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
    extra_gitea_files = _build_extra_gitea_files(
        project.file, project.readme, extra_files_payload
    )
    if extra_gitea_files:
        try:
            sync_additional_files_to_gitea(
                repo_name=project.name,
                files=extra_gitea_files,
                commit_msg=commit_msg,
                owner_name=owner_name,
                owner_email=owner_email,
            )
        except GiteaRequestError as error:
            logger.warning("gitea_additional_files_sync_failed error=%s", error)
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

    extra_files_payload = [item.model_dump() for item in data.files]
    try:
        proj.name = data.name
        proj.desc = data.desc
        proj.device = data.device
        proj.file = data.file
        proj.code = data.code
        proj.readme = data.readme
        proj.filesJson = json.dumps(extra_files_payload)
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
    extra_gitea_files = _build_extra_gitea_files(
        data.file, data.readme, extra_files_payload
    )
    if extra_gitea_files:
        try:
            sync_additional_files_to_gitea(
                repo_name=data.name,
                files=extra_gitea_files,
                commit_msg=commit_msg,
                owner_name=project_owner_name,
                owner_email=project_owner_email,
            )
        except GiteaRequestError as error:
            logger.warning("gitea_additional_files_sync_failed error=%s", error)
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
    return run_arduino_cli(
        code=req.code,
        device=req.device,
        port=None,
        upload=False,
        extra_files=[item.model_dump() for item in req.files],
    )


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
        extra_files=[item.model_dump() for item in req.files],
    )


@router.websocket("/api/hardware/serial/ws")
async def serial_monitor_ws(
    websocket: WebSocket,
    port: str = "",
    baud: int = 115200,
):
    origin = websocket.headers.get("origin")
    if origin and origin not in ALLOWED_ORIGINS:
        await websocket.close(code=4403)
        return

    cookie_value = websocket.cookies.get(SESSION_COOKIE_NAME)
    if not cookie_value or not decode_session(cookie_value):
        await websocket.close(code=4401)
        return

    await websocket.accept()

    target_port = port.strip()
    if not target_port:
        detected = detect_serial_ports()
        if not detected:
            await websocket.send_json(
                {
                    "type": "error",
                    "message": "[ERROR] No USB COM port detected. Plug in your board and click Scan Ports.",
                }
            )
            await websocket.close(code=1000)
            return
        target_port = detected[0]["port"]

    try:
        ser = open_serial_port(target_port, baud=baud)
    except Exception as exc:
        await websocket.send_json(
            {
                "type": "error",
                "message": f"[ERROR] Unable to open {target_port} @ {baud} baud: {exc}",
            }
        )
        await websocket.close(code=1011)
        return

    stop_event = register_serial_session(target_port)
    await websocket.send_json(
        {
            "type": "status",
            "message": f"[SERIAL CONNECTED] Streaming {target_port} @ {baud} baud...",
            "port": target_port,
            "baud": baud,
        }
    )

    async def read_serial_loop():
        try:
            while not stop_event.is_set():
                waiting = ser.in_waiting
                if waiting > 0:
                    raw = ser.read(min(waiting, 4096))
                    if raw:
                        text = raw.decode("utf-8", errors="replace")
                        await websocket.send_json({"type": "data", "text": text})
                else:
                    await asyncio.sleep(0.05)
        except Exception:
            pass

    async def read_ws_loop():
        try:
            while not stop_event.is_set():
                msg = await websocket.receive_text()
                payload_text = msg
                try:
                    parsed = json.loads(msg)
                    if isinstance(parsed, dict) and parsed.get("type") == "write":
                        payload_text = str(parsed.get("data", ""))
                except ValueError:
                    pass
                if payload_text:
                    ser.write((payload_text.rstrip("\r\n") + "\n").encode("utf-8"))
        except WebSocketDisconnect:
            stop_event.set()
        except Exception:
            stop_event.set()

    reader_task = asyncio.create_task(read_serial_loop())
    writer_task = asyncio.create_task(read_ws_loop())
    try:
        await asyncio.wait(
            {reader_task, writer_task},
            return_when=asyncio.FIRST_COMPLETED,
        )
    finally:
        stop_event.set()
        reader_task.cancel()
        writer_task.cancel()
        unregister_serial_session(target_port, stop_event)
        try:
            ser.close()
        except Exception:
            pass
        try:
            await websocket.send_json(
                {
                    "type": "status",
                    "message": f"[SERIAL DISCONNECTED] Closed {target_port}.",
                }
            )
            await websocket.close()
        except Exception:
            pass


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
    return build_docker_image(
        repo_name=req.repoName,
        dockerfile_code=req.code,
        extra_files=[item.model_dump() for item in req.files],
    )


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
        extra_files=[item.model_dump() for item in req.files],
    )


@router.post("/api/docker/stop")
def stop_docker_endpoint(
    req: DockerRequest,
    current_user: dict = Depends(get_current_user),
):
    del current_user
    return stop_docker_container(repo_name=req.repoName)


# ==================== IN-APP GITEA TREE, FILE & DIFF VIEWER ====================
@router.get("/api/projects/{project_id}/files")
def get_project_files(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    proj = _get_authorized_project(db, project_id, current_user)
    local_files = _parse_files_json(getattr(proj, "filesJson", "[]"))
    readme_text = getattr(proj, "readme", "") or ""

    entries: list[dict] = [{"path": proj.file, "source": "entry"}]
    seen = {proj.file.lower()}
    if readme_text.strip() and "readme.md" not in seen:
        entries.append({"path": "README.md", "source": "readme"})
        seen.add("readme.md")
    for item in local_files:
        p = item["path"]
        if p.lower() not in seen:
            entries.append({"path": p, "source": "folder"})
            seen.add(p.lower())

    try:
        gitea_tree = list_repo_tree(proj.name)
        for node in gitea_tree:
            p = node["path"]
            if p.lower() not in seen:
                entries.append({"path": p, "source": "gitea"})
                seen.add(p.lower())
    except GiteaRequestError:
        pass

    return {"files": entries}


@router.get("/api/projects/{project_id}/file")
def get_project_file_detail(
    project_id: int,
    path: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    proj = _get_authorized_project(db, project_id, current_user)
    try:
        safe_path = _validate_safe_relative_path(path, "File path")
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if safe_path.lower() == proj.file.lower():
        return {"path": safe_path, "content": proj.code, "encoding": "utf8", "source": "database"}
    if safe_path.lower() == "readme.md" and (getattr(proj, "readme", "") or "").strip():
        return {"path": safe_path, "content": proj.readme, "encoding": "utf8", "source": "database"}

    for item in _parse_files_json(getattr(proj, "filesJson", "[]")):
        if item["path"].lower() == safe_path.lower():
            return {
                "path": item["path"],
                "content": item["content"],
                "encoding": item["encoding"],
                "source": "database",
            }

    try:
        remote_content = get_repo_file_content(proj.name, safe_path)
    except GiteaRequestError:
        remote_content = None
    if remote_content is None:
        raise HTTPException(status_code=404, detail="File not found in repository.")
    return {
        "path": safe_path,
        "content": remote_content["content"],
        "encoding": remote_content["encoding"],
        "source": "gitea",
    }


@router.get("/api/projects/{project_id}/commits/{sha}/diff")
def get_project_commit_diff_endpoint(
    project_id: int,
    sha: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    proj = _get_authorized_project(db, project_id, current_user)
    clean_sha = sha.strip()
    if not clean_sha or not all(c in "0123456789abcdefABCDEF" for c in clean_sha):
        raise HTTPException(status_code=400, detail="Invalid commit SHA.")
    diff_text = get_repo_commit_diff(proj.name, clean_sha)
    return {
        "sha": clean_sha,
        "available": diff_text is not None,
        "diff": diff_text or "",
    }


# ==================== AI CODE REVIEWER ENDPOINT ====================
@router.post("/api/ai/chat")
def ai_chat(
    req: AiChatRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    active_repo_dict: Optional[dict] = None
    projects_summary: list[dict] = []

    if req.projectId is not None:
        proj = _get_authorized_project(db, req.projectId, current_user)
        active_repo_dict = serialize_project(proj)
    else:
        query = db.query(ProjectModel)
        if current_user["role"] == "Student":
            query = query.filter(ProjectModel.ownerEmail == current_user["email"])
        projects_summary = [
            {
                "name": p.name,
                "device": p.device,
                "status": p.status,
                "ownerName": p.ownerName,
            }
            for p in query.order_by(ProjectModel.id.desc()).all()
        ]

    return generate_ai_reply(
        user=current_user,
        message=req.message,
        active_repo=active_repo_dict,
        projects_summary=projects_summary,
        deploy_logs=req.deployLogs,
        history=[item.model_dump() for item in req.history],
    )
