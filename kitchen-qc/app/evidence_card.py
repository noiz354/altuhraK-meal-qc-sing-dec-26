"""Kartu bukti bersama (AT-11 Slice 2/3, AC-10..12). Murni, tanpa DB/jaringan.

Kartu = {confidence, bukti[], needs_review, alasan_review, verifikasi}.
verifikasi selalu "belum_diverifikasi" — kode tidak pernah terverifikasi.
Field disebut bukti, bukan evidence (AT-08 tidak diubah).
"""
from __future__ import annotations

from datetime import datetime

from app import config

_JENIS = ("foto", "data", "jawaban")
_ALASAN = ("tanpa_bukti", "confidence_rendah", "confidence_tidak_ada",
           "sumber_data_tidak_pasti")


def _is_valid_bukti(item) -> bool:
    if not isinstance(item, dict):
        return False
    if item.get("jenis") not in _JENIS:
        return False
    if not item.get("ref"):
        return False
    waktu = item.get("waktu")
    if not isinstance(waktu, str) or not waktu:
        return False
    try:
        dt = datetime.fromisoformat(waktu.replace("Z", "+00:00"))
    except ValueError:
        return False
    return dt.tzinfo is not None  # wajib ber-offset (ISO + offset)


def build_card(confidence=None, bukti=None, sumber_data=None) -> dict:
    """Susun kartu dari confidence + daftar bukti mentah.

    confidence di luar 0..1 atau bukan angka -> null (bukan 0).
    0 adalah angka valid (confidence_rendah), null = confidence_tidak_ada.
    Item bukti tak valid tidak dihitung; bila kosong -> tanpa_bukti
    (tanpa auto-approve walau confidence 1,0).
    sumber_data != "nyata" -> sumber_data_tidak_pasti (prioritas setelah
    tanpa_bukti/confidence).
    """
    raw = list(bukti) if bukti is not None else []
    valid = [b for b in raw if _is_valid_bukti(b)]
    if isinstance(confidence, bool) or not isinstance(confidence, (int, float)):
        conf = None
    else:
        conf = float(confidence)
        if conf < 0 or conf > 1:
            conf = None
    needs_review = False
    alasan = None
    if not valid:
        needs_review, alasan = True, "tanpa_bukti"
    elif conf is None:
        needs_review, alasan = True, "confidence_tidak_ada"
    elif conf < config.CARD_REVIEW_CONFIDENCE:
        needs_review, alasan = True, "confidence_rendah"
    elif sumber_data is not None and sumber_data != "nyata":
        needs_review, alasan = True, "sumber_data_tidak_pasti"
    return {"confidence": conf, "bukti": valid, "needs_review": needs_review,
            "alasan_review": alasan, "verifikasi": "belum_diverifikasi"}
