"""Add provisioned user accounts.

Revision ID: 20261201_0002
Revises: 20261201_0001
Create Date: 2026-12-01

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261201_0002"
down_revision: Union[str, Sequence[str], None] = "20261201_0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("email", sa.String(length=150), nullable=False),
        sa.Column("name", sa.String(length=150), nullable=False),
        sa.Column("role", sa.String(length=20), nullable=False),
        sa.Column("studentId", sa.String(length=50), nullable=False),
        sa.Column("passwordHash", sa.String(length=255), nullable=False),
        sa.Column("isActive", sa.Integer(), nullable=False, server_default="1"),
    )
    op.create_index("ix_users_id", "users", ["id"], unique=False)
    op.create_index("ix_users_email", "users", ["email"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_users_email", table_name="users", if_exists=True)
    op.drop_index("ix_users_id", table_name="users", if_exists=True)
    op.drop_table("users", if_exists=True)
