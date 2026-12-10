"""Add readme and extra filesJson columns to projects.

Revision ID: 20261210_0003
Revises: 20261201_0002
Create Date: 2026-12-10

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision: str = "20261210_0003"
down_revision: Union[str, Sequence[str], None] = "20261201_0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    columns = {col["name"] for col in inspector.get_columns("projects")}

    if "readme" not in columns:
        op.add_column(
            "projects",
            sa.Column("readme", sa.Text(), nullable=False, server_default=""),
        )
    if "filesJson" not in columns:
        op.add_column(
            "projects",
            sa.Column("filesJson", sa.Text(), nullable=False, server_default="[]"),
        )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    columns = {col["name"] for col in inspector.get_columns("projects")}

    if "filesJson" in columns:
        op.drop_column("projects", "filesJson")
    if "readme" in columns:
        op.drop_column("projects", "readme")
