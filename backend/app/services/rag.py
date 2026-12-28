"""RAG 核心：Top-K 检索（组织/知识库权限过滤）→ 上下文组装 → 回答生成 → 拒答与引用。"""
import re

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import DocumentChunk, KbMember, KnowledgeBase, User
from app.services.embedding import embed_text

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


def retrieve(db: Session, question: str, user: User, kb_id: int | None = None, top_k: int = TOP_K) -> list[dict]:
    """带组织与知识库权限过滤的 Top-K 检索。"""
    kb_ids = _accessible_kb_ids(db, user)
    if kb_id is not None:
        if kb_id not in kb_ids:
            return []
        kb_ids = [kb_id]

    query_vec = embed_text(question)
    stmt = select(DocumentChunk).where(DocumentChunk.org_id == user.org_id, DocumentChunk.kb_id.in_(kb_ids))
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


def generate_answer(question: str, context: str, hits: list[dict]) -> dict:
    """回答生成：命中为空则拒答；否则返回基于上下文的回答与来源引用。

    生产环境可替换为 LLM 调用（阶段 6 接入在线 / Ollama 模型）。
    """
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
    answer = (
        f"根据知识库内容，回答如下：\n\n{context}\n\n"
        f"（以上内容来自检索到的 {len(hits)} 个相关片段，请以引用来源为准。）"
    )
    return {"answer": answer, "refused": False, "citations": citations}
