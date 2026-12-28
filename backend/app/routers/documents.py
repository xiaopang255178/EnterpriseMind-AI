from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.deps import get_current_user, require_permission
from app.core.responses import ok
from app.db.session import get_db
from app.models import Document, DocumentChunk, ProcessingTask, User
from app.schemas.document import ChunkOut, DocumentOut, TaskOut
from app.services.processing import process_document, retry_document
from app.services.storage import delete_object, file_sha256, put_object

router = APIRouter(prefix="/documents", tags=["documents"])
settings = get_settings()


def _doc_dict(doc: Document) -> dict:
    return DocumentOut.model_validate(doc).model_dump()


def _get_owned_document(db: Session, document_id: int, user: User) -> Document:
    doc = db.get(Document, document_id)
    if doc is None or doc.org_id != user.org_id or doc.deleted_at is not None:
        raise HTTPException(status_code=404, detail="文档不存在")
    return doc


@router.get("")
def list_documents(
    kb_id: int | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    stmt = select(Document).where(Document.org_id == user.org_id, Document.deleted_at.is_(None))
    if kb_id is not None:
        stmt = stmt.where(Document.kb_id == kb_id)
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    rows = db.scalars(stmt.order_by(Document.id.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return ok(
        {
            "items": [_doc_dict(d) for d in rows],
            "total": total,
            "page": page,
            "page_size": page_size,
        }
    )


@router.post("/upload/{kb_id}", status_code=status.HTTP_201_CREATED)
async def upload_document(
    kb_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("doc:manage")),
) -> dict:
    from app.models import KnowledgeBase

    kb = db.get(KnowledgeBase, kb_id)
    if kb is None or kb.org_id != user.org_id:
        raise HTTPException(status_code=404, detail="知识库不存在")

    filename = file.filename or "untitled"
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in settings.allowed_file_types:
        raise HTTPException(status_code=400, detail=f"不支持的文件类型: {ext or '未知'}，仅支持 {'/'.join(settings.allowed_file_types)}")

    data = await file.read()
    if len(data) > settings.max_upload_size_mb * 1024 * 1024:
        raise HTTPException(status_code=413, detail=f"文件超过 {settings.max_upload_size_mb}MB 限制")

    file_hash = file_sha256(data)
    existing = db.scalar(
        select(Document).where(
            Document.org_id == user.org_id,
            Document.kb_id == kb_id,
            Document.file_hash == file_hash,
            Document.deleted_at.is_(None),
        )
    )
    if existing is not None:
        raise HTTPException(status_code=409, detail="该文件已上传，请勿重复上传")

    doc = Document(
        org_id=user.org_id,
        kb_id=kb_id,
        filename=filename,
        file_type=ext,
        file_size=len(data),
        file_hash=file_hash,
        storage_key=f"{user.org_id}/{kb_id}/v1/{filename}",
        status="pending",
        uploaded_by=user.id,
    )
    db.add(doc)
    db.flush()
    put_object(doc.storage_key, data, content_type=file.content_type or "application/octet-stream")
    db.commit()
    db.refresh(doc)

    # 同步执行处理流水线（阶段 4 简化；后续可迁入后台任务队列）
    try:
        process_document(db, doc)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"文档处理失败: {exc}") from exc
    db.refresh(doc)
    return ok(_doc_dict(doc))


@router.get("/{document_id}")
def get_document(document_id: int, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)) -> dict:
    return ok(_doc_dict(_get_owned_document(db, document_id, user)))


@router.post("/{document_id}/retry")
def retry_document_endpoint(document_id: int, db: Session = Depends(get_db),
                            user: User = Depends(get_current_user)) -> dict:
    doc = _get_owned_document(db, document_id, user)
    try:
        retry_document(db, doc)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"重试失败: {exc}") from exc
    db.refresh(doc)
    return ok(_doc_dict(doc))


@router.delete("/{document_id}")
def delete_document(document_id: int, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)) -> dict:
    doc = _get_owned_document(db, document_id, user)
    delete_object(doc.storage_key)
    from datetime import datetime, timezone

    doc.deleted_at = datetime.now(timezone.utc)
    doc.status = "deleted"
    db.commit()
    return ok(None, "已删除")


@router.get("/{document_id}/chunks")
def list_chunks(document_id: int, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)) -> dict:
    _get_owned_document(db, document_id, user)
    rows = db.scalars(
        select(DocumentChunk).where(DocumentChunk.document_id == document_id).order_by(DocumentChunk.chunk_index)
    ).all()
    return ok([ChunkOut.model_validate(c).model_dump() for c in rows])


@router.get("/{document_id}/tasks")
def list_tasks(document_id: int, db: Session = Depends(get_db),
               user: User = Depends(get_current_user)) -> dict:
    _get_owned_document(db, document_id, user)
    rows = db.scalars(
        select(ProcessingTask).where(ProcessingTask.document_id == document_id).order_by(ProcessingTask.id)
    ).all()
    return ok([TaskOut.model_validate(t).model_dump() for t in rows])
