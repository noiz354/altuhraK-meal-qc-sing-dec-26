#!/usr/bin/env python3
"""Shared client for the Vultr Inference API (stdlib only, zero deps).

Single source of truth: openapi.json + reference/ docs in this repo.
Never prints the API key. Loads .env from cwd or the skill's own directory.
"""
from __future__ import annotations

import argparse
import hashlib
import hmac
import io
import json
import mimetypes
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

API_BASE = os.environ.get("VULTR_INFERENCE_API_URL", "https://api.vultrinference.com/v1")

# Retry-after for 429: the API uses Retry-After seconds.
FINAL_JOB_STATUSES = {"completed", "failed", "cancelled", "expired"}


class VultrApiError(Exception):
    def __init__(self, status: int, body, url: str, method: str):
        self.status = status
        self.body = body
        self.url = url
        self.method = method
        msg = body
        if isinstance(body, dict):
            err = body.get("error", body)
            if isinstance(err, dict):
                msg = err.get("message") or json.dumps(err)
            else:
                msg = str(err)
        super().__init__(f"Vultr API {method} {url} -> HTTP {status}: {msg}")


def find_project_env() -> Path | None:
    """Locate .env walking up from cwd, then from this script's directory."""
    seen = []
    for start in (Path.cwd(), Path(__file__).resolve().parent.parent.parent):
        for candidate in (start / ".env", start.parent / ".env", start.parent.parent / ".env"):
            candidate = candidate.resolve()
            if candidate not in seen and candidate.is_file():
                seen.append(candidate)
    candidates = sorted(seen, key=lambda p: p.parent.resolve() == Path.cwd().resolve(), reverse=True)
    return candidates[0] if candidates else None


def load_env(verbose: bool = False) -> None:
    """Populate os.environ from .env (never clobbers existing vars, never prints values)."""
    env_file = find_project_env()
    if env_file is None:
        return
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip().removeprefix("export").strip()
        if key and key not in os.environ:
            os.environ[key] = value.strip().strip('"').strip("'")
    if verbose:
        print(f"[env] loaded {env_file.name} from {env_file.parent}")


def api_key() -> str:
    load_env()
    key = os.environ.get("VULTR_INFERENCE_API_KEY") or os.environ.get("KEY")
    if not key:
        raise SystemExit(
            "No API key found. Set VULTR_INFERENCE_API_KEY (or KEY) in environment or .env "
            "in the project directory."
        )
    return key


def _build_multipart(fields: dict, files: dict) -> tuple[bytes, str]:
    boundary = "----VultrBoundary" + uuid.uuid4().hex
    buf = io.BytesIO()
    for name, value in (fields or {}).items():
        buf.write(f"--{boundary}\r\nContent-Disposition: form-data; name=\"{name}\"\r\n\r\n".encode())
        buf.write(str(value).encode())
        buf.write(b"\r\n")
    for name, path in (files or {}).items():
        path = Path(path)
        if not path.is_file():
            raise VultrApiError(0, f"file not found: {path}", "", "file")
        ctype = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        buf.write(f"--{boundary}\r\nContent-Disposition: form-data; name=\"{name}\"; filename=\"{path.name}\"\r\n".encode())
        buf.write(f"Content-Type: {ctype}\r\n\r\n".encode())
        buf.write(path.read_bytes())
        buf.write(b"\r\n")
    buf.write(f"--{boundary}--\r\n".encode())
    return buf.getvalue(), boundary


def request(
    method: str,
    path: str,
    json_body: dict | None = None,
    params: dict | None = None,
    multipart_fields: dict | None = None,
    multipart_files: dict | None = None,
    headers: dict | None = None,
    base: str = API_BASE,
    timeout: float = 600.0,
) -> dict | bytes:
    """Perform an API call and return the parsed JSON (or raw bytes for binary/SSE)."""
    url = base.rstrip("/") + path
    if params:
        url += "?" + urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})

    req_headers = {"Authorization": f"Bearer {api_key()}", "Accept": "application/json"}
    if headers:
        req_headers.update(headers)

    data = None
    ctype = None
    if multipart_files or multipart_fields:
        data, boundary = _build_multipart(multipart_fields or {}, multipart_files or {})
        ctype = f"multipart/form-data; boundary={boundary}"
    elif json_body is not None:
        data = json.dumps(json_body).encode()
        ctype = "application/json"
    if ctype:
        req_headers["Content-Type"] = ctype

    req = urllib.request.Request(url, data=data, headers=req_headers, method=method.upper())
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            content_type = resp.headers.get("Content-Type", "")
            raw = resp.read()
            return _maybe_json(raw, resp.status, content_type)
    except urllib.error.HTTPError as e:
        raw = e.read()
        body = raw.decode("utf-8", errors="replace")
        try:
            parsed = json.loads(body)
        except json.JSONDecodeError:
            parsed = {"error": {"message": body[:2000]}}
        raise VultrApiError(e.code, parsed, url, method) from None


def _maybe_json(raw: bytes, status: int, content_type: str):
    """Parse JSON when the response looks like JSON; otherwise return raw bytes."""
    if "json" in content_type or content_type.startswith("text/plain"):
        text = raw.decode("utf-8", errors="replace")
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            return text
    return raw


