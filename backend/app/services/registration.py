# -*- coding: utf-8 -*-
"""注册流程辅助：注册策略读取与邀请码原子核销。"""
from datetime import datetime, timezone

from sqlalchemy import or_, select, update
from sqlalchemy.orm import Session

from app.models import InviteCode


def consume_invite_code(db: Session, raw_code: str) -> InviteCode | None:
    """原子核销邀请码：成功返回该邀请码（used_count 已 +1），失败返回 None。

    条件：启用、未过期、未用尽；并发下只有一次 UPDATE 能命中。
    """
    code = (raw_code or "").strip().upper()
    if not code:
        return None
    now = datetime.now(timezone.utc)
    stmt = (
        update(InviteCode)
        .where(
            InviteCode.code == code,
            InviteCode.enabled.is_(True),
            InviteCode.used_count < InviteCode.max_uses,
            or_(InviteCode.expires_at.is_(None), InviteCode.expires_at > now),
        )
        .values(used_count=InviteCode.used_count + 1)
    )
    res = db.execute(stmt)
    if res.rowcount != 1:
        return None
    return db.scalar(select(InviteCode).where(InviteCode.code == code))