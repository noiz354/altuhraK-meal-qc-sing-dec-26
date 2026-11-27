"""Test tangga rung live (F11 FR-2).

Vektor uji dari F11-CLIENT-ADAPTATION.md — harus lulus persis.
"""
from app.ml.m9_live_ladder import choose_rung, pick


def test_pick_start_langsung_ke_posisi_jaringan():
    assert choose_rung(800) == "L4"
    assert choose_rung(799) == "L3"
    assert choose_rung(31) == "L0b"
    assert choose_rung(0) == "L0b"


def test_pick_boundary():
    assert pick(800) == "L4"
    assert pick(256) == "L3"
    assert pick(128) == "L2"
    assert pick(64) == "L1"
    assert pick(32) == "L0a"
    assert pick(0) == "L0b"


def test_turun_satu_setelah_dua_gagal():
    assert choose_rung(800, current="L4", fails=2) == "L3"
    assert choose_rung(0, current="L1", fails=3) == "L0a"
    assert choose_rung(0, current="L0b", fails=5) == "L0b"  # lantai


def test_naik_satu_setelah_tiga_sukses():
    assert choose_rung(800, current="L2", oks=3) == "L3"
    assert choose_rung(800, current="L4", oks=3) == "L4"  # tidak lompat


def test_tidak_naik_tanpa_tiga_sukses():
    assert choose_rung(800, current="L1", oks=2) == "L1"
    assert choose_rung(800, current="L2", oks=0) == "L2"


def test_tidak_pernah_lompat_dua_rung():
    # cur L1, uplink ingin L4 (lompat 3) -> hanya naik 1 ke L2
    assert choose_rung(1000, current="L1", oks=3) == "L2"
    # cur L4, 2 gagal -> hanya turun 1 ke L3
    assert choose_rung(0, current="L4", fails=2) == "L3"
