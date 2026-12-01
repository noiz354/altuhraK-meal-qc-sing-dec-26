"""AT-05 Slice 2 — eskalasi murni (jam disuntik) AC-2/AC-3."""
from datetime import datetime, timedelta, timezone

from app.coldchain.eskalasi import EskalasiConfig, hitung_kenaikan, eskalasi_berikutnya_label

NOW = datetime(2026, 11, 30, 10, 0, tzinfo=timezone.utc)
CFG = EskalasiConfig(status="sementara")


def test_controlroom_escalation_after_timeout():
    sejak = NOW - timedelta(minutes=16)
    h = hitung_kenaikan(tingkat=0, pengakuan="belum", severity="tinggi", sejak=sejak, now=NOW, cfg=CFG)
    assert h.naik is True and h.tingkat_baru == 1 and h.penerima_baru == "Kepala dapur"
    # Sebelum tenggat: tidak naik.
    h2 = hitung_kenaikan(tingkat=0, pengakuan="belum", severity="tinggi",
                         sejak=NOW - timedelta(minutes=5), now=NOW, cfg=CFG)
    assert h2.naik is False and h2.tingkat_baru == 0


def test_controlroom_escalation_stops_at_max_level():
    sejak = NOW - timedelta(minutes=60)
    h = hitung_kenaikan(tingkat=2, pengakuan="belum", severity="tinggi", sejak=sejak, now=NOW, cfg=CFG)
    assert h.naik is False and h.tingkat_baru == 2
    assert "maksimum" in h.alasan


def test_controlroom_ack_stops_escalation():
    sejak = NOW - timedelta(minutes=60)
    h = hitung_kenaikan(tingkat=0, pengakuan="sudah", severity="tinggi", sejak=sejak, now=NOW, cfg=CFG)
    assert h.naik is False and "diakui" in h.alasan


def test_controlroom_undecided_labels():
    kosong = EskalasiConfig(status="belum_diputuskan")
    h = hitung_kenaikan(tingkat=0, pengakuan="belum", severity="tinggi",
                        sejak=NOW - timedelta(minutes=60), now=NOW, cfg=kosong)
    assert h.naik is False and "belum aktif" in h.alasan
    assert kosong.label == "eskalasi otomatis belum aktif"
    assert CFG.label == "eskalasi sementara (menunggu keputusan D12)"


def test_controlroom_recipient_and_next_escalation_shown():
    sejak = NOW - timedelta(minutes=5)
    label = eskalasi_berikutnya_label(tingkat=0, severity="tinggi", sejak=sejak, cfg=CFG, now=NOW)
    assert "Kepala dapur" in label and "pukul" in label
    label_max = eskalasi_berikutnya_label(tingkat=2, severity="tinggi", sejak=sejak, cfg=CFG, now=NOW)
    assert label_max == "tingkat maksimum"
    belum = eskalasi_berikutnya_label(tingkat=0, severity="tinggi", sejak=sejak,
                                      cfg=EskalasiConfig(status="belum_diputuskan"), now=NOW)
    assert belum == "eskalasi otomatis belum aktif"
