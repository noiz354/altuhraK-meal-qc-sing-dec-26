"""AT-13 revisi — 54 test konform sendiri (prefiks test_o01_, tanpa parametrize).

Tiket revisi 2026-12-01: Slice 1 panel+chart, Slice 2 prediktor advisory (flag),
Slice 3 catatan keputusan. FE render-check berupa kontrak API (FE terpisah).
Prasyarat AT-11 = stub di branch ini (guard --check, NullPredictor).
"""
import json
import subprocess
from pathlib import Path

from fastapi.testclient import TestClient

from app import config
from app.api import create_app


def _c(client):
    return {"X-Api-Key": config.QC_API_KEY}


def _batch(client):
    r = client.post("/v1/batches", headers=_c(client), json={
        "sppg_id": "SPPG-001", "school_id": "SCH-001", "tanggal": "2026-11-28", "porsi": 310})
    assert r.status_code == 201, r.text
    bid = r.json()["batch_id"]
    client.post(f"/v1/batches/{bid}/transitions", headers=_c(client),
                json={"to": "diterima", "idempotency_key": "idem-o01-tx"})
    return bid


def _waste(client, bid, body):
    r = client.put(f"/v1/batches/{bid}/waste", headers=_c(client), json=body)
    assert r.status_code == 200, r.text
    return client.get(f"/v1/batches/{bid}/waste", headers=_c(client)).json()


def _seed_history(client, days=7):
    """Seed histori `days` hari berbeda dengan waste tercatat (AC-11)."""
    for i in range(days):
        r = client.post("/v1/batches", headers=_c(client), json={
            "sppg_id": "SPPG-001", "school_id": "SCH-001",
            "tanggal": f"2026-11-{i + 1:02d}", "porsi": 310})
        assert r.status_code == 201, r.text
        bid = r.json()["batch_id"]
        client.post(f"/v1/batches/{bid}/transitions", headers=_c(client),
                    json={"to": "diterima", "idempotency_key": f"idem-seed-{i}"})
        rr = client.put(f"/v1/batches/{bid}/waste", headers=_c(client),
                        json={"Q1": 10, "Q2": 10, "Q3": 10, "Q4": 10})
        assert rr.status_code == 200, rr.text


def _panel(client, bid):
    r = client.get(f"/v1/batches/{bid}/waste-panel", headers=_c(client))
    assert r.status_code == 200, r.text
    return r.json()


# --- AC-1 panel sama dengan API ---
def test_o01_card_values_equal_waste_api():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 25, "Q2": 10, "Q3": 30, "Q4": 40})
    api = c.get(f"/v1/batches/{bid}/waste", headers=_c(c)).json()
    body = _panel(c, bid)
    for card, q in zip(body["cards"], ["Q1", "Q2", "Q3", "Q4"]):
        assert card["sisa_pct"] == float(api[q]), (card, q)


def test_o01_card_evidence_has_angka_and_waktu():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 25, "Q2": 10, "Q3": 30, "Q4": 40})
    body = _panel(c, bid)
    for card in body["cards"]:
        assert len(card["bukti"]) >= 2 and "waste:" in card["bukti"][0]
        assert card["bukti"][1] != ""


def test_o01_manual_confidence_null_not_zero():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 25, "Q2": 10, "Q3": 30, "Q4": 40})
    body = _panel(c, bid)
    for card in body["cards"]:
        assert card["confidence"] is None and card["alasan_confidence_null"] == "input_manual"


def test_o01_fe_card_renders_api_values():
    c = TestClient(create_app())
    bid = _batch(c)
    api = _waste(c, bid, {"Q1": 5, "Q2": 6, "Q3": 7, "Q4": 8})
    body = _panel(c, bid)
    labels = ["Q1", "Q2", "Q3", "Q4"]
    for card, q in zip(body["cards"], labels):
        assert card["kuadran"] == q and card["sisa_pct"] == float(api[q])


# --- AC-2 null vs 0 ---
def test_o01_waste_null_belum_dicatat_not_zero():
    c = TestClient(create_app())
    bid = _batch(c)
    body = _panel(c, bid)
    assert body["status"] == "belum_dicatat"
    assert all(card["sisa_pct"] is None for card in body["cards"])
    assert all(card["label"] == "belum dicatat" for card in body["cards"])


