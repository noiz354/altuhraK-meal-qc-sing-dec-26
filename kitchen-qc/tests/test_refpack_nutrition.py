"""AT-11 Slice 3: estimasi gizi foto di balik flag (AC-18..23)."""
import psycopg
import subprocess
import sys
from pathlib import Path
from fastapi.testclient import TestClient

from app import config, store
from app.api import create_app

H = {"X-Api-Key": config.QC_API_KEY}
ROOT = Path(__file__).resolve().parents[2]


def _png_ok() -> bytes:
    from io import BytesIO
    from PIL import Image
    raw = bytes((x * 37 + y * 91) % 256 for y in range(64) for x in range(64))
    buf = BytesIO()
    Image.frombytes("L", (64, 64), raw).save(buf, format="PNG")
    return buf.getvalue()


def _png_blur() -> bytes:
    from io import BytesIO
    from PIL import Image
    buf = BytesIO()
    Image.new("L", (32, 32), 128).save(buf, format="PNG")
    return buf.getvalue()


class StubNutrition:
    def __init__(self, out=None, error=None):
        self.out = out if out is not None else {
            "kalori_kcal": 500, "protein_g": 25, "lemak_g": 15, "karbo_g": 60,
            "confidence": 0.85, "temuan": "nasi ayam"}
        self.error = error
        self.calls = 0

    def estimate(self, image_bytes):
        self.calls += 1
        if self.error:
            raise self.error
        return self.out


def _post(c, data=None, name="a.png", ctype="image/png"):
    return c.post("/v1/nutrition/estimate-photo", headers=H,
                  files={"file": (name, data if data is not None else _png_ok(), ctype)})


def test_refpack_nutrition_flag_off_404():
    stub = StubNutrition()
    c = TestClient(create_app(nutrition_vision=stub, nutrition_enabled=False))
    r = _post(c)
    assert r.status_code == 404 and r.json()["detail"] == "feature_disabled", r.text


def test_refpack_nutrition_flag_off_model_not_called():
    stub = StubNutrition()
    c = TestClient(create_app(nutrition_vision=stub, nutrition_enabled=False))
    _post(c)
    assert stub.calls == 0


def test_refpack_nutrition_photo_estimate():
    stub = StubNutrition()
    c = TestClient(create_app(nutrition_vision=stub, nutrition_enabled=True))
    r = _post(c)
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["estimasi"] == {"kalori_kcal": 500, "protein_g": 25, "lemak_g": 15, "karbo_g": 60}
    assert b["basis"] == "estimasi_visual"
    assert "bukan nilai TKPI/AKG" in b["catatan"]


def test_refpack_nutrition_basis_estimasi_visual():
    c = TestClient(create_app(nutrition_vision=StubNutrition(), nutrition_enabled=True))
    b = _post(c).json()
    assert b["basis"] == "estimasi_visual" and "catatan" in b


def test_refpack_nutrition_fields_null_not_zero():
    out = {"kalori_kcal": None, "protein_g": 0, "lemak_g": 10, "karbo_g": 30,
           "confidence": 0.8, "temuan": "sayur"}
    c = TestClient(create_app(nutrition_vision=StubNutrition(out), nutrition_enabled=True))
    est = _post(c).json()["estimasi"]
    assert est["kalori_kcal"] is None and est["protein_g"] == 0


def test_refpack_nutrition_server_fills_model_fields():
    c = TestClient(create_app(nutrition_vision=StubNutrition(), nutrition_enabled=True))
    b = _post(c).json()
    assert isinstance(b["model"], str) and b["model"]
    assert isinstance(b["prompt_version"], str) and b["prompt_version"]
    kb = b["kartu_bukti"]
    assert kb["bukti"] and kb["bukti"][0]["ref"] and kb["bukti"][0]["waktu"]
    assert kb["verifikasi"] == "belum_diverifikasi"


def test_refpack_nutrition_not_written_to_menu_tables():
    c = TestClient(create_app(nutrition_vision=StubNutrition(), nutrition_enabled=True))
    with c.app.state.conn.cursor() as cur:
        cur.execute("SELECT count(*) FROM nutrition_photo_estimates")
        before = cur.fetchone()[0]
        cur.execute("SELECT count(*) FROM bahan_lokal")
        bahan_before = cur.fetchone()[0]
    _post(c)
    with c.app.state.conn.cursor() as cur:
        cur.execute("SELECT count(*) FROM nutrition_photo_estimates")
        assert cur.fetchone()[0] == before + 1
        cur.execute("SELECT count(*) FROM bahan_lokal")
        assert cur.fetchone()[0] == bahan_before  # tidak menulis ke tabel menu


