from datetime import datetime, time, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.responses import ok
from app.db.session import get_db
from app.models import (
    Conversation,
    Document,
    Feedback,
    KnowledgeBase,
    Message,
    ModelConfig,
    User,
)

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/overview")
def overview(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    org_id = user.org_id
    kb_count = db.scalar(select(func.count()).select_from(KnowledgeBase).where(KnowledgeBase.org_id == org_id, KnowledgeBase.status == "active")) or 0
    doc_total = db.scalar(select(func.count()).select_from(Document).where(Document.org_id == org_id, Document.deleted_at.is_(None))) or 0
    doc_ready = db.scalar(select(func.count()).select_from(Document).where(Document.org_id == org_id, Document.status == "ready", Document.deleted_at.is_(None))) or 0
    doc_failed = db.scalar(select(func.count()).select_from(Document).where(Document.org_id == org_id, Document.status == "failed", Document.deleted_at.is_(None))) or 0
    success_rate = round(doc_ready / doc_total * 100, 1) if doc_total else 0.0

    qa_count = db.scalar(
        select(func.count())
        .select_from(Message)
        .join(Conversation, Conversation.id == Message.conversation_id)
        .where(Message.role == "assistant", Conversation.org_id == org_id)
    ) or 0
    feedback_up = db.scalar(select(func.count()).select_from(Feedback).where(Feedback.org_id == org_id, Feedback.rating == "up")) or 0
    feedback_down = db.scalar(select(func.count()).select_from(Feedback).where(Feedback.org_id == org_id, Feedback.rating == "down")) or 0

    model_count = db.scalar(select(func.count()).select_from(ModelConfig).where(ModelConfig.org_id == org_id)) or 0

    active_users = db.scalar(select(func.count()).select_from(User).where(User.org_id == org_id, User.status == "active")) or 0

    return ok(
        {
            "knowledge_bases": kb_count,
            "documents_total": doc_total,
            "documents_ready": doc_ready,
            "documents_failed": doc_failed,
            "document_success_rate": success_rate,
            "qa_count": qa_count,
            "feedback_up": feedback_up,
            "feedback_down": feedback_down,
            "model_configs": model_count,
            "active_users": active_users,
        }
    )


@router.get("/trend")
def trend(
    days: int = Query(default=7, ge=1, le=30),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    """近 N 天的问答次数与新增文档数（按 UTC 日期）。"""
    org_id = user.org_id
    today = datetime.now(timezone.utc).date()
    start = today - timedelta(days=days - 1)
    start_dt = datetime.combine(start, time.min, tzinfo=timezone.utc)

    qa_rows = db.execute(
        select(func.date(Message.created_at), func.count())
        .select_from(Message)
        .join(Conversation, Conversation.id == Message.conversation_id)
        .where(
            Message.role == "assistant",
            Conversation.org_id == org_id,
            Message.created_at >= start_dt,
        )
        .group_by(func.date(Message.created_at))
    ).all()
    qa_map = {str(day)[:10]: count for day, count in qa_rows}

    doc_rows = db.execute(
        select(func.date(Document.created_at), func.count())
        .select_from(Document)
        .where(Document.org_id == org_id, Document.deleted_at.is_(None), Document.created_at >= start_dt)
        .group_by(func.date(Document.created_at))
    ).all()
    doc_map = {str(day)[:10]: count for day, count in doc_rows}

    labels: list[str] = []
    qa: list[int] = []
    docs: list[int] = []
    for i in range(days):
        d = start + timedelta(days=i)
        key = d.isoformat()
        labels.append(d.strftime("%m-%d"))
        qa.append(int(qa_map.get(key, 0)))
        docs.append(int(doc_map.get(key, 0)))

    return ok({"labels": labels, "qa": qa, "documents": docs})