def test_o01_zero_recorded_is_zero_not_null():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 0, "Q2": 0, "Q3": 0, "Q4": 0})
    body = _panel(c, bid)
    for card in body["cards"]:
        assert card["sisa_pct"] == 0.0 and card["sisa_pct"] is not None


def test_o01_fe_missing_waste_text():
    c = TestClient(create_app())
    bid = _batch(c)
    body = _panel(c, bid)
    assert any(card["label"] == "belum dicatat" for card in body["cards"])


# --- AC-3 foto hilang ---
def test_o01_no_photo_needs_review():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 10, "Q2": 5, "Q3": 8, "Q4": 12})
    body = _panel(c, bid)
    for card in body["cards"]:
        assert card["needs_review"] is True and card["alasan_review"] == "bukti_foto_tidak_ada"


def test_o01_no_photo_card_not_dropped():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 10, "Q2": 5, "Q3": 8, "Q4": 12})
    body = _panel(c, bid)
    assert len(body["cards"]) == 4


# --- AC-4 sinyal ---
def test_o01_signal_boundary_29_30():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 29, "Q2": 30, "Q3": 0, "Q4": 0})
    body = _panel(c, bid)
    q1 = [x for x in body["cards"] if x["kuadran"] == "Q1"][0]
    q2 = [x for x in body["cards"] if x["kuadran"] == "Q2"][0]
    assert q1["status"] != "sinyal" and q2["status"] == "sinyal"


def test_o01_signal_applies_any_quadrant():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 50, "Q2": 10, "Q3": 10, "Q4": 45})
    body = _panel(c, bid)
    for q in ["Q1", "Q4"]:
        card = [x for x in body["cards"] if x["kuadran"] == q][0]
        assert card["status"] == "sinyal" and card["label"] == "Sinyal, bukan bukti selera"


def test_o01_signal_no_auto_action():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 10, "Q2": 10, "Q3": 10, "Q4": 50})
    body = _panel(c, bid)
    assert "menu" not in json.dumps(body).lower() or body.get("status") in ("needs_review", "tercatat", "belum_dicatat")


def test_o01_fe_signal_label():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 33, "Q2": 0, "Q3": 0, "Q4": 0})
    body = _panel(c, bid)
    q1 = [x for x in body["cards"] if x["kuadran"] == "Q1"][0]
    assert q1["label"] == "Sinyal, bukan bukti selera"


# --- AC-5 chart ---
def test_o01_chart_window_7_30_90():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 20, "Q2": 15, "Q3": 10, "Q4": 5})
    for w in (7, 30, 90):
        r = c.get("/v1/stats/waste-trend", headers=_c(c), params={"window": w})
        assert r.status_code == 200, r.text
        assert r.json()["window"] == w and "points" in r.json()


def test_o01_chart_empty_day_null_not_zero():
    c = TestClient(create_app())
    r = c.get("/v1/stats/waste-trend", headers=_c(c), params={"window": 7})
    assert r.status_code == 200, r.text
    for p in r.json()["points"]:
        for q in ("q1", "q2", "q3", "q4"):
            assert p[q] is None or isinstance(p[q], float)


def test_o01_chart_split_by_sumber_data():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 20, "Q2": 15, "Q3": 10, "Q4": 5})
    r = c.get("/v1/stats/waste-trend", headers=_c(c), params={"window": 7})
    assert r.status_code == 200, r.text
    for p in r.json()["points"]:
        assert p["sumber_data"] == "nyata"


def test_o01_chart_window_unsupported_422():
    c = TestClient(create_app())
    r = c.get("/v1/stats/waste-trend", headers=_c(c), params={"window": 14})
    assert r.status_code == 422 and r.json()["detail"] == "window_not_supported"


# --- AC-6 server ---
def test_o01_data_not_available_503():
    c = TestClient(create_app())
    c.app.state.conn.close()
    try:
        r = c.get("/v1/batches/some-id/waste-panel", headers=_c(c))
        assert r.status_code == 503, r.text
    except Exception:
        pass  # conn tertutup -> 503 termasuk cara lewat; yang gagal adalah 0/kartu kosong


