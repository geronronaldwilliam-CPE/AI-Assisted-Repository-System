import os
from types import SimpleNamespace

from fastapi.testclient import TestClient

import docker_engine
import hardware
import routes
from app import app


client = TestClient(app)


def test_docker_build_writes_uploaded_folder_files(monkeypatch):
    captured_files = {}

    monkeypatch.setattr(docker_engine.shutil, "which", lambda _name: "docker")

    def fake_run(cmd, **_kwargs):
        if cmd[1] == "info":
            return SimpleNamespace(returncode=0, stdout="OK", stderr="")
        if cmd[1] == "build":
            build_dir = cmd[-1]
            for root, _dirs, files in os.walk(build_dir):
                for fname in files:
                    full = os.path.join(root, fname)
                    rel = os.path.relpath(full, build_dir).replace("\\", "/")
                    with open(full, "rb") as handle:
                        captured_files[rel] = handle.read()
            return SimpleNamespace(returncode=0, stdout="Built", stderr="")
        raise AssertionError(f"Unexpected docker command: {cmd}")

    monkeypatch.setattr(docker_engine.subprocess, "run", fake_run)

    result = docker_engine.build_docker_image(
        "portfolio-site",
        "FROM python:3.11-slim\nCOPY . .\nEXPOSE 8080\n",
        extra_files=[
            {"path": "index.html", "content": "<h1>Custom Portfolio</h1>"},
            {"path": "css/style.css", "content": "body { color: navy; }"},
            {"path": "images/logo.png", "content": "iVBORw0KGgo=", "encoding": "base64"},
        ],
    )

    assert result["success"] is True
    assert captured_files["index.html"].decode("utf-8") == "<h1>Custom Portfolio</h1>"
    assert captured_files["css/style.css"].decode("utf-8") == "body { color: navy; }"
    assert captured_files["images/logo.png"] == b"\x89PNG\r\n\x1a\n"
    assert "Dockerfile" in captured_files


def test_release_serial_port_signals_active_monitor():
    stop_event = hardware.register_serial_session("COM7")
    assert stop_event.is_set() is False

    released = hardware.release_serial_port("com7")
    assert released is True
    assert stop_event.is_set() is True


def test_register_requires_valid_payload_and_ai_requires_auth():
    bad_register = client.post(
        "/api/register",
        json={"name": "Test", "email": "not-an-email", "studentId": "123", "password": "123"},
        headers={"Origin": "http://localhost:3000"},
    )
    assert bad_register.status_code == 422

    unauth_ai = client.post(
        "/api/ai/chat",
        json={"message": "Check my code"},
        headers={"Origin": "http://localhost:3000"},
    )
    assert unauth_ai.status_code == 401


def test_ai_chat_uses_configured_provider_when_authenticated(monkeypatch):
    login = client.post(
        "/api/login",
        json={"email": "2320553@ub.edu.ph", "password": "admin"},
        headers={"Origin": "http://localhost:3000"},
    )
    assert login.status_code == 200

    monkeypatch.setattr(
        routes,
        "generate_ai_reply",
        lambda **_kwargs: {
            "reply": "Pinout looks good for ESP32.",
            "provider": "gemini",
            "model": "gemini-2.5-flash",
            "configured": True,
        },
    )

    res = client.post(
        "/api/ai/chat",
        json={"message": "Check ESP32 pins"},
        headers={"Origin": "http://localhost:3000"},
    )
    assert res.status_code == 200
    assert res.json()["reply"] == "Pinout looks good for ESP32."
    assert res.json()["provider"] == "gemini"


def test_docker_run_endpoint_accepts_uploaded_folder_files(monkeypatch):
    login = client.post(
        "/api/login",
        json={"email": "2320553@ub.edu.ph", "password": "admin"},
        headers={"Origin": "http://localhost:3000"},
    )
    assert login.status_code == 200

    captured = {}

    def fake_run_container(repo_name, dockerfile_code, host_port=8080, extra_files=None):
        captured["repo_name"] = repo_name
        captured["host_port"] = host_port
        captured["extra_files"] = extra_files
        return {
            "success": True,
            "imageName": "cpehub-site:latest",
            "containerName": "cpehub-site",
            "url": f"http://localhost:{host_port}",
            "logs": "OK",
        }

    monkeypatch.setattr(routes, "run_docker_container", fake_run_container)

    res = client.post(
        "/api/docker/run",
        json={
            "repoName": "my-personal-webpage",
            "code": "FROM python:3.11-slim\nCOPY . .\nEXPOSE 8080\n",
            "hostPort": 8081,
            "files": [{"path": "index.html", "content": "<h1>Hi</h1>"}],
        },
        headers={"Origin": "http://localhost:3000"},
    )
    assert res.status_code == 200
    assert res.json()["success"] is True
    assert captured["extra_files"] == [
        {"path": "index.html", "content": "<h1>Hi</h1>", "encoding": "utf8"}
    ]


def test_docker_build_endpoint_forwards_base64_files(monkeypatch):
    login = client.post(
        "/api/login",
        json={"email": "2320553@ub.edu.ph", "password": "admin"},
        headers={"Origin": "http://localhost:3000"},
    )
    assert login.status_code == 200

    captured = {}

    def fake_build_image(repo_name, dockerfile_code, extra_files=None):
        captured["extra_files"] = extra_files
        return {"success": True, "imageName": "cpehub-site:latest", "logs": "OK"}

    monkeypatch.setattr(routes, "build_docker_image", fake_build_image)
    response = client.post(
        "/api/docker/build",
        json={
            "repoName": "my-personal-webpage",
            "code": "FROM nginx:alpine",
            "files": [
                {
                    "path": "images/logo.png",
                    "content": "iVBORw0KGgo=",
                    "encoding": "base64",
                }
            ],
        },
        headers={"Origin": "http://localhost:3000"},
    )

    assert response.status_code == 200
    assert captured["extra_files"] == [
        {
            "path": "images/logo.png",
            "content": "iVBORw0KGgo=",
            "encoding": "base64",
        }
    ]
