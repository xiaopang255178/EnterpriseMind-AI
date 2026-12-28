"""审计日志写入与查询。"""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import AuditLog, User


def write_audit_log(
    db: Session,
    *,
    org_id: int,
    user_id: int | None,
    module: str,
    action: str,
    target_type: str = "",
    target_id: str = "",
    detail: dict | None = None,
    ip_address: str = "",
    user_agent: str = "",
) -> None:
    db.add(
        AuditLog(
            org_id=org_id,
            user_id=user_id,
            module=module,
            action=action,
            target_type=target_type,
            target_id=str(target_id),
            detail=detail or {},
            ip_address=ip_address,
            user_agent=user_agent,
        )
    )
    db.commit()


def list_audit_logs(
    db: Session,
    org_id: int,
    module: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> dict:
    stmt = select(AuditLog).where(AuditLog.org_id == org_id)
    if module:
        stmt = stmt.where(AuditLog.module == module)
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    rows = db.scalars(stmt.order_by(AuditLog.id.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return {
        "items": [
            {
                "id": r.id,
                "module": r.module,
                "action": r.action,
                "target_type": r.target_type,
                "target_id": r.target_id,
                "detail": r.detail,
                "ip_address": r.ip_address,
                "created_at": r.created_at,
            }
            for r in rows
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
    }
