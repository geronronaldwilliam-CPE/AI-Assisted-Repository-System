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


@pytest.mark.parametrize("filename", ["../secrets.txt", "/etc/passwd", ""])
def test_project_payload_rejects_unsafe_filename(filename):
    payload = valid_project_payload()
    payload["file"] = filename
    with pytest.raises(ValidationError):
        ProjectCreate(**payload)


def test_review_rejects_unknown_status():
    with pytest.raises(ValidationError):
        AdminReview(status="Published", profRemarks="")
