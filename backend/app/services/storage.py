"""对象存储抽象：生产用 MinIO（S3 兼容），开发/测试用本地文件系统。"""
import hashlib
import shutil
from pathlib import Path

from app.core.config import get_settings

settings = get_settings()

_LOCAL_ROOT = Path(".temp/em-storage")


def _local_path(storage_key: str) -> Path:
    return _LOCAL_ROOT / storage_key


def _ensure_local_dir(storage_key: str) -> Path:
    path = _local_path(storage_key)
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


_client = None


def _get_minio_client():
    global _client
    if _client is not None:
        return _client
    from minio import Minio

    _client = Minio(
        settings.minio_endpoint,
        access_key=settings.minio_access_key,
        secret_key=settings.minio_secret_key,
        secure=settings.minio_secure,
    )
    if not _client.bucket_exists(settings.minio_bucket):
        _client.make_bucket(settings.minio_bucket)
    return _client


def put_object(storage_key: str, data: bytes, content_type: str = "application/octet-stream") -> None:
    if settings.storage_backend == "local":
        path = _ensure_local_dir(storage_key)
        path.write_bytes(data)
        return
    from minio.error import S3Error

    client = _get_minio_client()
    from io import BytesIO

    client.put_object(settings.minio_bucket, storage_key, BytesIO(data), len(data), content_type=content_type)


def get_object(storage_key: str) -> bytes:
    if settings.storage_backend == "local":
        return _local_path(storage_key).read_bytes()
    client = _get_minio_client()
    response = client.get_object(settings.minio_bucket, storage_key)
    try:
        return response.read()
    finally:
        response.close()
        response.release_conn()


def delete_object(storage_key: str) -> None:
    if settings.storage_backend == "local":
        path = _local_path(storage_key)
        if path.exists():
            path.unlink()
        return
    from minio.error import S3Error

    client = _get_minio_client()
    try:
        client.remove_object(settings.minio_bucket, storage_key)
    except S3Error:
        pass


def file_sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()
