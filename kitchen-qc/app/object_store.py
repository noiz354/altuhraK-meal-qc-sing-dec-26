"""Object storage S3-compatible untuk semua upload (tanpa Docker).

Backend: SeaweedFS S3 (binary `weed`, Apache-2.0) di 127.0.0.1:9000.
Kontrak: bila S3 mati -> simpan lokal (MEDIA_DIR/data/live-frames) + log,
jangan 500. Kunci objek: `<prefix>/<id>.<ext>` (tanpa traversal).
"""
from __future__ import annotations

import logging
import os
import re

log = logging.getLogger(__name__)

_ENDPOINT = os.environ.get("S3_ENDPOINT_URL", "http://127.0.0.1:9000")
_ACCESS = os.environ.get("S3_ACCESS_KEY", "seaweed")
_SECRET = os.environ.get("S3_SECRET_KEY", "seaweed")
_REGION = os.environ.get("S3_REGION", "us-east-1")

_BUCKETS = {
    "frames": os.environ.get("S3_BUCKET_FRAMES", "mealqc-frames"),
    "photos": os.environ.get("S3_BUCKET_PHOTOS", "mealqc-photos"),
    "videos": os.environ.get("S3_BUCKET_VIDEOS", "mealqc-videos"),
    "audio": os.environ.get("S3_BUCKET_AUDIO", "mealqc-audio"),
    "invoices": os.environ.get("S3_BUCKET_INVOICES", "mealqc-invoices"),
}

_KEY_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.\-/]{0,180}$")

_client = None


def enabled() -> bool:
    """S3 dipakai bila endpoint terjangkau; selain itu fallback lokal."""
    return bool(os.environ.get("S3_ENABLED", "true").lower() in ("1", "true", "yes"))


def _get():
    global _client
    if _client is not None:
        return _client
    import boto3
    from botocore.config import Config
    _client = boto3.client(
        "s3", endpoint_url=_ENDPOINT, aws_access_key_id=_ACCESS,
        aws_secret_access_key=_SECRET, region_name=_REGION,
        config=Config(signature_version="s3v4", connect_timeout=2, read_timeout=10,
                       retries={"max_attempts": 1}))
    return _client


def _safe_key(key: str) -> str:
    if not _KEY_RE.match(key or "") or ".." in key:
        raise ValueError("object key tidak valid")
    return key


def put(kind: str, key: str, data: bytes, content_type: str = "application/octet-stream") -> str:
    """Simpan objek -> URI `s3://bucket/key`. Gagal (S3 mati) -> raise, pemanggil fallback lokal."""
    bucket = _BUCKETS[kind]
    key = _safe_key(key)
    _get().put_object(Bucket=bucket, Key=key, Body=data, ContentType=content_type)
    return f"s3://{bucket}/{key}"


def get(uri: str) -> bytes:
    """Ambil objek dari URI s3://bucket/key."""
    if not uri.startswith("s3://"):
        raise ValueError("bukan URI s3")
    rest = uri[5:]
    bucket, _, key = rest.partition("/")
    resp = _get().get_object(Bucket=bucket, Key=_safe_key(key))
    return resp["Body"].read()


def presigned_get(uri: str, expires_s: int = 3600) -> str:
    """URL unduh sementara untuk objek S3."""
    rest = uri[5:]
    bucket, _, key = rest.partition("/")
    return _get().generate_presigned_url(
        "get_object", Params={"Bucket": bucket, "Key": _safe_key(key)}, ExpiresIn=expires_s)
