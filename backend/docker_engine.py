import html
import logging
import os
import re
import shutil
import subprocess
import tempfile
from typing import Optional

from gitea import slugify_repo_name
from workspace_files import write_safe_extra_files


logger = logging.getLogger("cpehub.docker")


def _docker_identifiers(repo_name: str) -> tuple[str, str, str]:
    slug = slugify_repo_name(repo_name)
    return slug, f"cpehub-{slug}:latest", f"cpehub-{slug}"


def check_docker_daemon() -> tuple[bool, str]:
    """Verify that the Docker CLI is installed and the daemon is reachable."""
    docker_bin = shutil.which("docker")
    if not docker_bin:
        return (
            False,
            "[ERROR] Docker CLI not found. Install Docker Desktop for Windows and restart your terminal.",
        )
    try:
        proc = subprocess.run(
            [docker_bin, "info"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=10,
        )
        if proc.returncode != 0:
            return (
                False,
                "[ERROR] Docker Desktop is not running. Launch Docker Desktop and wait until 'Engine running' appears.",
            )
        return True, docker_bin
    except Exception as exc:
        logger.warning("docker_info_failed error_type=%s", type(exc).__name__)
        return False, f"[ERROR] Unable to connect to Docker daemon: {exc}"


def detect_exposed_port(dockerfile_code: str) -> int:
    """Extract the first EXPOSE port from a Dockerfile, defaulting to 8080."""
    match = re.search(
        r"^\s*EXPOSE\s+(\d+)",
        dockerfile_code,
        flags=re.IGNORECASE | re.MULTILINE,
    )
    if match:
        port = int(match.group(1))
        if 1 <= port <= 65535:
            return port
    return 8080


def get_docker_status() -> dict:
    """Return Docker Engine availability and running cpehub-* containers."""
    ok, docker_or_err = check_docker_daemon()
    if not ok:
        return {"dockerRunning": False, "message": docker_or_err, "containers": []}
    try:
        proc = subprocess.run(
            [
                docker_or_err,
                "ps",
                "--filter",
                "name=cpehub-",
                "--format",
                "{{.Names}}|{{.Status}}|{{.Ports}}",
            ],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=10,
        )
    except subprocess.TimeoutExpired:
        return {
            "dockerRunning": False,
            "message": "[TIMEOUT] Timed out querying Docker containers.",
            "containers": [],
        }

    containers = []
    for line in proc.stdout.strip().splitlines():
        parts = line.split("|")
        if len(parts) >= 3:
            containers.append(
                {"name": parts[0], "status": parts[1], "ports": parts[2]}
            )
    return {
        "dockerRunning": True,
        "message": "Docker Engine running",
        "containers": containers,
    }


def _build_with_binary(
    docker_bin: str,
    repo_name: str,
    dockerfile_code: str,
    extra_files: Optional[list[dict]] = None,
) -> dict:
    _, image_name, _ = _docker_identifiers(repo_name)
    escaped_name = html.escape(repo_name)

    with tempfile.TemporaryDirectory(prefix="cpehub_docker_") as tmp_dir:
        written_paths = write_safe_extra_files(tmp_dir, extra_files)
        has_index = "index.html" in written_paths

        dockerfile_path = os.path.join(tmp_dir, "Dockerfile")
        with open(dockerfile_path, "w", encoding="utf-8") as file_handle:
            file_handle.write(dockerfile_code)

        # Fallback static page in case the Dockerfile uses COPY . . or COPY index.html.
        if not has_index:
            fallback_index = os.path.join(tmp_dir, "index.html")
            with open(fallback_index, "w", encoding="utf-8") as file_handle:
                file_handle.write(
                    f"<h1>CPE-Hub V2 Container: {escaped_name}</h1>"
                    "<p>Container deployed successfully.</p>"
                )

        try:
            proc = subprocess.run(
                [docker_bin, "build", "-t", image_name, tmp_dir],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=180,
            )
            combined = "\n".join(
                part.strip()
                for part in [proc.stdout, proc.stderr]
                if part and part.strip()
            )
            header = f"[CPE-HUB DOCKER] Build Image: {image_name}\n"
            return {
                "success": proc.returncode == 0,
                "imageName": image_name,
                "logs": header + (combined or "Build completed."),
            }
        except subprocess.TimeoutExpired:
            return {
                "success": False,
                "imageName": image_name,
                "logs": "[TIMEOUT] Docker image build exceeded 180 seconds.",
            }


def build_docker_image(
    repo_name: str,
    dockerfile_code: str,
    extra_files: Optional[list[dict]] = None,
) -> dict:
    """Build a Docker image from the submitted Dockerfile and optional folder files."""
    ok, docker_or_err = check_docker_daemon()
    if not ok:
        return {"success": False, "imageName": None, "logs": docker_or_err}
    return _build_with_binary(
        docker_or_err, repo_name, dockerfile_code, extra_files=extra_files
    )


def run_docker_container(
    repo_name: str,
    dockerfile_code: str,
    host_port: int = 8080,
    extra_files: Optional[list[dict]] = None,
) -> dict:
    """Build the Docker image and start a detached container mapped to host_port."""
    ok, docker_or_err = check_docker_daemon()
    if not ok:
        return {
            "success": False,
            "imageName": None,
            "containerName": None,
            "url": None,
            "logs": docker_or_err,
        }

    build_res = _build_with_binary(
        docker_or_err, repo_name, dockerfile_code, extra_files=extra_files
    )
    if not build_res["success"]:
        return {
            "success": False,
            "imageName": build_res.get("imageName"),
            "containerName": None,
            "url": None,
            "logs": build_res["logs"],
        }

    _, image_name, container_name = _docker_identifiers(repo_name)
    container_port = detect_exposed_port(dockerfile_code)

    # Remove any prior container with the same name so port binding does not conflict.
    subprocess.run(
        [docker_or_err, "rm", "-f", container_name],
        capture_output=True,
        text=True,
        timeout=15,
    )

    try:
        proc = subprocess.run(
            [
                docker_or_err,
                "run",
                "-d",
                "--name",
                container_name,
                "-p",
                f"{host_port}:{container_port}",
                image_name,
            ],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=30,
        )
    except subprocess.TimeoutExpired:
        return {
            "success": False,
            "imageName": image_name,
            "containerName": container_name,
            "url": None,
            "logs": f"{build_res['logs']}\n[TIMEOUT] Docker run exceeded 30 seconds.",
        }

    if proc.returncode != 0:
        err_msg = (proc.stderr or proc.stdout or "Failed to start container.").strip()
        return {
            "success": False,
            "imageName": image_name,
            "containerName": container_name,
            "url": None,
            "logs": f"{build_res['logs']}\n[DOCKER RUN ERROR] {err_msg}",
        }

    container_id = proc.stdout.strip()[:12]
    live_url = f"http://localhost:{host_port}"
    return {
        "success": True,
        "imageName": image_name,
        "containerName": container_name,
        "url": live_url,
        "logs": (
            f"{build_res['logs']}\n"
            f"[DOCKER RUN] Started container '{container_name}' ({container_id}) | Port {host_port} -> {container_port}\n"
            f"[LIVE SERVICE] Accessible at {live_url}"
        ),
    }


def stop_docker_container(repo_name: str) -> dict:
    """Stop and remove the running container for repo_name if present."""
    ok, docker_or_err = check_docker_daemon()
    if not ok:
        return {"success": False, "containerName": None, "logs": docker_or_err}

    _, _, container_name = _docker_identifiers(repo_name)
    proc = subprocess.run(
        [docker_or_err, "rm", "-f", container_name],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=15,
    )
    if proc.returncode == 0:
        return {
            "success": True,
            "containerName": container_name,
            "logs": f"[DOCKER STOP] Container '{container_name}' stopped and removed.",
        }
    return {
        "success": False,
        "containerName": container_name,
        "logs": f"[DOCKER STOP] Container '{container_name}' is not currently running.",
    }
