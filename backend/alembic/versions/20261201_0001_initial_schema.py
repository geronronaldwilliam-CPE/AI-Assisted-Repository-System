"""Create initial CPE-Hub database schema.

Revision ID: 20261201_0001
Revises:
Create Date: 2026-12-01

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20261201_0001"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "projects" not in existing_tables:
        op.create_table(
            "projects",
            sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
            sa.Column("name", sa.String(length=150), nullable=False),
            sa.Column("desc", sa.Text(), nullable=False),
            sa.Column("device", sa.String(length=50), nullable=False),
            sa.Column("file", sa.String(length=150), nullable=False),
            sa.Column("code", sa.Text(), nullable=False),
            sa.Column("ownerEmail", sa.String(length=150), nullable=False),
            sa.Column("ownerName", sa.String(length=150), nullable=False),
            sa.Column("ownerId", sa.String(length=50), nullable=False),
            sa.Column("status", sa.String(length=50), nullable=True),
            sa.Column("profRemarks", sa.Text(), nullable=True),
            sa.Column("updatedAt", sa.String(length=20), nullable=False),
        )
        op.create_index("ix_projects_id", "projects", ["id"], unique=False)

    if "commit_logs" not in existing_tables:
        op.create_table(
            "commit_logs",
            sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
            sa.Column(
                "project_id",
                sa.Integer(),
                sa.ForeignKey("projects.id", ondelete="CASCADE"),
                nullable=True,
            ),
            sa.Column("version", sa.String(length=20), nullable=False),
            sa.Column("message", sa.Text(), nullable=False),
            sa.Column("date", sa.String(length=20), nullable=False),
        )
        op.create_index("ix_commit_logs_id", "commit_logs", ["id"], unique=False)

    if "activity_logs" not in existing_tables:
        op.create_table(
            "activity_logs",
            sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
            sa.Column("email", sa.String(length=150), nullable=False),
            sa.Column("date", sa.String(length=20), nullable=False),
            sa.Column("count", sa.Integer(), nullable=True),
        )
        op.create_index("ix_activity_logs_id", "activity_logs", ["id"], unique=False)
        op.create_index(
            "ix_activity_logs_email",
            "activity_logs",
            ["email"],
            unique=False,
        )
        op.create_index(
            "ix_activity_logs_date",
            "activity_logs",
            ["date"],
            unique=False,
        )


def downgrade() -> None:
    op.drop_index("ix_activity_logs_date", table_name="activity_logs", if_exists=True)
    op.drop_index("ix_activity_logs_email", table_name="activity_logs", if_exists=True)
    op.drop_index("ix_activity_logs_id", table_name="activity_logs", if_exists=True)
    op.drop_table("activity_logs", if_exists=True)
    op.drop_index("ix_commit_logs_id", table_name="commit_logs", if_exists=True)
    op.drop_table("commit_logs", if_exists=True)
    op.drop_index("ix_projects_id", table_name="projects", if_exists=True)
    op.drop_table("projects", if_exists=True)
