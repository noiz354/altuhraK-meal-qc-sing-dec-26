"""E2E backend A-G per kontrak openapi.yaml (45 fitur)."""
from fastapi.testclient import TestClient
from app import config
from app.api import create_app

def _c(client):
    return {"X-Api-Key": config.QC_API_KEY}

def _batch(client):
    r = client.post("/v1/batches", headers=_c(client), json={
        "sppg_id": "SPPG-001", "school_id": "SCH-001", "tanggal": "2026-11-28", "porsi": 310})
    assert r.status_code == 201, r.text
    return r.json()["batch_id"]

def test_04_20_batch_lifecycle():
    c = TestClient(create_app())
    bid = _batch(c)
    r = c.get(f"/v1/batches/{bid}", headers=_c(c))
    assert r.status_code == 200 and r.json()["status"] == "dikirim"
    r = c.post(f"/v1/batches/{bid}/transitions", headers={**_c(c), "Idempotency-Key": "idem-0001"},
               json={"to": "diterima", "jumlah": 278, "idempotency_key": "idem-0001"})
    assert r.status_code == 200 and r.json()["status"] == "diterima"
    # idempotency replay: tidak dobel
    r2 = c.post(f"/v1/batches/{bid}/transitions", headers={**_c(c), "Idempotency-Key": "idem-0001"},
               json={"to": "diterima", "jumlah": 278, "idempotency_key": "idem-0001"})
    assert r2.status_code == 200
    rows = c.get(f"/v1/batches/{bid}", headers=_c(c)).json()
    assert rows["jumlah_diterima"] == 278

def test_invalid_transition_409():
    c = TestClient(create_app())
    bid = _batch(c)
    r = c.post(f"/v1/batches/{bid}/transitions", headers={**_c(c), "Idempotency-Key": "idem-0002"},
               json={"to": "dibalikkan", "idempotency_key": "idem-0002"})
    assert r.status_code == 409 and r.json()["detail"] == "invalid_transition"

def test_custody_sopir_cannot_self_receive():
    """Sopir dilarang to=diterima (403); sekolah boleh; sopir boleh jemput."""
    c = TestClient(create_app())
    bid = _batch(c)
    # Sopir menekan "diterima" -> 403 custody_denied
    r = c.post(f"/v1/batches/{bid}/transitions",
               headers={**_c(c), "Idempotency-Key": "cus-00000001"},
               json={"to": "diterima", "idempotency_key": "cus-00000001", "actor": "sopir"})
    assert r.status_code == 403 and r.json()["detail"] == "custody_denied", r.text
    # Sekolah mengonfirmasi -> 200
    r = c.post(f"/v1/batches/{bid}/transitions",
               headers={**_c(c), "Idempotency-Key": "cus-00000002"},
               json={"to": "diterima", "idempotency_key": "cus-00000002", "actor": "sekolah"})
    assert r.status_code == 200 and r.json()["status"] == "diterima", r.text
    # Sopir jemput: diterima->dibalikkan tetap ditolak (harus lewat dihitung)
    r = c.post(f"/v1/batches/{bid}/transitions",
               headers={**_c(c), "Idempotency-Key": "cus-00000003"},
               json={"to": "dibalikkan", "idempotency_key": "cus-00000003", "actor": "sopir"})
    assert r.status_code == 409 and r.json()["detail"] == "invalid_transition"

def test_custody_missing_actor_in_production():
    """Tanpa actor untuk to=diterima -> 400 di production (fail-closed custody)."""
    import app.config as cfg
    c = TestClient(create_app())
    bid = _batch(c)
    old = cfg._is_prod
    cfg._is_prod = True
    try:
        r = c.post(f"/v1/batches/{bid}/transitions",
                   headers={**_c(c), "Idempotency-Key": "cus-00000004"},
                   json={"to": "diterima", "idempotency_key": "cus-00000004"})
        assert r.status_code == 400 and r.json()["detail"] == "actor_required", r.text
    finally:
        cfg._is_prod = old