def test_refpack_nutrition_response_not_labelled_akg():
    c = TestClient(create_app(nutrition_vision=StubNutrition(), nutrition_enabled=True))
    b = _post(c).json()
    keys = set(b.keys())
    for forbidden in ("akg", "tkpi", "status", "akg_status", "capaian"):
        assert forbidden not in keys
    assert "akg" not in str(b).lower() or "bukan" in str(b).lower()


def test_refpack_nutrition_blur_skips_model():
    stub = StubNutrition()
    c = TestClient(create_app(nutrition_vision=stub, nutrition_enabled=True))
    r = _post(c, data=_png_blur())
    assert stub.calls == 0
    assert r.status_code == 200 and r.json()["estimasi"] is None
    assert r.json()["alasan"] == "foto_buram"


def test_refpack_nutrition_not_food_estimasi_null():
    c = TestClient(create_app(nutrition_vision=StubNutrition({"ada_makanan": False}),
                              nutrition_enabled=True))
    r = _post(c)
    assert r.status_code == 200 and r.json()["estimasi"] is None
    assert r.json()["alasan"] == "bukan_makanan"


def test_refpack_nutrition_model_not_registered_502():
    c = TestClient(create_app(nutrition_enabled=True))
    r = _post(c)
    assert r.status_code == 502 and r.json()["detail"] == "vision_model_not_registered", r.text


def test_refpack_nutrition_gateway_down_502():
    c = TestClient(create_app(nutrition_vision=StubNutrition(error=RuntimeError("gateway mati")),
                              nutrition_enabled=True))
    r = _post(c)
    assert r.status_code == 502 and r.json()["detail"] == "vision_gateway_unavailable", r.text


def test_refpack_nutrition_timeout_504():
    c = TestClient(create_app(nutrition_vision=StubNutrition(error=TimeoutError("t")),
                              nutrition_enabled=True))
    r = _post(c)
    assert r.status_code == 504 and r.json()["detail"] == "vision_timeout", r.text


def test_refpack_nutrition_output_invalid_502():
    c = TestClient(create_app(nutrition_vision=StubNutrition({"kalori_kcal": "banyak"}),
                              nutrition_enabled=True))
    r = _post(c)
    assert r.status_code == 502 and r.json()["detail"] == "vision_output_invalid", r.text


def test_refpack_nutrition_negative_value_invalid_502():
    c = TestClient(create_app(nutrition_vision=StubNutrition({"kalori_kcal": -5, "protein_g": 1}),
                              nutrition_enabled=True))
    r = _post(c)
    assert r.status_code == 502 and r.json()["detail"] == "vision_output_invalid", r.text


def test_refpack_nutrition_no_silent_fallback():
    # Model error -> tidak ada estimasi dari model lain, tidak ada 200.
    c = TestClient(create_app(nutrition_vision=StubNutrition(error=RuntimeError("mati")),
                              nutrition_enabled=True))
    r = _post(c)
    assert r.status_code != 200 and "estimasi" not in r.json()


def test_refpack_nutrition_input_413_415_422(monkeypatch):
    c = TestClient(create_app(nutrition_vision=StubNutrition(), nutrition_enabled=True))
    malformed = c.post("/v1/nutrition/estimate-photo", headers=H,
                       files={"file": ("a.png", b"bukan gambar", "image/png")})
    assert malformed.status_code in (415, 422), malformed.text  # precheck: format vs korup
    wrong = _post(c, data=b"x", name="a.bin", ctype="application/octet-stream")
    assert wrong.status_code == 415, wrong.text
    monkeypatch.setattr(config, "MAX_UPLOAD_MB", 0)
    big = _post(c)
    assert big.status_code == 413, big.text


def test_refpack_nutrition_db_down_503(monkeypatch):
    class _DeadConn:
        def cursor(self):
            raise psycopg.OperationalError("connection refused")

        def close(self):
            pass

    monkeypatch.setattr(store, "connect", lambda *a, **k: _DeadConn())
    stub = StubNutrition()
    c = TestClient(create_app(nutrition_vision=stub, nutrition_enabled=True),
                   raise_server_exceptions=False)
    r = c.post("/v1/nutrition/estimate-photo", headers=H,
               files={"file": ("a.png", _png_ok(), "image/png")})
    assert r.status_code == 503 and r.json()["detail"] == "db_unavailable", r.text
    assert stub.calls == 0


def test_refpack_nutrition_contract_no_person_fields():
    c = TestClient(create_app(nutrition_vision=StubNutrition(), nutrition_enabled=True))
    b = _post(c).json()
    flat = " ".join([*b.keys(), *b.get("estimasi", {}).keys(), *b.get("kartu_bukti", {}).keys()]).lower()
    for forbidden in ("orang", "wajah", "kru", "person", "face", "crew"):
        assert forbidden not in flat