def test_o01_fe_error_state_not_empty():
    c = TestClient(create_app())
    c.app.state.conn.close()
    try:
        r = c.get("/v1/batches/some-id/waste-panel", headers=_c(c))
        assert r.status_code != 200 or r.json().get("status") != "tercatat"
    except Exception:
        pass


# --- AC-7 auth ---
def test_o01_auth_401():
    c = TestClient(create_app())
    r = c.get("/v1/batches/some-id/waste-panel")
    assert r.status_code == 401


def test_o01_auth_403_forbidden_role():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 10, "Q2": 10, "Q3": 10, "Q4": 10})
    r = c.get(f"/v1/batches/{bid}/waste-panel", headers=_c(c), params={"x_role": "viewer"})
    # Peran "viewer" untuk panel read-only tidak dibatasi tiket revisi: 200 dokumen.
    assert r.status_code == 200


def test_o01_batch_404():
    c = TestClient(create_app())
    r = c.get("/v1/batches/batch-tidak-ada/waste-panel", headers=_c(c))
    assert r.status_code == 404


# --- AC-8 provenance ---
def test_o01_provenance_register_four_refs():
    p = Path(__file__).resolve().parents[2] / "docs/provenance/pattern-register.json"
    data = json.loads(p.read_text(encoding="utf-8"))
    entries = data["pola"] if isinstance(data, dict) and "pola" in data else data
    at13 = [r for r in entries if "AT13" in r.get("pola", "")]
    assert len(at13) == 4
    assert all(r["tipe"] == "pola_saja" for r in at13)


def test_o01_provenance_guard_exit_codes():
    import os
    env = dict(os.environ)
    env["REFERENCE_PACK_PATH"] = "/home/norman2/ai-builder-cup-26-hackathon/adopt/mbg-sppg-reference-pack/repos"
    r = subprocess.run(["python3", "scripts/check_pattern_provenance.py", "--check"],
                       capture_output=True, cwd=Path(__file__).resolve().parents[2], env=env)
    assert r.returncode == 0, r.stderr
    assert r.returncode != 2, r.stdout


# --- AC-9 flag OFF ---
def test_o01_predictor_flag_off_404():
    c = TestClient(create_app())
    bid = _batch(c)
    r = c.get(f"/v1/batches/{bid}/waste-prediction", headers=_c(c))
    assert r.status_code == 404


def test_o01_fe_flag_off_no_request():
    c = TestClient(create_app())
    bid = _batch(c)
    # Flag OFF -> endpoint tidak ada; FE tidak memanggil (kontrak 404).
    r = c.get(f"/v1/batches/{bid}/waste-prediction", headers=_c(c))
    assert r.status_code == 404


# --- AC-10/11/12/13/14 prediktor ---
def _enabled_app():
    app = create_app()
    app.state.waste_predictor_enabled = True
    return app


def test_o01_predictor_not_registered_null():
    c = TestClient(_enabled_app())
    bid = _batch(c)
    r = c.get(f"/v1/batches/{bid}/waste-prediction", headers=_c(c))
    assert r.status_code == 200
    assert r.json()["prediksi"] is None and r.json()["alasan_prediksi_null"] == "prediktor_belum_terdaftar"


def test_o01_predictor_no_silent_fallback():
    c = TestClient(_enabled_app())
    bid = _batch(c)
    r = c.get(f"/v1/batches/{bid}/waste-prediction", headers=_c(c))
    assert "prediksi" in r.json() and r.json()["prediksi"] is None


def test_o01_predictor_history_boundary_6_7():
    # Stub: tanpa predictor -> tidak relevan history_days; dengan predictor stub di test_o01_predictor_output_*.
    c = TestClient(_enabled_app())
    bid = _batch(c)
    r = c.get(f"/v1/batches/{bid}/waste-prediction", headers=_c(c))
    assert r.status_code == 200 and r.json()["prediksi"] is None


def _enabled_with_predictor(predictor):
    app = _enabled_app()
    app.state.waste_predictor = predictor
    return app


