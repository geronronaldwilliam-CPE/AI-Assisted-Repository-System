import os
import re
import json
import base64
import shutil
import tempfile
import subprocess
import urllib.request
import urllib.error
from datetime import datetime, timedelta
from typing import Optional
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import create_engine, Column, Integer, String, Text, ForeignKey
from sqlalchemy.orm import declarative_base, sessionmaker, Session, relationship

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
GITEA_URL = os.getenv("GITEA_URL")
GITEA_OWNER = os.getenv("GITEA_OWNER")
GITEA_TOKEN = os.getenv("GITEA_TOKEN")
ARDUINO_CLI_PATH = os.getenv("ARDUINO_CLI_PATH", r"C:\arduino-cli\arduino-cli.exe")

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# ==================== POSTGRESQL DATABASE TABLES ====================
class ProjectModel(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    desc = Column(Text, nullable=False)
    device = Column(String(50), nullable=False)
    file = Column(String(150), nullable=False)
    code = Column(Text, nullable=False)
    ownerEmail = Column(String(150), nullable=False)
    ownerName = Column(String(150), nullable=False)
    ownerId = Column(String(50), nullable=False)
    status = Column(String(50), default="Pending Review")
    profRemarks = Column(Text, default="")
    updatedAt = Column(String(20), nullable=False)

    commits = relationship("CommitModel", back_populates="project", cascade="all, delete-orphan")


class CommitModel(Base):
    __tablename__ = "commit_logs"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"))
    version = Column(String(20), nullable=False)
    message = Column(Text, nullable=False)
    date = Column(String(20), nullable=False)

    project = relationship("ProjectModel", back_populates="commits")


class ActivityModel(Base):
    __tablename__ = "activity_logs"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(150), index=True, nullable=False)
    date = Column(String(20), index=True, nullable=False)
    count = Column(Integer, default=1)


Base.metadata.create_all(bind=engine)


# ==================== GITEA API INTEGRATION ENGINE ====================
def slugify_repo_name(name: str) -> str:
    clean = re.sub(r"[^a-zA-Z0-9._-]+", "-", name.strip()).strip("-")
    return clean.lower() or "cpehub-project"