def test_05_waste_requires_received():
    c = TestClient(create_app())
    bid = _batch(c)
    r = c.put(f"/v1/batches/{bid}/waste", headers=_c(c), json={"Q1": 25, "Q2": 10})
    assert r.status_code == 409 and r.json()["detail"] == "batch_not_received"
    c.post(f"/v1/batches/{bid}/transitions", headers={**_c(c), "Idempotency-Key": "k1-00000001"},
           json={"to": "diterima", "idempotency_key": "k1-00000001"})
    r = c.put(f"/v1/batches/{bid}/waste", headers=_c(c), json={"Q1": 25, "Q2": 10})
    assert r.status_code == 200 and r.json()["kuadran_terisi"] == 2 and r.json()["total_persen"] == 17.5
    # Sisa parsial (2 kuadran) tidak boleh mengubah status: tetap diterima.
    assert c.get(f"/v1/batches/{bid}", headers=_c(c)).json()["status"] == "diterima"

def test_05b_waste_complete_moves_to_dihitung():
    """Deadlock sopir: sisa Q1-Q4 lengkap => status diterima -> dihitung (eksplisit)."""
    c = TestClient(create_app())
    bid = _batch(c)
    c.post(f"/v1/batches/{bid}/transitions", headers={**_c(c), "Idempotency-Key": "w1-00000001"},
           json={"to": "diterima", "idempotency_key": "w1-00000001"})
    r = c.put(f"/v1/batches/{bid}/waste", headers=_c(c),
              json={"Q1": 25, "Q2": 10, "Q3": 30, "Q4": 40})
    assert r.status_code == 200 and r.json()["status"] == "dihitung", r.text
    assert c.get(f"/v1/batches/{bid}", headers=_c(c)).json()["status"] == "dihitung"
    # Sopir kini bisa jemput: dihitung -> dibalikkan sah.
    r = c.post(f"/v1/batches/{bid}/transitions", headers={**_c(c), "Idempotency-Key": "w1-00000002"},
               json={"to": "dibalikkan", "idempotency_key": "w1-00000002"})
    assert r.status_code == 200 and r.json()["status"] == "dibalikkan", r.text
    # Audit mencatat transisi otomatis.
    a = c.get(f"/v1/batches/{bid}/audit", headers=_c(c)).json()
    assert any(row["event"] == "batch_transition:dihitung" for row in a["rows"])

def test_13_audit_chain_ok():
    c = TestClient(create_app())
    bid = _batch(c)
    c.post(f"/v1/batches/{bid}/transitions", headers={**_c(c), "Idempotency-Key": "k2-00000001"},
           json={"to": "diterima", "idempotency_key": "k2-00000001"})
    r = c.get(f"/v1/batches/{bid}/audit", headers=_c(c))
    assert r.status_code == 200 and r.json()["chain_ok"] is True and len(r.json()["rows"]) >= 1

def test_14_coldchain_hmac():
    import json as _j
    from app.security import sign
    c = TestClient(create_app())
    raw = _j.dumps({"batch_id": "b-any", "suhu_c": 9.0, "ts": "2026-11-28T00:00:00Z"}).encode()
    sig, ts = sign(config.WEBHOOK_SECRET, raw)
    r = c.post("/v1/webhooks/coldchain", content=raw,
               headers={"Content-Type": "application/json", "X-Signature": sig, "X-Timestamp": str(ts)})
    assert r.status_code == 202 and r.json()["pelanggaran"] is True
    # replay: timestamp lama -> 401
    r2 = c.post("/v1/webhooks/coldchain", content=raw,
               headers={"Content-Type": "application/json", "X-Signature": sig, "X-Timestamp": "1"})
    assert r2.status_code == 401
    # signature salah -> 401
    r3 = c.post("/v1/webhooks/coldchain", content=raw,
               headers={"Content-Type": "application/json", "X-Signature": "sha256=" + "0"*64, "X-Timestamp": str(ts)})
    assert r3.status_code == 401

