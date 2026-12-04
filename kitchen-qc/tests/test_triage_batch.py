"""Regresi triase batch: /v1/triage/{batch_id} tidak boleh 500.

Bug 2026-12-02: handler query `qc_records WHERE batch_id` padahal kolom itu tidak
ada di skema -> ProgrammingError -> 500 untuk SEMUA batch. Test ini mengunci
perilaku yang benar: 200 + gate needs_review bila belum ada hasil QC, dan
200 + kategori/evidence bila qc_records punya batch_id tersebut.
"""
import os

import pytest

pytestmark = pytest.mark.skipif(os.environ.get("ENV") != "LOCAL", reason="need LOCAL")


def _client():
    from fastapi.testclient import TestClient
    from app.api import create_app
    from app import config
    return TestClient(create_app()), {"X-API-Key": config.QC_API_KEY}


def _seed_batch(conn) -> str:
    from app import store
    sppg_id = store.create_sppg(conn, "SPPG Triase", "Jl. Uji", 100)
    school_id = store.create_school(conn, "SD Triase", sppg_id, 100)
    return store.create_batch(conn, sppg_id=sppg_id, school_id=school_id,
                              tanggal="2026-12-02", porsi=100)


def test_triage_without_qc_result_returns_200_needs_review():
    from app import store
    conn = store.connect()
    try:
        batch_id = _seed_batch(conn)
        client, headers = _client()
        r = client.get(f"/v1/triage/{batch_id}", headers=headers)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["gate"] == "needs_review"
        assert body["category"] is None
        assert body["evidence"] == []
    finally:
        conn.close()


def test_triage_reads_latest_qc_result_of_its_batch():
    from app import store
    conn = store.connect()
    try:
        batch_id = _seed_batch(conn)
        store.save_result(conn, verdict="sisa_banyak", confidence=0.9,
                          evidence=("foto:Q4 sisa >30%",), model="uji", prompt_version="f01-v0",
                          gate="auto", batch_id=batch_id)
        # hasil batch lain tidak boleh bocor ke batch ini
        other = _seed_batch(conn)
        store.save_result(conn, verdict="sisa_sedikit", confidence=0.95,
                          evidence=("foto:Q1 sisa 10%",), model="uji", prompt_version="f01-v0",
                          gate="auto", batch_id=other)

        client, headers = _client()
        r = client.get(f"/v1/triage/{batch_id}", headers=headers)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["category"] == "sisa_banyak"
        assert body["gate"] == "auto"
        assert body["evidence"] == ["foto:Q4 sisa >30%"]
    finally:
        conn.close()


def test_triage_unknown_batch_still_404():
    client, headers = _client()
    r = client.get("/v1/triage/tidak-ada", headers=headers)
    assert r.status_code == 404
