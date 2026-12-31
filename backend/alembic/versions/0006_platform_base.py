"""platform base: platform admin, quotas, platform scope model configs, invite codes, platform settings

Revision ID: 0006_platform_base
Revises: 0005_audit
Create Date: 2026-12-30 22:30:00
"""
from alembic import op
import sqlalchemy as sa

revision = "0006_platform_base"
down_revision = "0005_audit"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.add_column(sa.Column("is_platform_admin", sa.Boolean(), server_default=sa.false(), nullable=False))

    with op.batch_alter_table("organizations") as batch:
        batch.add_column(sa.Column("quota_qa_total", sa.Integer(), server_default="100", nullable=False))
        batch.add_column(sa.Column("quota_docs_total", sa.Integer(), server_default="20", nullable=False))

    with op.batch_alter_table("model_configs") as batch:
        batch.add_column(sa.Column("scope", sa.String(length=16), server_default="org", nullable=False))
        batch.alter_column("org_id", existing_type=sa.Integer(), nullable=True)
    op.create_index(
        "uq_model_configs_platform_default",
        "model_configs",
        ["scope"],
        unique=True,
        postgresql_where=sa.text("scope = 'platform' AND is_default"),
        sqlite_where=sa.text("scope = 'platform' AND is_default = 1"),
    )

    with op.batch_alter_table("embedding_configs") as batch:
        batch.add_column(sa.Column("scope", sa.String(length=16), server_default="org", nullable=False))
        batch.alter_column("org_id", existing_type=sa.Integer(), nullable=True)
    op.create_index(
        "uq_embedding_configs_platform_active",
        "embedding_configs",
        ["scope"],
        unique=True,
        postgresql_where=sa.text("scope = 'platform' AND is_active"),
        sqlite_where=sa.text("scope = 'platform' AND is_active = 1"),
    )

    op.create_table(
        "invite_codes",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("code", sa.String(length=32), nullable=False),
        sa.Column("note", sa.String(length=255), server_default="", nullable=False),
        sa.Column("max_uses", sa.Integer(), server_default="1", nullable=False),
        sa.Column("used_count", sa.Integer(), server_default="0", nullable=False),
        sa.Column("bonus_qa", sa.Integer(), server_default="0", nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("enabled", sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column("created_by", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_invite_codes_code", "invite_codes", ["code"], unique=True)

    op.create_table(
        "platform_settings",
        sa.Column("key", sa.String(length=64), nullable=False),
        sa.Column("value", sa.JSON(), server_default="{}", nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("key"),
    )


def downgrade() -> None:
    op.drop_table("platform_settings")
    op.drop_index("ix_invite_codes_code", table_name="invite_codes")
    op.drop_table("invite_codes")

    op.drop_index("uq_embedding_configs_platform_active", table_name="embedding_configs")
    op.execute("DELETE FROM embedding_configs WHERE scope = 'platform' OR org_id IS NULL")
    with op.batch_alter_table("embedding_configs") as batch:
        batch.alter_column("org_id", existing_type=sa.Integer(), nullable=False)
        batch.drop_column("scope")

    op.drop_index("uq_model_configs_platform_default", table_name="model_configs")
    op.execute("DELETE FROM model_configs WHERE scope = 'platform' OR org_id IS NULL")
    with op.batch_alter_table("model_configs") as batch:
        batch.alter_column("org_id", existing_type=sa.Integer(), nullable=False)
        batch.drop_column("scope")

    with op.batch_alter_table("organizations") as batch:
        batch.drop_column("quota_docs_total")
        batch.drop_column("quota_qa_total")

    with op.batch_alter_table("users") as batch:
        batch.drop_column("is_platform_admin")
