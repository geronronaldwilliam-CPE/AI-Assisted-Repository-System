from typing import Optional

import re
from pathlib import PurePosixPath

from pydantic import BaseModel, field_validator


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

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        value = value.strip()
        if not value or len(value) > 150:
            raise ValueError("Repository name must be between 1 and 150 characters.")
        if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 ._-]*", value):
            raise ValueError("Repository name contains unsupported characters.")
        return value

    @field_validator("desc")
    @classmethod
    def validate_description(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Description cannot be empty.")
        return value

    @field_validator("file")
    @classmethod
    def validate_file(cls, value: str) -> str:
        value = value.strip().replace("\\", "/")
        path = PurePosixPath(value)
        if not value or path.is_absolute() or ".." in path.parts:
            raise ValueError("Entry filename must be a safe relative path.")
        return value


class ProjectUpdate(BaseModel):
    name: str
    desc: str
    device: str
    file: str
    code: str
    commitMessage: Optional[str] = "Updated source code"

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        value = value.strip()
        if not value or len(value) > 150:
            raise ValueError("Repository name must be between 1 and 150 characters.")
        if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 ._-]*", value):
            raise ValueError("Repository name contains unsupported characters.")
        return value

    @field_validator("desc")
    @classmethod
    def validate_description(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Description cannot be empty.")
        return value

    @field_validator("file")
    @classmethod
    def validate_file(cls, value: str) -> str:
        value = value.strip().replace("\\", "/")
        path = PurePosixPath(value)
        if not value or path.is_absolute() or ".." in path.parts:
            raise ValueError("Entry filename must be a safe relative path.")
        return value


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


class DockerRequest(BaseModel):
    repoName: str
    code: str
    hostPort: int = 8080

    @field_validator("repoName")
    @classmethod
    def validate_repo_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Repository name cannot be empty.")
        return value

    @field_validator("hostPort")
    @classmethod
    def validate_host_port(cls, value: int) -> int:
        if value < 1 or value > 65535:
            raise ValueError("Host port must be between 1 and 65535.")
        return value

class DockerRequest(BaseModel):
    repoName: str
    code: str
    hostPort: int = 8080