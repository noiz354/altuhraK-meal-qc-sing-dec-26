"""Persistensi QC + audit append-only berantai (A4).

SQLite untuk dev; produksi Postgres (P2) memakai skema yang sama.
"""
from __future__ import annotations

import hashlib
import json
import sqlite3
import uuid
from datetime import datetime, timezone

SCHEMA = """
CREATE TABLE IF NOT EXISTS qc_records (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  verdict TEXT NOT NULL,
  confidence REAL NOT NULL,
  evidence TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  gate TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS kitchen_logs (
  id TEXT PRIMARY KEY,
  sppg_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  audio_ext TEXT NOT NULL,
  audio_bytes INTEGER NOT NULL,
  transcript TEXT,
  suhu_c REAL,
  porsi INTEGER,
  menu TEXT,
  kategori TEXT,
  severity INTEGER,
  model TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  gate TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_logs (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id TEXT NOT NULL,
  event TEXT NOT NULL,
  prev_hash TEXT NOT NULL,
  row_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit_logs
BEGIN SELECT RAISE(ABORT, 'audit_logs is immutable'); END;
CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit_logs
BEGIN SELECT RAISE(ABORT, 'audit_logs is immutable'); END;
"""

GENESIS = "0" * 64


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _payload(record_id: str, event: str, created_at: str) -> str:
    return json.dumps({"record_id": record_id, "event": event, "ts": created_at},
                      sort_keys=True, separators=(",", ":"))


def connect(path: str = ":memory:") -> sqlite3.Connection:
    # check_same_thread=False: FastAPI TestClient menjalankan request di thread lain.
    conn = sqlite3.connect(path, check_same_thread=False)
    conn.executescript(SCHEMA)
    return conn


def append_audit(conn: sqlite3.Connection, record_id: str, event: str) -> str:
    last = conn.execute("SELECT row_hash FROM audit_logs ORDER BY seq DESC LIMIT 1").fetchone()
    prev = last[0] if last else GENESIS
    created_at = _now()
    row_hash = hashlib.sha256((prev + _payload(record_id, event, created_at)).encode()).hexdigest()
    conn.execute(
        "INSERT INTO audit_logs(record_id, event, prev_hash, row_hash, created_at) VALUES (?,?,?,?,?)",
        (record_id, event, prev, row_hash, created_at))
    return row_hash


def save_result(conn: sqlite3.Connection, *, verdict: str, confidence: float,
                evidence: tuple[str, ...], model: str, prompt_version: str,
                gate: str) -> str:
    record_id = uuid.uuid4().hex
    conn.execute(
        "INSERT INTO qc_records VALUES (?,?,?,?,?,?,?,?)",
        (record_id, _now(), verdict, confidence, json.dumps(list(evidence)),
         model, prompt_version, gate))
    append_audit(conn, record_id, "qc_result_created")
    conn.commit()
    return record_id


def save_kitchen_log(conn: sqlite3.Connection, *, sppg_id: str, audio_ext: str,
                     audio_bytes: int, transcript: str | None, fields: dict,
                     model: str, prompt_version: str, gate: str) -> str:
    record_id = uuid.uuid4().hex
    conn.execute(
        "INSERT INTO kitchen_logs VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        (record_id, sppg_id, _now(), audio_ext, audio_bytes, transcript,
         fields.get("suhu_c"), fields.get("porsi"), fields.get("menu"),
         fields.get("kategori"), fields.get("severity"), model, prompt_version, gate))
    append_audit(conn, record_id, "kitchen_log_created")
    conn.commit()
    return record_id


def verify_chain(conn: sqlite3.Connection) -> bool:
    prev = GENESIS
    for record_id, event, prev_hash, row_hash, created_at in conn.execute(
            "SELECT record_id, event, prev_hash, row_hash, created_at FROM audit_logs ORDER BY seq"):
        expected = hashlib.sha256((prev + _payload(record_id, event, created_at)).encode()).hexdigest()
        if prev_hash != prev or row_hash != expected:
            return False
        prev = row_hash
    return True
