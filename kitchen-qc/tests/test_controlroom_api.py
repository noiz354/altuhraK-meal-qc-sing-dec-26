"""AT-05 Slice 2/3 BE — ack, eskalasi DB, panel (AC-2..AC-12, edge)."""
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app import config, store
from app.api import create_app
from app.coldchain import store as cc_store
from app.coldchain.eskalasi import EskalasiConfig

NOW = datetime(2026, 11, 30, 10, 0, tzinfo=timezone.utc)
CFG = EskalasiConfig(status="sementara")


def _client():
    return TestClient(create_app())


def _kc():
    return {"X-Api-Key": config.QC_API_KEY}


def _seed(**kw):
    conn = store.connect()
    try:
        return cc_store.create_incident(
            conn, sensor_id=kw.get("sensor_id", "sns_01"),
            nama_unit=kw.get("nama_unit"), suhu_puncak=kw.get("suhu_puncak", 9.0),
            batas_ambang=5.0, ambang_status="sementara", now=kw.get("now", NOW),
            cfg=kw.get("cfg", CFG), incident_id=kw.get("incident_id"))
    finally:
        conn.close()


def _audit_events(iid):
    conn = store.connect()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT event FROM audit_logs WHERE record_id=%s ORDER BY seq", (iid,))
            return [r[0] for r in cur.fetchall()]
    finally:
        conn.close()


def _outbox(kind):
    conn = store.connect()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT payload FROM outbox WHERE kind=%s", (kind,))
            return cur.fetchall()
    finally:
        conn.close()


def test_controlroom_ack_recorded_in_audit():
    iid = _seed()
    c = _client()
    r = c.post(f"/v1/incidents/{iid}/ack", json={"acked_by": "pengawas-1"}, headers=_kc())
    assert r.status_code == 200, r.text
    assert r.json()["pengakuan"] == "sudah"
    events = _audit_events(iid)
    assert any("coldchain_ack:pengawas-1" in e for e in events)
    row = cc_store.get_incident(store.connect(), iid)
    assert row["pengakuan"] == "sudah" and row["diakui_oleh"] == "pengawas-1"


def test_controlroom_ack_same_user_idempotent():
    iid = _seed()
    c = _client()
    h = {**_kc(), "X-Actor": "pengawas-1"}
    assert c.post(f"/v1/incidents/{iid}/ack", json={}, headers=h).status_code == 200
    n = len([e for e in _audit_events(iid) if "coldchain_ack:" in e])
    r2 = c.post(f"/v1/incidents/{iid}/ack", json={}, headers=h)
    assert r2.status_code == 200
    assert len([e for e in _audit_events(iid) if "coldchain_ack:" in e]) == n == 1


def test_controlroom_ack_stops_escalation():
    iid = _seed(now=NOW - timedelta(minutes=30))
    c = _client()
    assert c.post(f"/v1/incidents/{iid}/ack", json={"acked_by": "pengawas-1"}, headers=_kc()).status_code == 200
    conn = store.connect()
    try:
        out = cc_store.run_escalation_job(conn, cfg=CFG, now=NOW)
    finally:
        conn.close()
    assert out["naik"] == 0
    assert _outbox("eskalasi") == []


def test_controlroom_escalation_after_timeout():
    iid = _seed(now=NOW - timedelta(minutes=16))
    conn = store.connect()
    try:
        out = cc_store.run_escalation_job(conn, cfg=CFG, now=NOW)
        row = cc_store.get_incident(conn, iid)
    finally:
        conn.close()
    assert out["naik"] == 1 and row["tingkat_eskalasi"] == 1
    assert row["eskalasi_berikutnya_pada"] is not None  # tenggat di DB
    events = _audit_events(iid)
    assert any("coldchain_eskalasi:sistem:0->1" in e for e in events)
    assert len(_outbox("eskalasi")) == 1


def test_controlroom_escalation_writes_audit_and_outbox_atomically():
    iid = _seed(now=NOW - timedelta(minutes=16))
    conn = store.connect()
    try:
        cc_store.run_escalation_job(conn, cfg=CFG, now=NOW)
    finally:
        conn.close()
    assert any("0->1" in e for e in _audit_events(iid))
    rows = _outbox("eskalasi")
    assert len(rows) == 1
    assert rows[0][0]["penerima"] == "Kepala dapur"