def test_26_rag_empty_is_found_false():
    # AC-4 (F02 + openapi.yaml implemented): korpus kosong -> 503 corpus_unavailable,
    # bukan 200. Field found/gate tetap di body agar FE bisa bedakan "tidak ada korpus"
    # dari "ada jawaban bersitasi" tanpa parsing detail saja.
    c = TestClient(create_app())
    r = c.post("/v1/rag/ask", headers=_c(c), json={"question": "apakah ayam harus halal?"})
    assert r.status_code == 503
    assert r.json()["detail"] == "corpus_unavailable"
    assert r.json()["found"] is False
    assert r.json()["gate"] == "needs_review"

def test_16_17_sppg_school():
    c = TestClient(create_app())
    r = c.post("/v1/sppg", headers=_c(c), json={"nama": "SPPG Kebayoran", "alamat": "Jl 1", "kapasitas_per_hari": 500})
    assert r.status_code == 201 and r.json()["status"] == "terdaftar"
    sid = r.json()["id"]
    r = c.post("/v1/schools", headers=_c(c), json={"nama": "SDN 09", "sppg_id": sid, "kuota_porsi_per_hari": 180})
    assert r.status_code == 201
    sch_id = r.json()["id"]
    # Q-KELOLA-1: daftar sekolah + nama untuk dropdown owner (tanpa endpoint, FE hanya ID mentah).
    r = c.get("/v1/schools", headers=_c(c))
    assert r.status_code == 200
    items = r.json()["items"]
    row = next(x for x in items if x["id"] == sch_id)
    assert row["nama"] == "SDN 09" and row["sppg_id"] == sid
    assert row["kuota_porsi_per_hari"] == 180 and row["status"] == "terdaftar"
    r = c.get("/v1/schools")
    assert r.status_code == 401

def test_08_pantangan_rejects_bad_ref():
    c = TestClient(create_app())
    r = c.post("/v1/pantangan", headers=_c(c), json={"siswa_ref": "ab", "kategori": "alergi"})
    assert r.status_code == 422
    r = c.post("/v1/pantangan", headers=_c(c), json={"siswa_ref": "A7F2", "kategori": "alergi"})
    assert r.status_code == 201 and r.json()["siswa_ref"] == "A7F2"

def test_12_inspection_alasan_explicit():
    c = TestClient(create_app())
    r = c.post("/v1/inspection", headers=_c(c), json={"school_id": "SDN 05", "strata": "prioritas", "checklist": ["Kebersihan area"]})
    assert r.status_code == 201 and "Q4 di bawah 35%" in r.json()["alasan"]

def test_02_signal_create_and_list():
    c = TestClient(create_app())
    bid = _batch(c)
    r = c.post(f"/v1/batches/{bid}/signals", headers=_c(c), json={"source": "sekolah", "text": "lauk asin", "urgency": "high"})
    assert r.status_code == 201
    r = c.get(f"/v1/batches/{bid}/signals", headers=_c(c))
    assert r.status_code == 200 and len(r.json()["items"]) == 1

def test_22_redistribute_requires_suhu():
    c = TestClient(create_app())
    bid = _batch(c)
    r = c.post(f"/v1/batches/{bid}/redistribute", headers=_c(c), json={"jumlah_porsi": 40, "penerima": "yayasan_al_hikmah", "verifikasi_suhu": False})
    assert r.status_code == 422
    r = c.post(f"/v1/batches/{bid}/redistribute", headers=_c(c), json={"jumlah_porsi": 40, "penerima": "yayasan_al_hikmah", "verifikasi_suhu": True})
    assert r.status_code == 201 and r.json()["status"] == "dialihkan"

