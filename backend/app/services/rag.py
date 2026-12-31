"""RAG 核心：Top-K 检索（组织/知识库权限过滤）→ 上下文组装 → 回答生成 → 拒答与引用。"""
from datetime import datetime, timedelta, timezone
import re

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import Document, DocumentChunk, KbMember, KnowledgeBase, User
from app.services.embedding import embed_text
from app.services.llm import chat_completion, resolve_embedding

settings = get_settings()
TOP_K = 5
SIMILARITY_THRESHOLD = 0.0  # 本地向量下放宽；生产用余弦阈值


def _accessible_kb_ids(db: Session, user: User) -> list[int]:
    """用户可访问的知识库：组织内全部 KB（owner/admin/member）+ 被授权的 KB。"""
    org_kbs = db.scalars(
        select(KnowledgeBase.id).where(KnowledgeBase.org_id == user.org_id, KnowledgeBase.status == "active")
    ).all()
    member_kbs = db.scalars(
        select(KbMember.kb_id).where(KbMember.user_id == user.id)
    ).all()
    return list({*org_kbs, *member_kbs})


def retrieve(
    db: Session,
    question: str,
    user: User,
    kb_id: int | None = None,
    top_k: int = TOP_K,
    days: int | None = None,
    document_id: int | None = None,
) -> list[dict]:
    """带组织与知识库权限过滤的 Top-K 检索；可按时间范围（近 N 天上传）与指定文档过滤。"""
    kb_ids = _accessible_kb_ids(db, user)
    if kb_id is not None:
        if kb_id not in kb_ids:
            return []
        kb_ids = [kb_id]

    embed_cfg, _ = resolve_embedding(db, user.org_id)
    query_vec = embed_text(question, embed_cfg)
    stmt = select(DocumentChunk).where(DocumentChunk.org_id == user.org_id, DocumentChunk.kb_id.in_(kb_ids))
    if document_id is not None:
        stmt = stmt.where(DocumentChunk.document_id == document_id)
    if days is not None:
        cutoff = datetime.now(timezone.utc) - timedelta(days=days)
        recent_docs = select(Document.id).where(
            Document.org_id == user.org_id,
            Document.deleted_at.is_(None),
            Document.created_at >= cutoff,
        )
        stmt = stmt.where(DocumentChunk.document_id.in_(recent_docs))
    chunks = db.scalars(stmt).all()

    scored: list[tuple[float, DocumentChunk]] = []
    for chunk in chunks:
        emb = chunk.embedding
        if emb is None:
            continue
        if len(emb) != len(query_vec):
            continue
        sim = sum(a * b for a, b in zip(query_vec, emb))
        scored.append((sim, chunk))
    scored.sort(key=lambda x: x[0], reverse=True)
    results = []
    for sim, chunk in scored[:top_k]:
        if sim < SIMILARITY_THRESHOLD:
            continue
        results.append(
            {
                "chunk_id": chunk.id,
                "document_id": chunk.document_id,
                "content": chunk.content,
                "score": round(float(sim), 4),
                "source": (chunk.metadata_ or {}).get("source", ""),
            }
        )
    return results


def assemble_context(question: str, hits: list[dict]) -> str:
    """把检索命中的切片组装为上下文。"""
    if not hits:
        return ""
    blocks = []
    for i, hit in enumerate(hits, 1):
        blocks.append(f"[来源 {i}] {hit['content']}")
    return "\n\n".join(blocks)


def generate_answer(question: str, context: str, hits: list[dict], model=None) -> dict:
    """回答生成：命中为空则拒答；否则优先用 LLM（阶段 6 接入），无模型配置时回退模板。"""
    if not hits or not context.strip():
        return {
            "answer": "抱歉，知识库中没有找到能回答该问题的内容，建议补充相关文档后重试。",
            "refused": True,
            "citations": [],
        }

    citations = [
        {"index": i, "document_id": h["document_id"], "source": h.get("source", ""), "snippet": h["content"][:120]}
        for i, h in enumerate(hits, 1)
    ]

    if model is not None:
        try:
            result = chat_completion(
                model,
                [
                    {"role": "system", "content": "你是企业知识库助手，仅基于提供的知识库内容回答，引用来源。"},
                    {"role": "user", "content": f"上下文：\n{context}\n\n问题：{question}"},
                ],
            )
            answer = result["answer"] or "（模型未返回内容）"
            return {"answer": answer, "refused": False, "citations": citations}
        except Exception:  # noqa: BLE001
            pass

    answer = (
        f"根据知识库内容，回答如下：\n\n{context}\n\n"
        f"（以上内容来自检索到的 {len(hits)} 个相关片段，请以引用来源为准。）"
    )
    return {"answer": answer, "refused": False, "citations": citations}
