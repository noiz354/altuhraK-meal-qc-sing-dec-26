"""Pendaftaran siswa per sekolah + enroll wajah (2026-12-02).

Pola face-attendance-system (register + enroll), diadaptasi ke stack repo:
psycopg + tabel siswa (migrasi 0005), P4 tanpa nama asli, foto tidak disimpan.
"""
import uuid

from fastapi.testclient import TestClient

from app import config
from app.api import create_app


def _client():
    return TestClient(create_app(database_url=config.DATABASE_URL))


def _h():
    return {"X-API-Key": config.QC_API_KEY}


def _sppg(c):
    r = c.post("/v1/sppg", headers=_h(),
               json={"nama": "SPPG-T", "alamat": "Jl T", "kapasitas_per_hari": 1000})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _school(c, sppg):
    r = c.post("/v1/schools", headers=_h(),
               json={"nama": "SDN-T", "sppg_id": sppg, "kuota_porsi_per_hari": 200})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _ref():
    return "Q" + uuid.uuid4().hex[:4].upper()


def test_register_list_get_siswa():
    c, sppg, sid = _client(), None, None
    sppg = _sppg(c)
    sid = _school(c, sppg)
    ref = _ref()
    r = c.post("/v1/siswa", headers=_h(), json={"siswa_ref": ref, "school_id": sid,
                                                "kelas": "3A", "alergi": "kacang"})
    assert r.status_code == 201, r.text
    assert r.json()["school_id"] == sid
    # duplikat ref di sekolah lain -> 409
    sid2 = _school(c, sppg)
    r2 = c.post("/v1/siswa", headers=_h(), json={"siswa_ref": ref, "school_id": sid2})
    assert r2.status_code == 409, r2.text
    # ref buruk -> 422
    r3 = c.post("/v1/siswa", headers=_h(), json={"siswa_ref": "ab", "school_id": sid})
    assert r3.status_code == 422
    # sekolah tidak ada -> 404
    r4 = c.post("/v1/siswa", headers=_h(), json={"siswa_ref": _ref(), "school_id": "SCH-TIDAK-ADA"})
    assert r4.status_code == 404
    # list + get
    r5 = c.get("/v1/siswa", headers=_h(), params={"school_id": sid})
    assert r5.status_code == 200
    assert r5.json()["total"] == 1
    assert r5.json()["items"][0]["siswa_ref"] == ref
    r6 = c.get(f"/v1/siswa/{ref}", headers=_h())
    assert r6.status_code == 200
    assert r6.json()["kelas"] == "3A"
    # tanpa api key -> 401
    assert c.get("/v1/siswa", params={"school_id": sid}).status_code == 401


def test_enroll_face_butuh_consent():
    c = _client()
    sid = _school(c, _sppg(c))
    ref = _ref()
    c.post("/v1/siswa", headers=_h(), json={"siswa_ref": ref, "school_id": sid})
    # tanpa consent -> 422 (ADR-0008 fail-closed)
    r = c.post(f"/v1/siswa/{ref}/enroll-face", headers=_h(),
               json={"face_enrolled": True, "consent_ortu": False})
    assert r.status_code == 422, r.text
    # dengan consent -> 201, foto tidak disimpan (hanya status + evidence)
    r2 = c.post(f"/v1/siswa/{ref}/enroll-face", headers=_h(),
                json={"face_enrolled": True, "enroll_status": "terdaftar",
                      "consent_ortu": True, "evidence": "face:sha256"})
    assert r2.status_code == 201, r2.text
    assert r2.json()["face_enrolled"] is True
    assert r2.json()["evidence"] == "face:sha256"
    assert "face_template" not in r2.json()
    # siswa tidak ada -> 404
    r3 = c.post("/v1/siswa/XXXX/enroll-face", headers=_h(), json={"consent_ortu": True})
    assert r3.status_code == 404
