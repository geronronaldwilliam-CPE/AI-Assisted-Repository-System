import base64
import binascii
from typing import Literal, Optional

import re
from pathlib import PurePosixPath

from pydantic import BaseModel, Field, field_validator, model_validator


def _validate_safe_relative_path(value: str, label: str = "Filename") -> str:
    cleaned = value.strip().replace("\\", "/")
    path = PurePosixPath(cleaned)
    if not cleaned or path.is_absolute() or ".." in path.parts:
        raise ValueError(f"{label} must be a safe relative path.")
    return cleaned


def _validate_repo_name(value: str) -> str:
    cleaned = value.strip()
    if not cleaned or len(cleaned) > 150:
        raise ValueError("Repository name must be between 1 and 150 characters.")
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 ._-]*", cleaned):
        raise ValueError("Repository name contains unsupported characters.")
    return cleaned


class RepoFileItem(BaseModel):
    path: str
    content: str
    encoding: Literal["utf8", "base64"] = "utf8"

    @field_validator("path")
    @classmethod
    def validate_path(cls, value: str) -> str:
        return _validate_safe_relative_path(value, "File path")

    @model_validator(mode="after")
    def validate_base64_content(self):
        if self.encoding == "base64":
            try:
                base64.b64decode(self.content, validate=True)
            except (binascii.Error, ValueError) as error:
                raise ValueError("Base64 file content is invalid.") from error
        return self


class LoginRequest(BaseModel):
    email: str
    password: str


class RegisterRequest(BaseModel):
    name: str
    email: str
    studentId: str
    password: str

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned or len(cleaned) > 150:
            raise ValueError("Name must be between 1 and 150 characters.")
        return cleaned

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", cleaned):
            raise ValueError("Enter a valid institutional email address.")
        return cleaned

    @field_validator("studentId")
    @classmethod
    def validate_student_id(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned or len(cleaned) > 50:
            raise ValueError("Student ID must be between 1 and 50 characters.")
        return cleaned

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        if len(value) < 6:
            raise ValueError("Password must be at least 6 characters.")
        return value


class ProjectCreate(BaseModel):
    name: str
    desc: str
    device: str
    file: str
    code: str
    readme: str = ""
    files: list[RepoFileItem] = Field(default_factory=list)
    ownerEmail: str
    ownerName: str
    ownerId: str

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _validate_repo_name(value)

    @field_validator("desc")
    @classmethod
    def validate_description(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Description cannot be empty.")
        return cleaned

    @field_validator("file")
    @classmethod
    def validate_file(cls, value: str) -> str:
        return _validate_safe_relative_path(value, "Entry filename")


class ProjectUpdate(BaseModel):
    name: str
    desc: str
    device: str
    file: str
    code: str
    readme: str = ""
    files: list[RepoFileItem] = Field(default_factory=list)
    commitMessage: Optional[str] = "Updated source code"

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _validate_repo_name(value)

    @field_validator("desc")
    @classmethod
    def validate_description(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Description cannot be empty.")
        return cleaned

    @field_validator("file")
    @classmethod
    def validate_file(cls, value: str) -> str:
        return _validate_safe_relative_path(value, "Entry filename")


class AdminReview(BaseModel):
    status: str
    profRemarks: str

    @field_validator("status")
    @classmethod
    def validate_status(cls, value: str) -> str:
        allowed = {"Approved", "Pending Review", "Needs Revision"}
        if value not in allowed:
            raise ValueError("Status must be Approved, Pending Review, or Needs Revision.")
        return value


class HardwareRequest(BaseModel):
    code: str
    device: str = "ESP32"
    port: Optional[str] = None
    file: Optional[str] = "main.ino"
    files: list[RepoFileItem] = Field(default_factory=list)


class DockerRequest(BaseModel):
    repoName: str
    code: str
    hostPort: int = 8080
    files: list[RepoFileItem] = Field(default_factory=list)

    @field_validator("repoName")
    @classmethod
    def validate_repo_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Repository name cannot be empty.")
        return cleaned

    @field_validator("hostPort")
    @classmethod
    def validate_host_port(cls, value: int) -> int:
        if value < 1 or value > 65535:
            raise ValueError("Host port must be between 1 and 65535.")
        return value


class AiChatHistoryItem(BaseModel):
    sender: str
    text: str


class AiChatRequest(BaseModel):
    message: str
    projectId: Optional[int] = None
    deployLogs: list[str] = Field(default_factory=list)
    history: list[AiChatHistoryItem] = Field(default_factory=list)

    @field_validator("message")
    @classmethod
    def validate_message(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty.")
        return cleaned