def test_40_live_policy():
    c = TestClient(create_app())
    r = c.get("/v1/qc/live/policy", headers=_c(c))
    assert r.status_code == 200 and r.json()["policy_version"] == "live-policy-1"
    assert any(x["id"] == "L2" for x in r.json()["rungs"])

def test_01_menu_plan_unverified():
    c = TestClient(create_app())
    bid = _batch(c)
    r = c.post(f"/v1/batches/{bid}/menu-plan", headers=_c(c))
    # akg_source: "unverified" (pre-AT-01) atau sumber CSV resmi (AT-01 slice 2, D4 RESOLVED).
    assert r.status_code == 200 and r.json()["akg_source"] in (
        "unverified",
        "akg.csv (Permenkes 28/2019) + tkpi.csv (TKPI 2017)",
    )
    assert "D4" in r.json()["open_questions"] or "ambang per porsi" in str(r.json()["open_questions"]).lower()

def test_missing_api_key_401():
    c = TestClient(create_app())
    assert c.get("/v1/batches").status_code == 401

def test_11_invoice_stub():
    c = TestClient(create_app())
    r = c.post("/v1/invoices", headers={**_c(c), "Idempotency-Key": "inv-00000001"},
               files={"photo": ("nota.jpg", b"datafake", "image/jpeg")})
    assert r.status_code == 201, r.text
    # basis bisa "estimasi" atau "perlu_dicek" tergantung confidence vision
    assert r.json()["basis"] in ("estimasi", "perlu_dicek") and r.json()["total_rp"] == 0
    # idempotent replay
    r2 = c.post("/v1/invoices", headers={**_c(c), "Idempotency-Key": "inv-00000001"},
                files={"photo": ("nota.jpg", b"datafake", "image/jpeg")})
    assert r2.status_code == 201

def test_01b_menu_plan_body_and_idempotency():
    c = TestClient(create_app())
    bid = _batch(c)
    # Body contract (horizon_days/include_foodbank) dihormati, tidak 422.
    r = c.post(f"/v1/batches/{bid}/menu-plan", headers=_c(c), json={"horizon_days": 10, "include_foodbank": False})
    assert r.status_code == 200, r.text
    assert (
        r.json()["akg_source"] == "unverified"
        or r.json()["akg_source"] == "akg.csv (Permenkes 28/2019) + tkpi.csv (TKPI 2017)"
    ) and (
        "D4" in r.json()["open_questions"]
        or "ambang per porsi" in str(r.json()["open_questions"]).lower()
    )
    # AiResult contract: confidence+evidence+model+prompt_version+gate (P4 advisory).
    body = r.json()
    assert "confidence" in body and "evidence" in body and "model" in body and "prompt_version" in body and "gate" in body
    # Idempotency: key yang sama tidak menulis audit kedua (AC-9).
    # POST pertama di atas (tanpa key) sudah 1 audit; pakai key baru untuk replay.
    h = {**_c(c), "Idempotency-Key": "idem-menu-00000001"}
    aud0 = c.get(f"/v1/batches/{bid}/audit", headers=_c(c)).json()
    n0 = len([row for row in aud0["rows"] if row["event"] == "menu_plan_proposed"])
    r1 = c.post(f"/v1/batches/{bid}/menu-plan", headers=h, json={"horizon_days": 10})
    r2 = c.post(f"/v1/batches/{bid}/menu-plan", headers=h, json={"horizon_days": 10})
    assert r1.status_code == 200 and r2.status_code == 200
    aud = c.get(f"/v1/batches/{bid}/audit", headers=_c(c)).json()
    events = [row["event"] for row in aud["rows"]]
    # n0 dari POST tanpa key di atas; replay key menambah tepat 1 (yang pertama), kedua di-block.
    assert events.count("menu_plan_proposed") == n0 + 1

