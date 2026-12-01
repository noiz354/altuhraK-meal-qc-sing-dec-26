"""AT-05 edge job — banner tertunda (didefinisikan di panel ringkasan server)."""
from datetime import datetime, timedelta, timezone

from app import config, store
from app.coldchain import store as cc_store
from app.coldchain.eskalasi import EskalasiConfig

NOW = datetime(2026, 11, 30, 10, 0, tzinfo=timezone.utc)
CFG = EskalasiConfig(status="sementara")


def test_controlroom_job_delay_banner():
    # Job tidak sukses > X: incident tetap di Perlu respons (bukan hilang);
    # panel melaporkan ringkasan != semua_normal sehingga banner server jalan.
    conn = store.connect()
    try:
        cc_store.create_incident(conn, sensor_id="sns_delay", suhu_puncak=9.0,
                                 batas_ambang=5.0, ambang_status="sementara",
                                 now=NOW - timedelta(minutes=60), cfg=CFG)
    finally:
        conn.close()
    from fastapi.testclient import TestClient
    from app.api import create_app
    c = TestClient(create_app())
    p = c.get("/v1/coldchain/panel", headers={"X-Api-Key": config.QC_API_KEY}).json()
    assert p["ringkasan"] == "perlu_respons"
    assert p["ringkasan"] != "semua_normal"
    # Satu eksekusi menaikkan paling banyak 1 tingkat meski tenggat lama lewat.
    conn = store.connect()
    try:
        out = cc_store.run_escalation_job(conn, cfg=CFG, now=NOW)
        rows = cc_store.list_incidents(conn, kelompok="aktif")
        assert out["naik"] == 1
        assert rows[0]["tingkat_eskalasi"] == 1
    finally:
        conn.close()
