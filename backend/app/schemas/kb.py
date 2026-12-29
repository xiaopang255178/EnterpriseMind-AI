from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class KbCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=2000)
    category: str = Field(default="", max_length=64)
    tags: list[str] = Field(default_factory=list)


class KbUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    category: str | None = Field(default=None, max_length=64)
    tags: list[str] | None = None
    status: str | None = Field(default=None, pattern="^(active|archived)$")


class KbMemberAdd(BaseModel):
    user_id: int
    access_level: str = Field(default="viewer", pattern="^(owner|editor|viewer)$")


class KbOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    org_id: int
    name: str
    description: str
    category: str
    tags: list[str]
    status: str
    created_by: int | None
    created_at: datetime
    updated_at: datetime
    document_count: int = 0
    member_count: int = 0
