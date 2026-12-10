import base64
import io
import urllib.error

import pytest

import gitea
import routes
from fastapi import HTTPException
from schemas import ProjectCreate
from sqlalchemy.exc import SQLAlchemyError


def test_sync_result_can_restore_existing_file_after_database_failure(monkeypatch):
    monkeypatch.setattr(gitea, "GITEA_TOKEN", "test-token")
    old_content = "old source\n"
    requests = []

    def fake_request(method, endpoint, payload=None, *, allow_not_found=False):
        requests.append((method, endpoint, payload, allow_not_found))
        if method == "GET" and endpoint.endswith(
            f"/repos/{gitea.GITEA_OWNER}/sensor-station"
        ):
            return {"name": "sensor-station"}
        if method == "GET" and endpoint.endswith("/contents/main.ino"):
            if len(requests) == 2:
                return {
                    "sha": "old-sha",
                    "encoding": "base64",
                    "content": base64.b64encode(old_content.encode()).decode(),
                }
            return {"sha": "new-sha"}
        if method == "PUT":
            return {"commit": {"sha": "new-commit-sha"}}
        raise AssertionError(f"Unexpected Gitea request: {method} {endpoint}")

    monkeypatch.setattr(gitea, "gitea_request", fake_request)
    result = gitea.sync_project_to_gitea_result(
        repo_name="sensor-station",
        desc="Sensors",
        file_path="main.ino",
        code="new source\n",
        commit_msg="Update",
        owner_name="Student",
        owner_email="student@ub.edu.ph",
    )

    assert result.commit_sha == "new-com"
    assert result.repository_created is False
    assert result.previous_file_content == old_content

    gitea.compensate_project_sync(
        result,
        owner_name="Student",
        owner_email="student@ub.edu.ph",
        commit_msg="Restore after failed database write",
    )

    rollback_request = requests[-1]
    assert rollback_request[0] == "PUT"
    assert rollback_request[2]["sha"] == "new-sha"
    assert base64.b64decode(rollback_request[2]["content"]).decode() == old_content


def test_gitea_http_errors_are_not_treated_as_missing_repositories(monkeypatch):
    monkeypatch.setattr(gitea, "GITEA_TOKEN", "test-token")

    def fail_with_server_error(*args, **kwargs):
        raise urllib.error.HTTPError(
            "https://gitea.invalid/api/v1/repos/cpehub/repo",
            503,
            "Unavailable",
            {},
            io.BytesIO(b""),
        )

    monkeypatch.setattr(gitea.urllib.request, "urlopen", fail_with_server_error)
    with pytest.raises(gitea.GiteaRequestError, match="HTTP 503"):
        gitea.gitea_request(
            "GET",
            "/repos/cpehub/repo",
            allow_not_found=True,
        )


def test_sync_additional_files_preserves_base64_file_bytes(monkeypatch):
    monkeypatch.setattr(gitea, "GITEA_TOKEN", "test-token")
    requests = []

    def fake_request(method, endpoint, payload=None, *, allow_not_found=False):
        requests.append((method, endpoint, payload, allow_not_found))
        return None

    monkeypatch.setattr(gitea, "gitea_request", fake_request)
    content = "iVBORw0KGgo="
    gitea.sync_additional_files_to_gitea(
        "sample-repo",
        [{"path": "images/logo.png", "content": content, "encoding": "base64"}],
        "Add image",
        "Student",
        "student@ub.edu.ph",
    )

    assert requests[1][0] == "POST"
    assert requests[1][2]["content"] == content
    assert base64.b64decode(requests[1][2]["content"]) == b"\x89PNG\r\n\x1a\n"


def test_get_repo_file_content_preserves_base64_encoding(monkeypatch):
    monkeypatch.setattr(gitea, "GITEA_TOKEN", "test-token")
    monkeypatch.setattr(
        gitea,
        "gitea_request",
        lambda *_args, **_kwargs: {
            "content": "iVBORw0KGgo=\n",
            "encoding": "base64",
        },
    )

    assert gitea.get_repo_file_content("sample-repo", "images/logo.png") == {
        "content": "iVBORw0KGgo=",
        "encoding": "base64",
    }


def test_create_compensates_gitea_when_database_commit_fails(monkeypatch):
    result = gitea.GiteaSyncResult(
        commit_sha="abc1234",
        repo_name="sensor-station",
        file_path="main.ino",
        repository_created=True,
        previous_file_exists=False,
        previous_file_content=None,
    )
    compensation_calls = []
    monkeypatch.setattr(routes, "GITEA_TOKEN", "test-token")
    monkeypatch.setattr(
        routes, "sync_project_to_gitea_result", lambda **kwargs: result
    )
    monkeypatch.setattr(routes, "record_activity", lambda db, email: None)
    monkeypatch.setattr(
        routes,
        "compensate_project_sync",
        lambda *args: compensation_calls.append(args),
    )

    class FailingSession:
        def add(self, item):
            pass

        def flush(self):
            pass

        def commit(self):
            raise SQLAlchemyError("database write failed")

        def rollback(self):
            self.rolled_back = True

    payload = ProjectCreate(
        name="sensor-station",
        desc="Sensors",
        device="ESP32",
        file="main.ino",
        code="void setup() {}",
        ownerEmail="forged@example.org",
        ownerName="Forged Name",
        ownerId="forged-id",
    )

    with pytest.raises(HTTPException) as error:
        routes.create_project(
            payload,
            db=FailingSession(),
            current_user={
                "email": "student@ub.edu.ph",
                "name": "Student",
                "studentId": "12345",
                "role": "Student",
            },
        )

    assert error.value.status_code == 500
    assert "Gitea change was reverted" in error.value.detail
    assert len(compensation_calls) == 1


def test_delete_restores_repository_content_when_database_commit_fails(monkeypatch):
    project = routes.ProjectModel(
        id=17,
        name="sensor-station",
        desc="Sensors",
        device="ESP32",
        file="main.ino",
        code="void setup() {}",
        ownerEmail="student@ub.edu.ph",
        ownerName="Student",
        ownerId="12345",
        updatedAt="2026-12-01",
    )
    restore_calls = []
    monkeypatch.setattr(routes, "GITEA_TOKEN", "test-token")
    monkeypatch.setattr(routes, "delete_gitea_repo", lambda name: True)
    monkeypatch.setattr(
        routes,
        "sync_project_to_gitea_result",
        lambda **kwargs: (
            restore_calls.append(kwargs)
            or gitea.GiteaSyncResult(
                commit_sha="restored",
                repo_name=kwargs["repo_name"],
                file_path=kwargs["file_path"],
                repository_created=True,
                previous_file_exists=False,
                previous_file_content=None,
            )
        ),
    )

    class Query:
        def filter(self, *args):
            return self

        def first(self):
            return project

    class FailingSession:
        def query(self, model):
            return Query()

        def delete(self, item):
            pass

        def commit(self):
            raise SQLAlchemyError("database delete failed")

        def rollback(self):
            pass

    with pytest.raises(HTTPException) as error:
        routes.delete_project(
            project.id,
            db=FailingSession(),
            current_user={
                "email": "student@ub.edu.ph",
                "role": "Student",
            },
        )

    assert error.value.status_code == 500
    assert "prior remote commit history could not be restored" in error.value.detail
    assert restore_calls[0]["code"] == project.code
    assert restore_calls[0]["file_path"] == project.file