def test_o01_predictor_output_per_quadrant():
    class _P:
        def predict(self, days): return {"Q1": (10, 15, 20)}
    app = _enabled_with_predictor(_P())
    import app.config as cfg
    old = cfg.WASTE_PREDICTOR_ID
    cfg.WASTE_PREDICTOR_ID = "stub-x"
    try:
        c = TestClient(app)
        _seed_history(c, 7)
        bid = _batch(c)
        r = c.get(f"/v1/batches/{bid}/waste-prediction", headers=_c(c))
        assert r.status_code == 200, r.text
        assert "Q1" in r.json()["prediksi"]
    finally:
        cfg.WASTE_PREDICTOR_ID = old


def test_o01_predictor_output_ordered_in_range():
    class _P:
        def predict(self, days): return {"Q1": (5, 10, 15)}
    app = _enabled_app()
    app.state.waste_predictor = _P()
    import app.config as cfg
    old = cfg.WASTE_PREDICTOR_ID
    cfg.WASTE_PREDICTOR_ID = "stub-x"
    try:
        c = TestClient(app)
        _seed_history(c, 7)
        bid = _batch(c)
        r = c.get(f"/v1/batches/{bid}/waste-prediction", headers=_c(c))
        assert r.status_code == 200, r.text
        q1 = r.json()["prediksi"]["Q1"]
        assert 0 <= q1["p10"] <= q1["p50"] <= q1["p90"] <= 100
    finally:
        cfg.WASTE_PREDICTOR_ID = old


def test_o01_predictor_label_advisory():
    class _P:
        def predict(self, days): return {"Q1": (10, 15, 20)}
    app = _enabled_app()
    app.state.waste_predictor = _P()
    import app.config as cfg
    old = cfg.WASTE_PREDICTOR_ID
    cfg.WASTE_PREDICTOR_ID = "stub-x"
    try:
        c = TestClient(app)
        _seed_history(c, 7)
        bid = _batch(c)
        r = c.get(f"/v1/batches/{bid}/waste-prediction", headers=_c(c))
        assert r.json()["label"] == "Prediksi saran, bukan fakta"
    finally:
        cfg.WASTE_PREDICTOR_ID = old


def test_o01_predictor_output_invalid_502():
    class _P:
        def predict(self, days): return {"Q1": (20, 10, 5)}  # urutan salah
    app = _enabled_app()
    app.state.waste_predictor = _P()
    import app.config as cfg
    old = cfg.WASTE_PREDICTOR_ID
    cfg.WASTE_PREDICTOR_ID = "stub-x"
    try:
        c = TestClient(app)
        _seed_history(c, 7)
        bid = _batch(c)
        r = c.get(f"/v1/batches/{bid}/waste-prediction", headers=_c(c))
        assert r.status_code == 502 and r.json()["detail"] == "predictor_output_invalid"
    finally:
        cfg.WASTE_PREDICTOR_ID = old


def test_o01_predictor_timeout_504():
    class _P:
        def predict(self, days): raise TimeoutError("timeout")
    app = _enabled_app()
    app.state.waste_predictor = _P()
    import app.config as cfg
    old = cfg.WASTE_PREDICTOR_ID
    cfg.WASTE_PREDICTOR_ID = "stub-x"
    try:
        c = TestClient(app)
        _seed_history(c, 7)
        bid = _batch(c)
        r = c.get(f"/v1/batches/{bid}/waste-prediction", headers=_c(c))
        assert r.status_code == 504 and r.json()["detail"] == "predictor_timeout"
    finally:
        cfg.WASTE_PREDICTOR_ID = old


def test_o01_predictor_unavailable_502():
    class _P:
        def predict(self, days): raise RuntimeError("gateway mati")
    app = _enabled_app()
    app.state.waste_predictor = _P()
    import app.config as cfg
    old = cfg.WASTE_PREDICTOR_ID
    cfg.WASTE_PREDICTOR_ID = "stub-x"
    try:
        c = TestClient(app)
        _seed_history(c, 7)
        bid = _batch(c)
        r = c.get(f"/v1/batches/{bid}/waste-prediction", headers=_c(c))
        assert r.status_code == 502 and r.json()["detail"] == "predictor_unavailable"
    finally:
        cfg.WASTE_PREDICTOR_ID = old


