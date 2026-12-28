from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ModelConfigCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    provider_type: str = Field(default="openai_compatible", pattern="^(openai_compatible|ollama)$")
    base_url: str = Field(default="", max_length=512)
    api_key: str = Field(default="", max_length=512)
    model_name: str = Field(min_length=1, max_length=120)
    timeout_seconds: int = Field(default=60, ge=1, le=600)
    is_default: bool = False
    enabled: bool = True


class ModelConfigUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    provider_type: str | None = Field(default=None, pattern="^(openai_compatible|ollama)$")
    base_url: str | None = Field(default=None, max_length=512)
    api_key: str | None = Field(default=None, max_length=512)
    model_name: str | None = Field(default=None, min_length=1, max_length=120)
    timeout_seconds: int | None = Field(default=None, ge=1, le=600)
    is_default: bool | None = None
    enabled: bool | None = None


class ModelConfigOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    org_id: int
    name: str
    provider_type: str
    base_url: str
    has_api_key: bool
    model_name: str
    timeout_seconds: int
    is_default: bool
    enabled: bool
    created_at: datetime


class EmbeddingConfigCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    provider_type: str = Field(default="openai_compatible", pattern="^(openai_compatible|ollama)$")
    base_url: str = Field(default="", max_length=512)
    api_key: str = Field(default="", max_length=512)
    model_name: str = Field(min_length=1, max_length=120)
    dimension: int = Field(default=1536, ge=1)
    is_active: bool = False


class EmbeddingConfigUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    provider_type: str | None = Field(default=None, pattern="^(openai_compatible|ollama)$")
    base_url: str | None = Field(default=None, max_length=512)
    api_key: str | None = Field(default=None, max_length=512)
    model_name: str | None = Field(default=None, min_length=1, max_length=120)
    dimension: int | None = Field(default=None, ge=1)
    is_active: bool | None = None


class EmbeddingConfigOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    org_id: int
    name: str
    provider_type: str
    base_url: str
    has_api_key: bool
    model_name: str
    dimension: int
    is_active: bool
    created_at: datetime
