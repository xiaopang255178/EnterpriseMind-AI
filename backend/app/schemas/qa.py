from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=4000)
    kb_id: int | None = None
    conversation_id: int | None = None


class Citation(BaseModel):
    index: int
    document_id: int
    source: str = ""
    snippet: str = ""


class AskResponse(BaseModel):
    answer: str
    refused: bool
    citations: list[Citation] = []
    conversation_id: int
    message_id: int


class ConversationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    kb_id: int | None
    title: str
    created_at: datetime
    updated_at: datetime


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    role: str
    content: str
    citations: list = []
    created_at: datetime


class FeedbackRequest(BaseModel):
    rating: str = Field(pattern="^(up|down)$")
    comment: str = Field(default="", max_length=1000)