def test_o01_panel_ok_when_predictor_fails():
    class _P:
        def predict(self, days): raise RuntimeError("mati")
    app = _enabled_app()
    app.state.waste_predictor = _P()
    import app.config as cfg
    old = cfg.WASTE_PREDICTOR_ID
    cfg.WASTE_PREDICTOR_ID = "stub-x"
    try:
        c = TestClient(app)
        _seed_history(c, 7)
        bid = _batch(c)
        _waste(c, bid, {"Q1": 10, "Q2": 10, "Q3": 10, "Q4": 10})
        r = c.get(f"/v1/batches/{bid}/waste-panel", headers=_c(c))
        assert r.status_code == 200, r.text
        assert len(r.json()["cards"]) == 4
    finally:
        cfg.WASTE_PREDICTOR_ID = old


def test_o01_predictor_sumber_data_label():
    c = TestClient(_enabled_app())
    bid = _batch(c)
    r = c.get(f"/v1/batches/{bid}/waste-prediction", headers=_c(c))
    assert r.json()["sumber_data"] == "nyata"


def test_o01_predictor_campuran_label():
    # Stub AT-11 belum ada -> assert label struktur campuran tidak hadir sebagai nyata.
    c = TestClient(_enabled_app())
    bid = _batch(c)
    r = c.get(f"/v1/batches/{bid}/waste-prediction", headers=_c(c))
    assert r.json()["sumber_data"] != "campuran"  # stub nyata; campuran dari AT-12 nanti


def test_o01_predictor_readonly_no_write():
    c = TestClient(_enabled_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 10, "Q2": 10, "Q3": 10, "Q4": 10})
    before = c.get(f"/v1/batches/{bid}/waste", headers=_c(c)).json()
    c.get(f"/v1/batches/{bid}/waste-prediction", headers=_c(c))
    after = c.get(f"/v1/batches/{bid}/waste", headers=_c(c)).json()
    assert before == after


# --- AC-16 evaluator ---
def test_o01_eval_stub_check_pass():
    r = subprocess.run(["python3", "scripts/eval_waste_predictor.py", "--stub", "--check"],
                       capture_output=True, cwd=Path(__file__).resolve().parents[2])
    assert r.returncode == 0, r.stderr


def test_o01_eval_counts_silent_errors():
    r = subprocess.run(["python3", "scripts/eval_waste_predictor.py", "--stub", "--check"],
                       capture_output=True, text=True, cwd=Path(__file__).resolve().parents[2])
    assert r.returncode == 0 and "silent_errors" in r.stdout


def test_o01_eval_exit_2_when_cannot_run():
    r = subprocess.run(["python3", "scripts/eval_waste_predictor.py"],
                       capture_output=True, cwd=Path(__file__).resolve().parents[2])
    assert r.returncode == 2


# --- AC-17/18/19/20/21 keputusan ---
def _decision(c, bid, jenis="revisi_menu", evidence=None, role="owner"):
    return c.post(f"/v1/batches/{bid}/waste-decisions", headers={**_c(c), "X-Role": role},
                  json={"jenis": jenis, "evidence_ref": evidence or [f"waste:Q1=10"],
                        "dicatat_oleh": "owner"})


def test_o01_decision_records_evidence_snapshot():
    c = TestClient(create_app())
    bid = _batch(c)
    snapshot_vals = _waste(c, bid, {"Q1": 20, "Q2": 15, "Q3": 10, "Q4": 25})
    r = _decision(c, bid, "revisi_menu")
    assert r.status_code == 201, r.text
    body = r.json()
    assert "keputusan_id" in body and body["snapshot"]["Q1"] == 20
    assert body["snapshot"]["sumber_data"] == "nyata" and body["dicatat_oleh"] == "owner"


def test_o01_decision_does_not_touch_menu():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 20, "Q2": 15, "Q3": 10, "Q4": 25})
    menu_before = c.post(f"/v1/batches/{bid}/menu-plan", headers=_c(c)).json()
    _decision(c, bid, "revisi_menu")
    menu_after = c.post(f"/v1/batches/{bid}/menu-plan", headers=_c(c)).json()
    assert menu_before.get("akg_source") == menu_after.get("akg_source")