def test_controlroom_escalation_idempotent_double_run():
    iid = _seed(now=NOW - timedelta(minutes=16))
    conn = store.connect()
    try:
        cc_store.run_escalation_job(conn, cfg=CFG, now=NOW)
        cc_store.run_escalation_job(conn, cfg=CFG, now=NOW)
        row = cc_store.get_incident(conn, iid)
    finally:
        conn.close()
    assert row["tingkat_eskalasi"] == 1
    assert len(_outbox("eskalasi")) == 1
    assert len([e for e in _audit_events(iid) if "coldchain_eskalasi" in e]) == 1


def test_controlroom_escalation_stops_at_max_level():
    iid = _seed(now=NOW - timedelta(minutes=90))
    conn = store.connect()
    try:
        cc_store.run_escalation_job(conn, cfg=CFG, now=NOW)
        cc_store.run_escalation_job(conn, cfg=CFG, now=NOW + timedelta(minutes=20))
        cc_store.run_escalation_job(conn, cfg=CFG, now=NOW + timedelta(minutes=40))
        row = cc_store.get_incident(conn, iid)
    finally:
        conn.close()
    assert row["tingkat_eskalasi"] == 2  # max
    assert len(_outbox("eskalasi")) == 2


def test_controlroom_restart_keeps_deadline():
    iid = _seed(now=NOW - timedelta(minutes=10))
    conn = store.connect()
    try:
        row = cc_store.get_incident(conn, iid)
        assert row["eskalasi_berikutnya_pada"] is not None
        # Restart = koneksi baru; tenggat tetap di DB dan job tetap memproses.
        cc_store.run_escalation_job(conn, cfg=CFG, now=NOW + timedelta(minutes=10))
        row2 = cc_store.get_incident(conn, iid)
        assert row2["tingkat_eskalasi"] == 1
    finally:
        conn.close()


def test_controlroom_concurrent_ack_one_winner():
    # Dua pengawas berbeda: satu 200, satu 409 + audit ack_ditolak_sudah_diakui.
    iid = _seed()
    c = _client()
    r1 = c.post(f"/v1/incidents/{iid}/ack", json={"acked_by": "pengawas-1"}, headers=_kc())
    r2 = c.post(f"/v1/incidents/{iid}/ack", json={"acked_by": "pengawas-2"}, headers=_kc())
    statuses = sorted([r1.status_code, r2.status_code])
    assert statuses == [200, 409], (r1.text, r2.text)
    events = _audit_events(iid)
    assert len([e for e in events if "coldchain_ack:" in e]) == 1
    assert any("ack_ditolak_sudah_diakui" in e for e in events)


def test_controlroom_ack_unauthorized_forbidden_not_found():
    iid = _seed()
    c = _client()
    assert c.post(f"/v1/incidents/{iid}/ack", json={}).status_code == 401
    r403 = c.post(f"/v1/incidents/{iid}/ack", json={},
                  headers={**_kc(), "X-Role": "siswa"})
    assert r403.status_code == 403
    r404 = c.post("/v1/incidents/inc_tidak_ada/ack", json={}, headers=_kc())
    assert r404.status_code == 404 and "incident tidak ditemukan" in r404.json()["detail"]
    row = cc_store.get_incident(store.connect(), iid)
    assert row["pengakuan"] == "belum"


def test_controlroom_ack_failure_not_shown_as_acked(monkeypatch):
    import app.coldchain.store as ccs
    iid = _seed()
    real = ccs.ack_incident
    monkeypatch.setattr(ccs, "ack_incident",
                        lambda *a, **k: (_ for _ in ()).throw(RuntimeError("conn refused")))
    c = _client()
    r = c.post(f"/v1/incidents/{iid}/ack", json={"acked_by": "pengawas-1"}, headers=_kc())
    assert r.status_code == 503
    row = cc_store.get_incident(store.connect(), iid)
    assert row["pengakuan"] == "belum"
    monkeypatch.setattr(ccs, "ack_incident", real)


def test_controlroom_db_down_operational_message(monkeypatch):
    import app.coldchain.store as ccs
    monkeypatch.setattr(ccs, "list_incidents",
                        lambda *a, **k: (_ for _ in ()).throw(RuntimeError("conn refused")))
    c = _client()
    r = c.get("/v1/incidents", headers=_kc())
    assert r.status_code == 503
    assert r.json()["detail"] == "Layanan sementara tidak tersedia, data suhu belum bisa ditampilkan"
    r2 = c.get("/v1/coldchain/panel", headers=_kc())
    assert r2.status_code == 503