def stream_lines(path: str, json_body: dict | None = None, params: dict | None = None, **kw):
    """Yield decoded non-empty SSE lines from a streaming endpoint."""
    url = API_BASE.rstrip("/") + path
    if params:
        url += "?" + urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
    data = json.dumps(json_body).encode() if json_body is not None else None
    body = data
    req = urllib.request.Request(url, data=body, headers={
        "Authorization": f"Bearer {api_key()}",
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
    }, method="POST" if json_body is not None else "GET")
    try:
        with urllib.request.urlopen(req, timeout=kw.get("timeout", 600.0)) as resp:
            for raw in resp:
                line = raw.decode("utf-8", errors="replace").rstrip()
                if line:
                    yield line
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(raw)
        except json.JSONDecodeError:
            parsed = {"error": {"message": raw[:2000]}}
        raise VultrApiError(e.code, parsed, url, "POST") from None


def _save(raw: bytes, out: str | None, content_type: str = "") -> dict:
    """Write binary data to a local file, inferring an extension when missing."""
    if not out:
        raise SystemExit("Refusing to save: pass --output. Refusing to print binary to stdout.")
    out_path = Path(out).expanduser().resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if not out_path.suffix:
        ext = {"/audio/mpeg": ".mp3", "/audio/mp3": ".mp3", "audio/mpeg": ".mp3",
               "audio/wav": ".wav", "video/mp4": ".mp4"}.get(content_type.split(";")[0], ".bin")
        out_path = out_path.with_suffix(ext)
    out_path.write_bytes(raw)
    return {"saved": str(out_path), "bytes": len(raw), "content_type": content_type}


def _err_body(e: urllib.error.HTTPError) -> dict:
    raw = e.read().decode("utf-8", errors="replace")
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {"error": {"message": raw[:2000]}}


def download(path: str, out: str | None, params: dict | None = None, timeout: float = 1200.0) -> dict:
    """Download a binary resource (video/audio) from an API path to a local file."""
    url = API_BASE.rstrip("/") + path
    if params:
        url += "?" + urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {api_key()}"})
    content_type = ""
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            content_type = resp.headers.get("Content-Type", "")
            raw = resp.read()
    except urllib.error.HTTPError as e:
        raise VultrApiError(e.code, _err_body(e), url, "GET") from None
    return _save(raw, out, content_type)


def download_url(url: str, out: str | None, timeout: float = 1200.0) -> dict:
    """Download from an absolute URL (job unsigned_urls / stream_url).

    Presigned links break when signed with our Bearer token, so a 401/403 on
    the first attempt is retried without any Authorization header.
    """
    content_type = ""
    raw = b""
    try:
        req = urllib.request.Request(url, headers={"Authorization": f"Bearer {api_key()}"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            content_type = resp.headers.get("Content-Type", "")
            raw = resp.read()
    except urllib.error.HTTPError as e:
        if e.code not in (401, 403):
            raise VultrApiError(e.code, _err_body(e), url, "GET") from None
        try:
            req = urllib.request.Request(url)  # presigned: no auth header
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                content_type = resp.headers.get("Content-Type", "")
                raw = resp.read()
        except urllib.error.HTTPError as e2:
            raise VultrApiError(e2.code, _err_body(e2), url, "GET") from None
    return _save(raw, out, content_type)


def poll_job(fetcher, job_id: str, timeout: float = 1800.0, interval: float = 5.0, verbose: bool = True) -> dict:
    """Poll GET /{kind}/{id} until the job reaches a terminal status."""
    deadline = time.time() + timeout
    last = None
    while time.time() < deadline:
        job = fetcher(job_id)
        last = job
        status = job.get("status", "")
        progress = job.get("progress")
        if verbose:
            extra = f" progress={progress}%" if progress is not None else ""
            print(f"[job] {job_id}: {status}{extra}", file=sys.stderr)
        if status in FINAL_JOB_STATUSES:
            if status in ("failed", "cancelled", "expired"):
                err = job.get("error") or job.get("error_code") or status
                raise VultrApiError(0, {"error": {"message": f"job {status}: {err}"}}, f"/{job_id}", "poll")
            return job
        time.sleep(interval)
    raise VultrApiError(0, {"error": {"message": f"job {job_id} did not finish within {timeout}s"}}, f"/{job_id}", "poll")


def verify_webhook(raw_body: bytes, signature_header: str, secret: str, tolerance: int = 300) -> bool:
    """Verify an X-Vultr-Signature header: HMAC-SHA256 over '<t>.<raw body>'."""
    pairs = [part.split("=", 1) for part in signature_header.split(",")]
    timestamp = next((v for k, v in pairs if k == "t"), None)
    if timestamp is None:
        return False
    try:
        if abs(time.time() - int(timestamp)) > tolerance:
            return False
    except ValueError:
        return False
    expected = hmac.new(secret.encode(), f"{timestamp}.".encode() + raw_body, hashlib.sha256).hexdigest()
    return any(k == "v1" and hmac.compare_digest(expected, v) for k, v in pairs)


def add_data_arg(p: argparse.ArgumentParser, use="Payload. Use inline JSON or @file.json") -> None:
    p.add_argument("--data", metavar="JSON|@FILE", help=use)


def parse_data(raw: str | None):
    """--data accepts inline JSON or @path-to-file."""
    if raw is None:
        return None
    text = raw
    if raw.startswith("@"):
        p = Path(raw[1:])
        if not p.is_file():
            raise SystemExit(f"data file not found: {p}")
        text = p.read_text(encoding="utf-8")
    return json.loads(text)


def print_json(obj) -> None:
    print(json.dumps(obj, indent=2, ensure_ascii=False))


def out_artifact(obj: dict | None = None, default: str = "output") -> str:
    d = os.environ.get("VULTR_OUTPUT_DIR", default)
    Path(d).mkdir(parents=True, exist_ok=True)
    return d