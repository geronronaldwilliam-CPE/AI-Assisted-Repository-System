import pytest
from pydantic import ValidationError

from schemas import AdminReview, ProjectCreate


def valid_project_payload():
    return {
        "name": "sensor-station",
        "desc": "Environmental sensor project",
        "device": "ESP32",
        "file": "src/main.ino",
        "code": "void setup() {}",
        "ownerEmail": "student@ub.edu.ph",
        "ownerName": "Student",
        "ownerId": "12345",
    }


def test_project_payload_accepts_safe_relative_source_path():
    payload = ProjectCreate(**valid_project_payload())
    assert payload.file == "src/main.ino"


def test_project_payload_preserves_base64_encoding():
    payload = valid_project_payload()
    payload["files"] = [
        {"path": "images/logo.png", "content": "iVBORw0KGgo=", "encoding": "base64"}
    ]

    project = ProjectCreate(**payload)

    assert project.files[0].model_dump() == {
        "path": "images/logo.png",
        "content": "iVBORw0KGgo=",
        "encoding": "base64",
    }


def test_project_payload_rejects_invalid_base64_file_content():
    payload = valid_project_payload()
    payload["files"] = [
        {"path": "images/logo.png", "content": "not-base64", "encoding": "base64"}
    ]

    with pytest.raises(ValidationError):
        ProjectCreate(**payload)


@pytest.mark.parametrize("filename", ["../secrets.txt", "/etc/passwd", ""])
def test_project_payload_rejects_unsafe_filename(filename):
    payload = valid_project_payload()
    payload["file"] = filename
    with pytest.raises(ValidationError):
        ProjectCreate(**payload)


def test_review_rejects_unknown_status():
    with pytest.raises(ValidationError):
        AdminReview(status="Published", profRemarks="")
