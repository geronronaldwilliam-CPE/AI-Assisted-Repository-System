from sqlalchemy import Column, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from database import Base


class ProjectModel(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    desc = Column(Text, nullable=False)
    device = Column(String(50), nullable=False)
    file = Column(String(150), nullable=False)
    code = Column(Text, nullable=False)
    readme = Column(Text, default="", nullable=False)
    filesJson = Column(Text, default="[]", nullable=False)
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


class UserModel(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(150), unique=True, index=True, nullable=False)
    name = Column(String(150), nullable=False)
    role = Column(String(20), nullable=False)
    studentId = Column(String(50), nullable=False)
    passwordHash = Column(String(255), nullable=False)
    isActive = Column(Integer, default=1, nullable=False)