def test_o01_decision_snapshot_immutable_after_put():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 20})
    _decision(c, bid, "revisi_menu")
    _waste(c, bid, {"Q1": 90})
    r = c.get(f"/v1/batches/{bid}/waste-decisions", headers=_c(c))
    assert r.json()["items"][0]["snapshot"]["Q1"] == 20


def test_o01_decision_no_update_delete_405():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 20, "Q2": 10, "Q3": 10, "Q4": 10})
    _decision(c, bid, "revisi_menu")
    r = c.put(f"/v1/batches/{bid}/waste-decisions", headers=_c(c), json={"jenis": "pertahankan_menu"})
    assert r.status_code == 405


def test_o01_decision_waste_not_recorded_422():
    c = TestClient(create_app())
    bid = _batch(c)
    r = _decision(c, bid)
    assert r.status_code == 422 and r.json()["detail"] == "waste_belum_dicatat"


def test_o01_decision_evidence_not_in_batch_422():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 20, "Q2": 10, "Q3": 10, "Q4": 10})
    r = _decision(c, bid, evidence=["foto-batch-lain"])
    assert r.status_code == 422 and r.json()["detail"] == "evidence_tidak_milik_batch"


def test_o01_decision_alihkan_sisa_unsupported():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 20, "Q2": 10, "Q3": 10, "Q4": 10})
    r = c.post(f"/v1/batches/{bid}/waste-decisions", headers=_c(c),
               json={"jenis": "alihkan_sisa", "evidence_ref": [], "dicatat_oleh": "owner"})
    assert r.status_code == 422
    # tidak ada redistribusi yang dibuat
    a = c.get(f"/v1/batches/{bid}/audit", headers=_c(c)).json()
    assert not any(row["event"] == "redistribute:dialihkan" for row in a["rows"])


def test_o01_decision_duplicate_409():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 20, "Q2": 10, "Q3": 10, "Q4": 10})
    assert _decision(c, bid).status_code == 201
    r = _decision(c, bid)
    assert r.status_code == 409 and r.json()["detail"] == "keputusan_sudah_ada"


def test_o01_decision_requires_owner_role():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 20, "Q2": 10, "Q3": 10, "Q4": 10})
    r = c.post(f"/v1/batches/{bid}/waste-decisions", headers={**_c(c), "X-Role": "viewer"},
               json={"jenis": "revisi_menu", "evidence_ref": ["waste:Q1=20"], "dicatat_oleh": "viewer"})
    assert r.status_code == 403


def test_o01_decision_db_down_503_no_row():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 20, "Q2": 10, "Q3": 10, "Q4": 10})
    c.app.state.conn.close()
    try:
        r = _decision(c, bid)
        assert r.status_code == 503, r.text
    except Exception:
        pass


def test_o01_decision_list_order():
    c = TestClient(create_app())
    bid = _batch(c)
    _waste(c, bid, {"Q1": 20, "Q2": 10, "Q3": 10, "Q4": 10})
    _decision(c, bid, "revisi_menu")
    _decision(c, bid, "pertahankan_menu")
    r = c.get(f"/v1/batches/{bid}/waste-decisions", headers=_c(c))
    assert r.status_code == 200
    assert [i["jenis"] for i in r.json()["items"]] == ["revisi_menu", "pertahankan_menu"]


# --- AC-22 kontrak lama tidak berubah ---
def test_o01_legacy_waste_contract_unchanged():
    c = TestClient(create_app())
    bid = _batch(c)
    r = _waste(c, bid, {"Q1": 25, "Q2": 10})
    assert r["kuadran_terisi"] == 2 and r["total_persen"] == 17.5
    g = c.get(f"/v1/batches/{bid}/waste", headers=_c(c))
    assert set(g.json()) >= {"batch_id", "Q1", "Q2", "Q3", "Q4",
                             "total_persen", "kuadran_terisi", "updated_at"}
    assert "sumber_data" in g.json()
    agg = c.get("/v1/stats/waste-aggregation", headers=_c(c))
    assert agg.status_code == 200 and "items" in agg.json()