def test_02_follow_up():
    c = TestClient(create_app())
    bid = _batch(c)
    r = c.post(f"/v1/batches/{bid}/signals", headers=_c(c), json={"source": "sekolah", "text": "lauk", "urgency": "high"})
    sid = r.json()["signal_id"]
    r = c.post(f"/v1/batches/{bid}/signals/{sid}/follow-up", headers=_c(c), json={"oleh": "owner", "tindakan": "tinjau"})
    assert r.status_code == 200 and r.json()["status"] == "followed_up"
    r = c.post(f"/v1/batches/{bid}/signals/unknown/follow-up", headers=_c(c), json={"oleh": "owner"})
    assert r.status_code == 404

def test_15_verify_school_photos():
    c = TestClient(create_app())
    r = c.post("/v1/onboarding/schools", headers=_c(c), json={"school_id": "SCH-1", "slots": [True, True, False, False]})
    assert r.status_code == 200 and r.json()["verified"] is False
    assert r.json()["missing"] == ["kantin", "operator"]
    r = c.post("/v1/onboarding/schools", headers=_c(c), json={"school_id": "SCH-1", "slots": [True, True, True, True]})
    assert r.json()["verified"] is True

def test_40_live_frame_mjpeg():
    c = TestClient(create_app())
    r = c.get("/v1/qc/live/cctv1.jpg", headers=_c(c))
    assert r.status_code == 404 and r.json()["detail"] == "unknown_camera"
    r = c.get("/v1/qc/live/cctv1.mjpeg", headers=_c(c))
    assert r.status_code == 422 and r.json()["detail"] == "rung_required"

def _fake_jpeg() -> bytes:
    import io as _io
    from PIL import Image
    buf = _io.BytesIO()
    Image.new("RGB", (640, 480), color=(200, 50, 50)).save(buf, format="JPEG")
    return buf.getvalue()

def test_40_live_proxy_ok(monkeypatch):
    import httpx
    import app.api as _api
    app = create_app()
    monkeypatch.setattr(_api, "CAMERAS", {"cctv1": "http://cam1/snapshot"})
    app.state.live_transport = httpx.MockTransport(lambda r: httpx.Response(200, content=_fake_jpeg(), headers={"content-type": "image/jpeg"}))
    c = TestClient(app)
    r = c.get("/v1/qc/live/cctv1.jpg", headers=_c(c), params={"w": 320, "q": 70})
    assert r.status_code == 200, r.text
    assert r.headers.get("content-type", "").startswith("image/jpeg")
    assert r.headers.get("Cache-Control") == "no-store"
    assert int(r.headers.get("X-Frame-Bytes", "0")) > 0
    assert int(r.headers.get("X-Frame-Width", "0")) == 320

def test_40_live_proxy_not_jpeg(monkeypatch):
    import httpx
    import app.api as _api
    app = create_app()
    monkeypatch.setattr(_api, "CAMERAS", {"cctv1": "http://cam1/snapshot"})
    app.state.live_transport = httpx.MockTransport(lambda r: httpx.Response(200, content=b"<html>", headers={"content-type": "text/html"}))
    c = TestClient(app)
    r = c.get("/v1/qc/live/cctv1.jpg", headers=_c(c))
    assert r.status_code == 415 and r.json()["detail"] == "camera_not_jpeg"

def test_40_live_proxy_timeout(monkeypatch):
    import httpx
    import app.api as _api
    def _boom(request):
        raise httpx.ReadTimeout("slow", request=request)
    app = create_app()
    monkeypatch.setattr(_api, "CAMERAS", {"cctv1": "http://cam1/snapshot"})
    app.state.live_transport = httpx.MockTransport(_boom)
    c = TestClient(app)
    r = c.get("/v1/qc/live/cctv1.jpg", headers=_c(c))
    assert r.status_code == 504 and r.json()["detail"] == "camera_timeout"

