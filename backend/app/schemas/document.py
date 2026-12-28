from datetime import datetime

from pydantic import BaseModel, ConfigDict


class DocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    org_id: int
    kb_id: int
    filename: str
    file_type: str
    file_size: int
    file_hash: str
    version: int
    status: str
    error_message: str
    uploaded_by: int | None
    created_at: datetime
    updated_at: datetime


class ChunkOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    document_id: int
    chunk_index: int
    content: str
    token_count: int


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    document_id: int
    task_type: str
    status: str
    progress: int
    error_message: str
    attempts: int
    started_at: datetime | None
    finished_at: datetime | None
    created_at: datetime


class Page(BaseModel):
    items: list
    total: int
    page: int
    page_size: int
