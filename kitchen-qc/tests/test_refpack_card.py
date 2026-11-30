"""AT-11 Slice 2: kontrak kartu bukti (AC-10..12). Unit murni + API."""
from fastapi.testclient import TestClient

from app import config
from app.api import create_app
from app import evidence_card

NOW = "2026-11-30T12:00:00+07:00"
BUKTI = [{"jenis": "data", "ref": "prediksi:m1", "waktu": NOW, "temuan": "ok"}]


def test_refpack_card_contract_fields():
    c = evidence_card.build_card(confidence=0.8, bukti=BUKTI, sumber_data="nyata")
    assert set(c) == {"confidence", "bukti", "needs_review", "alasan_review", "verifikasi"}
    assert c["verifikasi"] == "belum_diverifikasi"
    assert c["confidence"] == 0.8 and c["bukti"] == BUKTI
    assert c["needs_review"] is False and c["alasan_review"] is None


def test_refpack_card_confidence_out_of_range_null():
    for v in (1.5, -0.1, "tinggi", True, [], None):
        assert evidence_card.build_card(confidence=v, bukti=BUKTI)["confidence"] is None


def test_refpack_card_verifikasi_never_terverifikasi():
    for args in (dict(confidence=1.0, bukti=BUKTI), dict(confidence=0.0, bukti=[])):
        assert evidence_card.build_card(**args)["verifikasi"] == "belum_diverifikasi"


def test_refpack_card_invalid_bukti_item_not_counted():
    bad = [{"jenis": "data", "ref": "", "waktu": NOW, "temuan": "x"},
           {"jenis": "data", "ref": "r", "waktu": "2026-11-30T12:00:00", "temuan": "tanpa offset"},
           {"jenis": "semua", "ref": "r", "waktu": NOW, "temuan": "jenis salah"},
           "bukan-dict"]
    c = evidence_card.build_card(confidence=0.9, bukti=bad, sumber_data="nyata")
    assert c["bukti"] == [] and c["alasan_review"] == "tanpa_bukti"


def test_refpack_card_high_confidence_no_bukti_needs_review():
    for bukti in ([], None, [{"jenis": "foto", "ref": "", "waktu": NOW, "temuan": "x"}]):
        c = evidence_card.build_card(confidence=1.0, bukti=bukti, sumber_data="nyata")
        assert c["needs_review"] is True and c["alasan_review"] == "tanpa_bukti"


def test_refpack_card_confidence_one_with_bukti_ok():
    c = evidence_card.build_card(confidence=1.0, bukti=BUKTI, sumber_data="nyata")
    assert c["needs_review"] is False


def test_refpack_card_confidence_boundary_review():
    t = config.CARD_REVIEW_CONFIDENCE
    at = evidence_card.build_card(confidence=t, bukti=BUKTI, sumber_data="nyata")
    below = evidence_card.build_card(confidence=round(t - 0.01, 4), bukti=BUKTI, sumber_data="nyata")
    assert at["needs_review"] is False
    assert below["needs_review"] is True and below["alasan_review"] == "confidence_rendah"


def test_refpack_card_confidence_null_vs_zero():
    nul = evidence_card.build_card(confidence=None, bukti=BUKTI, sumber_data="nyata")
    zero = evidence_card.build_card(confidence=0, bukti=BUKTI, sumber_data="nyata")
    assert nul["confidence"] is None and nul["alasan_review"] == "confidence_tidak_ada"
    assert zero["confidence"] == 0 and zero["alasan_review"] == "confidence_rendah"
    assert nul["alasan_review"] != zero["alasan_review"]
