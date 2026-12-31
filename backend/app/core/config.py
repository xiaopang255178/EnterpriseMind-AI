from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """应用配置，优先读取环境变量，其次 .env 文件。"""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "EnterpriseMind AI"
    app_version: str = "1.6.5"
    environment: str = "development"
    api_v1_prefix: str = "/api/v1"
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:5175",
        "http://127.0.0.1:5175",
        "http://localhost:48767",
        "http://127.0.0.1:48767",
        "capacitor://localhost",
        "http://localhost",
        "null",
    ]
    release_file: str = ""
    database_url: str = "postgresql+psycopg://em_user:em_pass@localhost:5432/enterprisemind"
    jwt_secret_key: str = "change-me-in-production-use-at-least-32-bytes"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 14

    # 对象存储（MinIO / S3 兼容）
    minio_endpoint: str = "localhost:9000"
    minio_access_key: str = "minioadmin"
    minio_secret_key: str = "change-me"
    minio_bucket: str = "enterprisemind"
    minio_secure: bool = False
    # 开发/测试模式下使用本地文件系统替代 MinIO
    storage_backend: str = "minio"

    # 上传限制
    max_upload_size_mb: int = 50
    allowed_file_types: list[str] = ["pdf", "docx", "txt"]


@lru_cache
def get_settings() -> Settings:
    return Settings()