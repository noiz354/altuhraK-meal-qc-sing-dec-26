import psycopg
import psycopg.errors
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
    try:
        with conn.cursor() as cur:
            cur.execute("UPDATE audit_logs SET event='tamper'")
        raise AssertionError("harusnya RaiseException (audit immutable)")
    except psycopg.errors.RaiseException:
        pass

def test_audit_rejects_delete():
    conn = connect()
    _save(conn)
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM audit_logs")
        raise AssertionError("harusnya RaiseException (audit immutable)")
    except psycopg.errors.RaiseException:
        pass

def test_chain_detects_handcrafted_bad_row():
    conn = connect()
    _save(conn)
    with conn.cursor() as cur:
        cur.execute("INSERT INTO audit_logs(record_id,event,prev_hash,row_hash,created_at) "
                    "VALUES (%s,%s,%s,%s,%s)", ("x", "evil", "0" * 64, "deadbeef", "2026-01-01"))
    conn.commit()
    assert verify_chain(conn) is False
