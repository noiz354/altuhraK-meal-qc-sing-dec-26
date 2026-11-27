import sqlite3

import pytest

from app.store import connect, save_result, verify_chain


def _save(conn) -> str:
    return save_result(conn, verdict="PASS", confidence=0.9, evidence=("foto:1",),
                       model="m", prompt_version="v1", gate="auto")


def test_chain_verifies_after_two_saves():
    conn = connect()
    _save(conn)
    _save(conn)
    assert verify_chain(conn) is True


def test_audit_rejects_update():
    conn = connect()
    _save(conn)
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute("UPDATE audit_logs SET event='tamper'")
    conn.rollback()


def test_audit_rejects_delete():
    conn = connect()
    _save(conn)
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute("DELETE FROM audit_logs")
    conn.rollback()


def test_chain_detects_handcrafted_bad_row():
    conn = connect()
    _save(conn)
    conn.execute("INSERT INTO audit_logs(record_id,event,prev_hash,row_hash,created_at) "
                 "VALUES ('x','evil',?,'deadbeef','2026-01-01')", ("0" * 64,))
    conn.commit()
    assert verify_chain(conn) is False
