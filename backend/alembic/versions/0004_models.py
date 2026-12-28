"""model configs / embedding configs

Revision ID: 0004_models
Revises: 0003_conversations
Create Date: 2026-12-28 17:10:00
"""
from alembic import op
import sqlalchemy as sa

revision = "0004_models"
down_revision = "0003_conversations"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "model_configs",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("org_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("provider_type", sa.String(length=32), server_default="openai_compatible", nullable=False),
        sa.Column("base_url", sa.String(length=512), server_default="", nullable=False),
        sa.Column("api_key_encrypted", sa.String(length=512), server_default="", nullable=False),
        sa.Column("model_name", sa.String(length=120), nullable=False),
        sa.Column("timeout_seconds", sa.Integer(), server_default="60", nullable=False),
        sa.Column("is_default", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("enabled", sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column("created_by", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["org_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("org_id", "name", name="uq_model_configs_org_name"),
    )
    op.create_index("ix_model_configs_org_id", "model_configs", ["org_id"], unique=False)

    op.create_table(
        "embedding_configs",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("org_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("provider_type", sa.String(length=32), server_default="openai_compatible", nullable=False),
        sa.Column("base_url", sa.String(length=512), server_default="", nullable=False),
        sa.Column("api_key_encrypted", sa.String(length=512), server_default="", nullable=False),
        sa.Column("model_name", sa.String(length=120), nullable=False),
        sa.Column("dimension", sa.Integer(), server_default="1536", nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("created_by", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["org_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("org_id", "name", name="uq_embedding_configs_org_name"),
    )
    op.create_index("ix_embedding_configs_org_id", "embedding_configs", ["org_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_embedding_configs_org_id", table_name="embedding_configs")
    op.drop_table("embedding_configs")
    op.drop_index("ix_model_configs_org_id", table_name="model_configs")
    op.drop_table("model_configs")