def test_controlroom_panel_all_normal_requires_conditions():
    conn = store.connect()
    try:
        with conn.cursor() as cur:
            cur.execute("INSERT INTO coldchain_units(sensor_id,nama_unit,pembacaan_terakhir,distribusi) VALUES (%s,%s,%s,%s)",
                        ("sns_01", "Kulkas 1", NOW - timedelta(minutes=3), True))
        conn.commit()
    finally:
        conn.close()
    c = _client()
    r = c.get("/v1/coldchain/panel", headers=_kc())
    assert r.status_code == 200, r.text
    p = r.json()
    # Ambang default belum_diputuskan -> bukan Semua normal.
    assert p["ambang_status"] == "belum_diputuskan"
    assert p["ringkasan"] == "pemantauan_nonaktif"
    assert p["ringkasan"] != "semua_normal"


def test_controlroom_panel_groups_and_order():
    iid = _seed()
    real_now = datetime.now(timezone.utc)
    conn = store.connect()
    try:
        with conn.cursor() as cur:
            cur.execute("INSERT INTO coldchain_units(sensor_id,nama_unit,pembacaan_terakhir,distribusi) VALUES (%s,%s,%s,%s)",
                        ("sns_02", None, real_now - timedelta(minutes=30), True))
            cur.execute("INSERT INTO coldchain_units(sensor_id,nama_unit,pembacaan_terakhir,distribusi) VALUES (%s,%s,%s,%s)",
                        ("sns_03", "Kulkas 3", real_now - timedelta(minutes=2), True))
        conn.commit()
    finally:
        conn.close()
    c = _client()
    p = c.get("/v1/coldchain/panel", headers=_kc()).json()
    assert len(p["perlu_respons"]) == 1
    assert p["perlu_respons"][0]["incident_id"] == iid
    assert p["tanpa_data"][0]["unit"]["sensor_id"] == "sns_02"
    assert any(n["unit"]["sensor_id"] == "sns_03" for n in p["normal"])
    assert p["ringkasan"] == "perlu_respons"


def test_controlroom_no_data_not_green():
    real_now = datetime.now(timezone.utc)
    conn = store.connect()
    try:
        with conn.cursor() as cur:
            cur.execute("INSERT INTO coldchain_units(sensor_id,nama_unit,pembacaan_terakhir,distribusi) VALUES (%s,%s,%s,%s)",
                        ("sns_dead", None, real_now - timedelta(minutes=30), True))
        conn.commit()
    finally:
        conn.close()
    c = _client()
    p = c.get("/v1/coldchain/panel", headers=_kc()).json()
    assert p["ringkasan"] != "semua_normal"
    assert len(p["tanpa_data"]) == 1
    assert p["tanpa_data"][0]["senyap_menit"] >= 30


def test_controlroom_resolved_keeps_history():
    iid = _seed()
    c = _client()
    assert c.post(f"/v1/incidents/{iid}/ack", json={"acked_by": "pengawas-1"}, headers=_kc()).status_code == 200
    conn = store.connect()
    try:
        with conn.cursor() as cur:
            cur.execute("UPDATE coldchain_incidents SET kondisi='pulih' WHERE incident_id=%s", (iid,))
        conn.commit()
        aktif = cc_store.list_incidents(conn, kelompok="aktif")
        riwayat = cc_store.list_incidents(conn, kelompok="riwayat")
    finally:
        conn.close()
    assert all(r["incident_id"] != iid for r in aktif)
    assert any(r["incident_id"] == iid for r in riwayat)


def test_controlroom_undecided_labels(monkeypatch):
    # Ambang belum_diputuskan -> panel bukan Semua normal.
    c = _client()
    p = c.get("/v1/coldchain/panel", headers=_kc()).json()
    assert p["ambang_status"] == "belum_diputuskan"
    assert p["ringkasan"] == "pemantauan_nonaktif"
    # Eskalasi belum_diputuskan: incident tetap tampil, penerima belum ditetapkan.
    iid = _seed()
    p2 = c.get("/v1/coldchain/panel", headers=_kc()).json()
    assert len(p2["perlu_respons"]) == 1
    assert p2["perlu_respons"][0]["penerima_saat_ini"] == "penerima belum ditetapkan"
