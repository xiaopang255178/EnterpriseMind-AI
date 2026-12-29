"""文档处理流水线：解析 → 清洗 → 切片 → 写入 chunks（阶段 4；向量化在阶段 5）。"""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Document, DocumentChunk, ProcessingTask
from app.services.embedding import embed_text
from app.services.llm import get_default_embedding
from app.services.parser import parse_document

CHUNK_SIZE = 500
CHUNK_OVERLAP = 50


def chunk_text(text: str, chunk_size: int = CHUNK_SIZE, overlap: int = CHUNK_OVERLAP) -> list[str]:
    """按段落优先的滑动窗口切片。"""
    if not text:
        return []
    paragraphs = [p for p in re_split_paragraphs(text) if p.strip()]
    chunks: list[str] = []
    buffer = ""
    for para in paragraphs:
        if len(buffer) + len(para) + 1 <= chunk_size:
            buffer = f"{buffer}\n{para}".strip() if buffer else para
            continue
        if buffer:
            chunks.append(buffer)
            buffer = ""
        while len(para) > chunk_size:
            chunks.append(para[:chunk_size])
            para = para[chunk_size - overlap:]
        buffer = para
    if buffer:
        chunks.append(buffer)
    return [c.strip() for c in chunks if c.strip()]


def re_split_paragraphs(text: str) -> list[str]:
    import re

    return re.split(r"\n\s*\n", text)


def _set_task(db: Session, task: ProcessingTask, status: str, progress: int | None = None,
              error: str | None = None) -> None:
    task.status = status
    if progress is not None:
        task.progress = progress
    if error is not None:
        task.error_message = error
    if status in ("running", "succeeded", "failed"):
        from datetime import datetime, timezone

        task.started_at = task.started_at or datetime.now(timezone.utc)
        if status in ("succeeded", "failed"):
            task.finished_at = datetime.now(timezone.utc)


def process_document(db: Session, document: Document) -> None:
    """解析 → 切片 → 写 chunks；更新 document 与 processing_task 状态。"""
    task = db.scalar(
        select(ProcessingTask)
        .where(ProcessingTask.document_id == document.id, ProcessingTask.task_type == "parse")
        .order_by(ProcessingTask.id.desc())
    )
    if task is None:
        task = ProcessingTask(
            org_id=document.org_id,
            kb_id=document.kb_id,
            document_id=document.id,
            task_type="parse",
            status="pending",
        )
        db.add(task)
        db.flush()

    _set_task(db, task, "running", 10)
    db.commit()

    try:
        text = parse_document(document.storage_key, document.file_type)
        _set_task(db, task, "running", 40)
        db.commit()

        chunks = chunk_text(text)
        _set_task(db, task, "running", 70)
        db.commit()

        # 清理旧 chunks（重试场景）
        db.execute(
            DocumentChunk.__table__.delete().where(DocumentChunk.document_id == document.id)
        )

        embed_cfg = get_default_embedding(db, document.org_id)
        for index, content in enumerate(chunks):
            try:
                embedding = embed_text(content, embed_cfg)
            except Exception:  # noqa: BLE001
                embedding = None
            db.add(
                DocumentChunk(
                    document_id=document.id,
                    kb_id=document.kb_id,
                    org_id=document.org_id,
                    chunk_index=index,
                    content=content,
                    token_count=len(content),
                    embedding=embedding,
                    metadata_={"source": document.filename, "chunk": index, "tokens": len(content)},
                )
            )

        document.status = "ready"
        document.error_message = ""
        _set_task(db, task, "succeeded", 100)
        db.commit()
    except Exception as exc:  # noqa: BLE001
        document.status = "failed"
        document.error_message = str(exc)[:500]
        _set_task(db, task, "failed", None, error=str(exc)[:500])
        db.commit()
        raise


def retry_document(db: Session, document: Document) -> None:
    """失败重试：重置状态并重新执行流水线。"""
    document.status = "pending"
    document.error_message = ""
    task = db.scalar(
        select(ProcessingTask)
        .where(ProcessingTask.document_id == document.id, ProcessingTask.task_type == "parse")
        .order_by(ProcessingTask.id.desc())
    )
    if task is not None:
        task.status = "pending"
        task.error_message = ""
        task.attempts += 1
        task.progress = 0
    db.commit()
    process_document(db, document)
