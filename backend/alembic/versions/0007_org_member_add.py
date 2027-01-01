"""org allow_member_add: 平台管理员按组织控制是否允许组织管理员添加成员

Revision ID: 0007_org_member_add
Revises: 0006_platform_base
Create Date: 2027-01-01 17:00:00
"""
from alembic import op
import sqlalchemy as sa

revision = "0007_org_member_add"
down_revision = "0006_platform_base"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("organizations") as batch:
        batch.add_column(sa.Column("allow_member_add", sa.Boolean(), server_default=sa.true(), nullable=False))


def downgrade() -> None:
    with op.batch_alter_table("organizations") as batch:
        batch.drop_column("allow_member_add")