def test_40_live_invalid_width():
    c = TestClient(create_app())
    r = c.get("/v1/qc/live/cctv1.jpg", headers=_c(c), params={"w": 999})
    assert r.status_code == 422 and r.json()["detail"] == "invalid_width"

def test_11_15_async_enqueued():
    c = TestClient(create_app())
    r = c.post("/v1/jobs", headers=_c(c), json={"kind": "vision_job", "payload": {}, "idempotency_key": "job-00000001"})
    assert r.status_code == 202 and r.json()["status"] in ("pending", "enqueued")
    jid = r.json()["job_id"]
    r = c.get(f"/v1/jobs/{jid}", headers=_c(c))
    assert r.status_code == 200
    assert r.json()["status"] in ("pending", "enqueued", "running", "succeeded")

def test_40_live_monitoring_no_vision():
    """FR-3/AC-6/AT-07: mode=monitoring tidak memanggil vision, tanpa verdict,
    idempoten, gate monitoring_only. Frame wajib JPEG valid (magic bytes)."""
    import io as _io

    from PIL import Image as _Image
    _buf = _io.BytesIO()
    _Image.new("RGB", (32, 32), (200, 30, 30)).save(_buf, format="JPEG")
    c = TestClient(create_app())
    files = {"file": ("frame.jpg", _buf.getvalue(), "image/jpeg")}
    r = c.post("/v1/qc/photos", headers=_c(c),
               files=files, data={"mode": "monitoring", "camera_id": "cctv1", "rung": "L2"})
    assert r.status_code == 200, r.text
    j = r.json()
    assert "verdict" not in j and j["gate"] == "monitoring_only"
    assert j["mode"] == "monitoring" and j["camera_id"] == "cctv1"

def test_40_live_monitoring_idempotent():
    import io as _io

    from PIL import Image as _Image
    _buf = _io.BytesIO()
    _Image.new("RGB", (32, 32), (30, 200, 30)).save(_buf, format="JPEG")
    c = TestClient(create_app())
    files = {"file": ("frame.jpg", _buf.getvalue(), "image/jpeg")}
    r = c.post("/v1/qc/photos", headers={**_c(c), "Idempotency-Key": "mon-00000001"},
               files=files, data={"mode": "monitoring", "camera_id": "cctv2"})
    assert r.status_code == 200
    fid = r.json()["id"]
    r2 = c.post("/v1/qc/photos", headers={**_c(c), "Idempotency-Key": "mon-00000001"},
                files=files, data={"mode": "monitoring", "camera_id": "cctv2"})
    assert r2.json()["id"] == fid

def test_40_live_invalid_mode():
    c = TestClient(create_app())
    r = c.post("/v1/qc/photos", headers=_c(c),
               files={"file": ("frame.jpg", b"x", "image/jpeg")}, data={"mode": "bogus"})
    assert r.status_code == 422 and r.json()["detail"] == "invalid_mode"

def test_40_live_purge_and_frames_list():
    import io as _io

    from PIL import Image as _Image
    _buf = _io.BytesIO()
    _Image.new("RGB", (32, 32), (30, 30, 200)).save(_buf, format="JPEG")
    c = TestClient(create_app())
    files = {"file": ("frame.jpg", _buf.getvalue(), "image/jpeg")}
    r = c.post("/v1/qc/photos", headers=_c(c), files=files,
               data={"mode": "monitoring", "camera_id": "cctv3"})
    assert r.status_code == 200, r.text
    r = c.get("/v1/qc/live/frames", headers=_c(c), params={"camera_id": "cctv3"})
    assert r.status_code == 200 and len(r.json()["items"]) >= 1
    # AC-11/AT-07: purge hanya admin.
    r = c.post("/v1/qc/live/purge", headers={**_c(c), "X-Role": "admin"})
    assert r.status_code == 200 and r.json()["purged"] >= 0
    r = c.post("/v1/qc/live/purge", headers={**_c(c), "X-Role": "dapur"})
    assert r.status_code == 403