def gitea_request(method: str, endpoint: str, payload: Optional[dict] = None):
    if not GITEA_TOKEN:
        return None
    url = f"{GITEA_URL}/api/v1{endpoint}"
    headers = {
        "Authorization": f"token {GITEA_TOKEN}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    data_bytes = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data_bytes, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="ignore")
        print(f"[Gitea API {e.code}] {method} {endpoint}: {err_body}")
        return None
    except Exception as e:
        print(f"[Gitea Offline/Error] {method} {endpoint}: {e}")
        return None


def sync_project_to_gitea(
    repo_name: str,
    desc: str,
    file_path: str,
    code: str,
    commit_msg: str,
    owner_name: str,
    owner_email: str,
) -> Optional[str]:
    slug = slugify_repo_name(repo_name)
    encoded_code = base64.b64encode(code.encode("utf-8")).decode("utf-8")

    # 1. Siguraduhing may repository sa Gitea (gagawa kung wala pa)
    repo_info = gitea_request("GET", f"/repos/{GITEA_OWNER}/{slug}")
    if not repo_info:
        created = gitea_request(
            "POST",
            "/user/repos",
            {
                "name": slug,
                "description": desc,
                "private": False,
                "auto_init": True,
                "default_branch": "main",
            },
        )
        if not created:
            return None

    # 2. I-check kung existing na ang file sa Gitea para makuha ang current blob SHA
    existing_file = gitea_request("GET", f"/repos/{GITEA_OWNER}/{slug}/contents/{file_path}")
    file_payload = {
        "content": encoded_code,
        "message": commit_msg,
        "branch": "main",
        "author": {"name": owner_name, "email": owner_email},
        "committer": {"name": owner_name, "email": owner_email},
    }

    if existing_file and isinstance(existing_file, dict) and existing_file.get("sha"):
        file_payload["sha"] = existing_file["sha"]
        res = gitea_request("PUT", f"/repos/{GITEA_OWNER}/{slug}/contents/{file_path}", file_payload)
    else:
        res = gitea_request("POST", f"/repos/{GITEA_OWNER}/{slug}/contents/{file_path}", file_payload)

    if res and isinstance(res, dict):
        commit_sha = res.get("commit", {}).get("sha", "")
        return commit_sha[:7] if commit_sha else None
    return None


def delete_gitea_repo(repo_name: str):
    slug = slugify_repo_name(repo_name)
    gitea_request("DELETE", f"/repos/{GITEA_OWNER}/{slug}")


# ==================== ARDUINO-CLI HARDWARE ENGINE ====================
def get_arduino_cli_bin() -> Optional[str]:
    if os.path.isfile(ARDUINO_CLI_PATH):
        return ARDUINO_CLI_PATH
    return shutil.which("arduino-cli")


def resolve_fqbn(device: str) -> str:
    d = (device or "").strip().lower()
    if "mega" in d:
        return "arduino:avr:mega"
    if "nano" in d:
        return "arduino:avr:nano"
    if "arduino" in d or "uno" in d:
        return "arduino:avr:uno"
    # Default sa ESP32-WROOM-32 Dev Module
    return "esp32:esp32:esp32"


def detect_serial_ports() -> list[dict]:
    cli_bin = get_arduino_cli_bin()
    if not cli_bin:
        return []
    try:
        proc = subprocess.run(
            [cli_bin, "board", "list", "--format", "json"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=15,
        )
        if proc.returncode != 0 or not proc.stdout.strip():
            return []

        raw = json.loads(proc.stdout)
        entries = raw.get("detected_ports", []) if isinstance(raw, dict) else raw
        ports = []
        for item in entries:
            port_info = item.get("port", {})
            address = port_info.get("address")
            if not address:
                continue
            boards = item.get("matching_boards", [])
            board_name = boards[0].get("name") if boards else port_info.get("protocol_label", "Serial Port (USB)")
            fqbn = boards[0].get("fqbn", "") if boards else ""
            ports.append({
                "port": address,
                "protocol": port_info.get("protocol", "serial"),
                "boardName": board_name,
                "fqbn": fqbn,
            })
        return ports
    except Exception as e:
        print(f"[arduino-cli board list error] {e}")
        return []


def run_arduino_cli(code: str, device: str, port: Optional[str] = None, upload: bool = False) -> dict:
    cli_bin = get_arduino_cli_bin()
    if not cli_bin:
        raise HTTPException(
            status_code=500,
            detail=f"arduino-cli.exe not found at {ARDUINO_CLI_PATH}. Please verify installation.",
        )

    fqbn = resolve_fqbn(device)

    if upload and not port:
        detected = detect_serial_ports()
        if not detected:
            return {
                "success": False,
                "fqbn": fqbn,
                "port": None,
                "logs": "[ERROR] No USB COM port detected. Plug in your ESP32/Arduino board and check Device Manager.",
            }
        port = detected[0]["port"]

    with tempfile.TemporaryDirectory(prefix="cpehub_build_") as tmp_dir:
        # Kailangang kapareho ng pangalan ng folder ang .ino file para tanggapin ng arduino-cli
        sketch_dir = os.path.join(tmp_dir, "cpehub_sketch")
        os.makedirs(sketch_dir, exist_ok=True)
        sketch_file = os.path.join(sketch_dir, "cpehub_sketch.ino")

        with open(sketch_file, "w", encoding="utf-8") as f:
            f.write(code)

        cmd = [cli_bin, "compile", "--fqbn", fqbn]
        if upload and port:
            cmd.extend(["--upload", "-p", port])
        cmd.append(sketch_dir)

        try:
            proc = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=120,
            )
            combined_output = "\n".join(
                part.strip() for part in [proc.stdout, proc.stderr] if part and part.strip()
            )
            action_label = f"Compile & Flash ({port})" if upload else "Verify & Compile"
            header = f"[CPE-HUB HARDWARE] {action_label} | Target FQBN: {fqbn}\n"
            return {
                "success": proc.returncode == 0,
                "fqbn": fqbn,
                "port": port,
                "logs": header + (combined_output or "Completed with no output."),
            }
        except subprocess.TimeoutExpired:
            return {
                "success": False,
                "fqbn": fqbn,
                "port": port,
                "logs": "[TIMEOUT] Compilation/Upload exceeded 120 seconds. Hold the BOOT button on ESP32 if flashing hangs.",
            }


# ==================== FASTAPI APP & CORS ====================
app = FastAPI(title="CPE-Hub V2 PostgreSQL + Gitea + Hardware API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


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
            db.add_all([
                CommitModel(project_id=p1.id, version="v1.1", message="Added threshold calibration", date=days_ago(1)),
                CommitModel(project_id=p1.id, version="v1.0", message="Initial ESP32 sensor setup", date=days_ago(5)),
            ])
            db.add_all([
                ActivityModel(email="2320553@ub.edu.ph", date=days_ago(5), count=2),
                ActivityModel(email="2320553@ub.edu.ph", date=days_ago(1), count=3),
            ])
            db.commit()
    finally:
        db.close()


seed_initial_data()


def record_activity(db: Session, email: str):
    today = datetime.now().strftime("%Y-%m-%d")
    entry = db.query(ActivityModel).filter(ActivityModel.email == email, ActivityModel.date == today).first()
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
        "commits": [{"version": c.version, "message": c.message, "date": c.date} for c in sorted_commits],
    }


# ==================== PYDANTIC SCHEMAS ====================
class LoginRequest(BaseModel):
    email: str
    password: str


class ProjectCreate(BaseModel):
    name: str
    desc: str
    device: str
    file: str
    code: str
    ownerEmail: str
    ownerName: str
    ownerId: str


class ProjectUpdate(BaseModel):
    name: str
    desc: str
    device: str
    file: str
    code: str
    commitMessage: Optional[str] = "Updated source code"


class AdminReview(BaseModel):
    status: str
    profRemarks: str


class HardwareRequest(BaseModel):
    code: str
    device: str = "ESP32"
    port: Optional[str] = None
    file: Optional[str] = "main.ino"


# ==================== API ENDPOINTS ====================
@app.post("/api/login")
def login(data: LoginRequest):
    if data.email == os.getenv("ADMIN_EMAIL") and data.password == os.getenv("ADMIN_PASSWORD"):
        return {
            "status": "success",
            "user": {
                "name": os.getenv("ADMIN_NAME", "Engr. Dela Cruz"),
                "email": data.email,
                "role": "Admin",
                "studentId": "FACULTY-01",
            },
        }
    if data.email == os.getenv("STUDENT_EMAIL") and data.password == os.getenv("STUDENT_PASSWORD"):
        return {
            "status": "success",
            "user": {
                "name": os.getenv("STUDENT_NAME", "William"),
                "email": data.email,
                "role": "Student",
                "studentId": os.getenv("STUDENT_ID", "2320553"),
            },
        }
    raise HTTPException(status_code=401, detail="Invalid UB credentials.")


@app.get("/api/projects")
def get_projects(db: Session = Depends(get_db)):
    projects = db.query(ProjectModel).order_by(ProjectModel.id.desc()).all()
    return [serialize_project(p) for p in projects]


@app.post("/api/projects")
def create_project(project: ProjectCreate, db: Session = Depends(get_db)):
    today = datetime.now().strftime("%Y-%m-%d")
    commit_msg = "Initial repository enrollment"

    # Awtomatikong gumawa ng Gitea repo at mag-commit ng source file
    git_sha = sync_project_to_gitea(
        repo_name=project.name,
        desc=project.desc,
        file_path=project.file,
        code=project.code,
        commit_msg=commit_msg,
        owner_name=project.ownerName,
        owner_email=project.ownerEmail,
    )
    version_tag = f"v1.0 ({git_sha})" if git_sha else "v1.0"

    new_proj = ProjectModel(
        name=project.name,
        desc=project.desc,
        device=project.device,
        file=project.file,
        code=project.code,
        ownerEmail=project.ownerEmail,
        ownerName=project.ownerName,
        ownerId=project.ownerId,
        status="Pending Review",
        profRemarks="",
        updatedAt=today,
    )
    db.add(new_proj)
    db.flush()
    db.add(CommitModel(project_id=new_proj.id, version=version_tag, message=commit_msg, date=today))
    record_activity(db, project.ownerEmail)
    db.commit()
    db.refresh(new_proj)
    return serialize_project(new_proj)


@app.put("/api/projects/{project_id}")
def update_project(project_id: int, data: ProjectUpdate, db: Session = Depends(get_db)):
    today = datetime.now().strftime("%Y-%m-%d")
    proj = db.query(ProjectModel).filter(ProjectModel.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")

    commit_msg = data.commitMessage or "Updated source code"
    git_sha = sync_project_to_gitea(
        repo_name=data.name,
        desc=data.desc,
        file_path=data.file,
        code=data.code,
        commit_msg=commit_msg,
        owner_name=proj.ownerName,
        owner_email=proj.ownerEmail,
    )

    proj.name = data.name
    proj.desc = data.desc
    proj.device = data.device
    proj.file = data.file
    proj.code = data.code
    proj.updatedAt = today

    base_ver = f"v1.{len(proj.commits)}"
    version_tag = f"{base_ver} ({git_sha})" if git_sha else base_ver

    db.add(CommitModel(project_id=proj.id, version=version_tag, message=commit_msg, date=today))
    record_activity(db, proj.ownerEmail)
    db.commit()
    db.refresh(proj)
    return serialize_project(proj)


@app.put("/api/projects/{project_id}/review")
def review_project(project_id: int, review: AdminReview, db: Session = Depends(get_db)):
    proj = db.query(ProjectModel).filter(ProjectModel.id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    proj.status = review.status
    proj.profRemarks = review.profRemarks
    db.commit()
    db.refresh(proj)
    return serialize_project(proj)


@app.delete("/api/projects/{project_id}")
def delete_project(project_id: int, db: Session = Depends(get_db)):
    proj = db.query(ProjectModel).filter(ProjectModel.id == project_id).first()
    if proj:
        delete_gitea_repo(proj.name)
        db.delete(proj)
        db.commit()
    return {"status": "deleted"}


@app.get("/api/activity/{email}")
def get_activity(email: str, db: Session = Depends(get_db)):
    logs = db.query(ActivityModel).filter(ActivityModel.email == email).all()
    return [{"email": a.email, "date": a.date, "count": a.count} for a in logs]


# ==================== HARDWARE COMPILE & FLASH ENDPOINTS ====================
@app.get("/api/hardware/ports")
def list_hardware_ports():
    cli_bin = get_arduino_cli_bin()
    return {
        "cliInstalled": bool(cli_bin),
        "cliPath": cli_bin,
        "ports": detect_serial_ports(),
    }


@app.post("/api/hardware/compile")
def compile_hardware_sketch(req: HardwareRequest):
    return run_arduino_cli(code=req.code, device=req.device, port=None, upload=False)


@app.post("/api/hardware/upload")
def upload_hardware_sketch(req: HardwareRequest):
    return run_arduino_cli(code=req.code, device=req.device, port=req.port, upload=True)