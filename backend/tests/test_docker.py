from types import SimpleNamespace

from fastapi.testclient import TestClient

import docker_engine
from app import app


client = TestClient(app)


def test_detect_exposed_port_reads_dockerfile():
    assert docker_engine.detect_exposed_port("FROM python:3.11\nEXPOSE 5000\n") == 5000
    assert docker_engine.detect_exposed_port("FROM python:3.11\n") == 8080


def test_build_docker_image_reports_missing_cli(monkeypatch):
    monkeypatch.setattr(docker_engine.shutil, "which", lambda _name: None)

    result = docker_engine.build_docker_image("sample-app", "FROM python:3.11\n")

    assert result["success"] is False
    assert result["imageName"] is None
    assert "Docker CLI not found" in result["logs"]


def test_run_docker_container_starts_and_returns_url(monkeypatch):
    monkeypatch.setattr(docker_engine.shutil, "which", lambda _name: "docker")

    def fake_run(cmd, **_kwargs):
        subcommand = cmd[1]
        if subcommand == "info":
            return SimpleNamespace(returncode=0, stdout="OK", stderr="")
        if subcommand == "build":
            return SimpleNamespace(returncode=0, stdout="Successfully built", stderr="")
        if subcommand == "rm":
            return SimpleNamespace(returncode=0, stdout="", stderr="")
        if subcommand == "run":
            return SimpleNamespace(returncode=0, stdout="abcdef1234567890", stderr="")
        raise AssertionError(f"Unexpected docker command: {cmd}")

    monkeypatch.setattr(docker_engine.subprocess, "run", fake_run)

    result = docker_engine.run_docker_container(
        "My Web App",
        "FROM python:3.11-slim\nEXPOSE 8080\n",
        host_port=8080,
    )

    assert result["success"] is True
    assert result["imageName"] == "cpehub-my-web-app:latest"
    assert result["containerName"] == "cpehub-my-web-app"
    assert result["url"] == "http://localhost:8080"


def test_docker_endpoints_require_authentication():
    assert client.get("/api/docker/status").status_code == 401
    assert (
        client.post(
            "/api/docker/build",
            json={"repoName": "app", "code": "FROM alpine"},
            headers={"Origin": "http://localhost:3000"},
        ).status_code
        == 401
    )
