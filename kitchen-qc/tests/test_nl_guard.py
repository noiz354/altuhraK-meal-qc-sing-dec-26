"""Slice 1 AT-02: guard SELECT + allowlist + LIMIT (tanpa DB/jaringan)."""
import pytest

from app.nl_sql_guard import GuardError, guard_sql

ALLOW = {"batches", "waste", "sppg", "schools"}
COLS = {
    "batches": {"batch_id", "sppg_id", "school_id", "tanggal", "porsi", "status",
                "jumlah_diterima", "jumlah_dibalikin"},
    "waste": {"batch_id", "q1", "q2", "q3", "q4", "total_persen", "kuadran_terisi"},
    "sppg": {"id", "nama", "status"},
    "schools": {"id", "nama", "sppg_id", "status"},
}


def test_nl_guard_allows_select():
    out = guard_sql("SELECT AVG(w.q4) FROM batches b JOIN waste w ON w.batch_id = b.batch_id",
                    ALLOW, COLS)
    assert "LIMIT 1000" in out


def test_nl_guard_limit_variants():
    assert "LIMIT 1000" in guard_sql("SELECT 1 FROM batches", ALLOW, COLS)
    assert "LIMIT 5" in guard_sql("SELECT 1 FROM batches LIMIT 5", ALLOW, COLS)
    assert "LIMIT 1000" in guard_sql("SELECT 1 FROM batches LIMIT 5000", ALLOW, COLS)


def test_nl_guard_rejects_drop():
    with pytest.raises(GuardError):
        guard_sql("DROP TABLE waste", ALLOW, COLS)
    with pytest.raises(GuardError):
        guard_sql("SELECT 1 FROM batches; DROP TABLE waste", ALLOW, COLS)
    with pytest.raises(GuardError):
        guard_sql("UPDATE waste SET q1 = 0", ALLOW, COLS)


def test_nl_guard_rejects_write_cte_and_into():
    with pytest.raises(GuardError):
        guard_sql("WITH x AS (DELETE FROM waste RETURNING *) SELECT * FROM x", ALLOW, COLS)
    with pytest.raises(GuardError):
        guard_sql("SELECT * INTO hasil FROM waste", ALLOW, COLS)


def test_nl_guard_rejects_table_outside_allowlist():
    with pytest.raises(GuardError):
        guard_sql("SELECT siswa_ref FROM pantangan", ALLOW, COLS)
    with pytest.raises(GuardError):
        guard_sql("SELECT * FROM secrets", ALLOW, COLS)


def test_nl_guard_rejects_column_outside_allowlist():
    with pytest.raises(GuardError):
        guard_sql("SELECT siswa_ref FROM batches", ALLOW, COLS)
    with pytest.raises(GuardError):
        guard_sql("SELECT b.siswa_ref FROM batches b", ALLOW, COLS)


def test_nl_guard_rejects_per_student_listing():
    # Kolom PII tidak ada di allowlist -> ditolak sebagai unknown_column/table.
    with pytest.raises(GuardError):
        guard_sql("SELECT siswa_ref, q4 FROM pantangan", ALLOW, COLS)
