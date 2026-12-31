import time

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.responses import ok
from app.db.session import get_db
from app.models import Conversation, Feedback, Message, User
from app.schemas.qa import AskRequest, AskResponse, ConversationOut, FeedbackRequest, MessageOut
from app.services.llm import resolve_chat_model
from app.services.rag import assemble_context, generate_answer, retrieve

router = APIRouter(prefix="/qa", tags=["qa"])


def _get_owned_conversation(db: Session, conversation_id: int, user: User) -> Conversation:
    conv = db.get(Conversation, conversation_id)
    if conv is None or conv.org_id != user.org_id or conv.user_id != user.id:
        raise HTTPException(status_code=404, detail="会话不存在")
    return conv


@router.post("/ask")
def ask(body: AskRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    started = time.perf_counter()
    hits = retrieve(db, body.question, user, kb_id=body.kb_id, days=body.days, document_id=body.document_id)
    context = assemble_context(body.question, hits)
    model, model_source = resolve_chat_model(db, user.org_id)
    result = generate_answer(body.question, context, hits, model=model)
    # 置信度启发式：拒答为 0；否则按引用片段数估算（1 条 0.69 → 5 条 0.96）
    cited = len(result["citations"])
    confidence = 0.0 if result["refused"] or cited == 0 else min(0.96, round(0.62 + 0.07 * min(cited, 5), 2))
    latency_ms = int((time.perf_counter() - started) * 1000)

    conv = None
    if body.conversation_id is not None:
        conv = _get_owned_conversation(db, body.conversation_id, user)
    else:
        conv = Conversation(org_id=user.org_id, user_id=user.id, kb_id=body.kb_id, title=body.question[:60])
        db.add(conv)
        db.flush()

    user_msg = Message(conversation_id=conv.id, role="user", content=body.question, citations=[])
    db.add(user_msg)
    assistant_msg = Message(
        conversation_id=conv.id,
        role="assistant",
        content=result["answer"],
        citations=result["citations"],
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    return ok(
        {
            "answer": result["answer"],
            "refused": result["refused"],
            "citations": result["citations"],
            "conversation_id": conv.id,
            "message_id": assistant_msg.id,
            "latency_ms": latency_ms,
            "confidence": confidence,
            "model_source": model_source,
            "notice": "" if model is not None else "平台尚未配置模型，当前为检索摘要模式；可在「系统设置 → API 配置」填写自己的 API Key 启用大模型回答",
        }
    )


@router.get("/conversations")
def list_conversations(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    rows = db.scalars(
        select(Conversation).where(Conversation.org_id == user.org_id, Conversation.user_id == user.id).order_by(Conversation.updated_at.desc())
    ).all()
    return ok([ConversationOut.model_validate(c).model_dump() for c in rows])


@router.get("/conversations/{conversation_id}/messages")
def list_messages(conversation_id: int, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)) -> dict:
    _get_owned_conversation(db, conversation_id, user)
    rows = db.scalars(
        select(Message).where(Message.conversation_id == conversation_id).order_by(Message.id)
    ).all()
    return ok([MessageOut.model_validate(m).model_dump() for m in rows])


@router.post("/messages/{message_id}/feedback", status_code=status.HTTP_201_CREATED)
def feedback(message_id: int, body: FeedbackRequest, db: Session = Depends(get_db),
             user: User = Depends(get_current_user)) -> dict:
    msg = db.get(Message, message_id)
    if msg is None:
        raise HTTPException(status_code=404, detail="消息不存在")
    conv = db.get(Conversation, msg.conversation_id)
    if conv is None or conv.org_id != user.org_id or conv.user_id != user.id:
        raise HTTPException(status_code=403, detail="无权操作该消息")
    fb = Feedback(org_id=user.org_id, message_id=message_id, user_id=user.id, rating=body.rating, comment=body.comment)
    db.add(fb)
    db.commit()
    return ok({"rating": body.rating})


@router.delete("/conversations/{conversation_id}")
def delete_conversation(conversation_id: int, db: Session = Depends(get_db),
                        user: User = Depends(get_current_user)) -> dict:
    conv = _get_owned_conversation(db, conversation_id, user)
    db.delete(conv)
    db.commit()
    return ok(None, "已删除会话")
