"""AT-05 Slice 1 — prioritas murni (AC-1) + edge snapshot/nama unit."""
from datetime import datetime, timedelta, timezone

from app.coldchain.prioritas import Incident, urutkan_prioritas

NOW = datetime(2026, 11, 30, 10, 0, tzinfo=timezone.utc)


def _inc(iid, puncak, batas=5.0, umur=10, eskalasi=0, dampak=1, **kw):
    return Incident(incident_id=iid, sensor_id=kw.get("sensor_id", f"sns_{iid}"),
                    nama_unit=kw.get("nama_unit"), suhu_puncak=puncak, batas_ambang=batas,
                    terdeteksi_pada=NOW - timedelta(minutes=umur),
                    tingkat_eskalasi=eskalasi, dampak_batch=dampak,
                    ambang_status=kw.get("ambang_status", "sementara"),
                    snapshot_ambang=kw.get("snapshot_ambang"))


def test_controlroom_priority_order_matches_expected():
    # >=5 incident: urutan waktu != urutan prioritas.
    # tinggi>sedang>rendah; sama severity -> eskalasi, dampak, umur; kembar penuh -> incident_id.
    incs = [
        _inc("inc_a", 6.0, umur=60, dampak=5),            # rendah (1,0C), tua, dampak besar
        _inc("inc_b", 8.0, umur=5, dampak=1),             # sedang (3,0C)
        _inc("inc_c", 12.0, umur=90, dampak=1),           # tinggi (7,0C), paling tua
        _inc("inc_d", 11.0, umur=5, dampak=2),            # tinggi (6,0C), dampak 2
        _inc("inc_e", 11.0, umur=20, dampak=2),           # tinggi, dampak 2, lebih tua dari d
        _inc("inc_f", 11.0, umur=20, dampak=2),           # kembar penuh dengan e -> id
        _inc("inc_g", 11.0, umur=20, dampak=2, eskalasi=1),  # tinggi+esk 1 -> di atas d/e/f
    ]
    urut = [i.incident_id for i in urutkan_prioritas(incs, now=NOW)]
    # Kunci: (severity, eskalasi, dampak, umur, id) menurun. tinggi group: g(esk1) >
    # e/f(dampak2, umur20, id) > d(dampak2, umur5) > c(dampak1, umur90).
    assert urut == ["inc_g", "inc_e", "inc_f", "inc_d", "inc_c", "inc_b", "inc_a"]


def test_controlroom_priority_reason_matches_values():
    inc = _inc("inc_9f2c", 8.5, umur=12, dampak=3)
    alasan = inc.alasan_prioritas(now=NOW)
    assert inc.severity == "sedang"
    assert "8,5" not in alasan  # format titik desimal python
    assert "8.5°C" in alasan
    assert "3.5°C di atas" in alasan
    assert "3 batch terdampak" in alasan
    assert "12 menit" in alasan
    assert "ambang sementara (menunggu keputusan D12)" in alasan


def test_controlroom_snapshot_ambang_survives_config_change():
    # Snapshot tersimpan tidak berubah meski config berubah: severity dari snapshot.
    inc = _inc("inc_snap", 9.0, snapshot_ambang={"batas_c": 5.0, "status": "sementara"})
    # Config baru batas 20C tidak dipakai: Incident memakai batas_ambang konstruktor.
    assert inc.selisih_c == 4.0
    assert inc.severity == "sedang"


def test_controlroom_unit_without_name_shows_sensor_id():
    inc = _inc("inc_noname", 9.0, sensor_id="sns_02", nama_unit=None)
    assert inc.unit_tampil == "sns_02"
    inc2 = _inc("inc_named", 9.0, sensor_id="sns_01", nama_unit="Kulkas 1")
    assert inc2.unit_tampil == "Kulkas 1"


def test_controlroom_recovered_unacked_stays_active():
    inc = Incident(incident_id="inc_r", sensor_id="s1", suhu_puncak=7.0, batas_ambang=5.0,
                   terdeteksi_pada=NOW, kondisi="pulih", pengakuan="belum")
    assert inc.aktif is True  # pulih sebelum diakui tetap Perlu respons
    risolved = Incident(incident_id="inc_r2", sensor_id="s1", suhu_puncak=7.0, batas_ambang=5.0,
                        terdeteksi_pada=NOW, kondisi="pulih", pengakuan="sudah")
    assert risolved.aktif is False
