"""Akses DB AT-05 — tabel aditif coldchain_incidents/coldchain_units.

Satu transaksi untuk: perubahan status + audit append-only + outbox eskalasi.
Update kondisional (WHERE pengakuan='belum' AND tingkat_eskalasi=...) agar
job ganda/paralel hanya satu kenaikan (AC-2), ack bersamaan satu 200 (AC-10).
"""
from __future__ import annotations

import json
import uuid
from datetime import datetime, timedelta, timezone

from app import store
from app.coldchain.eskalasi import EskalasiConfig, hitung_kenaikan

_COLS = ("incident_id, sensor_id, nama_unit, batch_id, suhu_puncak, batas_ambang,"
         " durasi_menit, snapshot_ambang, ambang_status, kondisi, pengakuan,"
         " terdeteksi_pada, diakui_oleh, diakui_pada, tingkat_eskalasi,"
         " eskalasi_berikutnya_pada, pemantauan_terakhir, updated_at")


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def create_incident(conn, *, incident_id: str | None = None, sensor_id: str,
                    nama_unit: str | None = None, batch_id: str | None = None,
                    suhu_puncak: float, batas_ambang: float | None,
                    durasi_menit: float = 0.0, snapshot_ambang: dict | None = None,
                    ambang_status: str = "sementara", now: datetime | None = None,
                    cfg: EskalasiConfig | None = None) -> str:
    cfg = cfg or EskalasiConfig()
    iid = incident_id or uuid.uuid4().hex
    at = now or _utcnow()
    deadline = cfg.tenggat("tinggi", at) if cfg.aktif else None
    with conn.cursor() as cur:
        cur.execute(
            f"INSERT INTO coldchain_incidents ({_COLS}) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,"
            "'berlangsung','belum',%s,%s,%s,0,%s,%s,%s)",
            (iid, sensor_id, nama_unit, batch_id, suhu_puncak, batas_ambang, durasi_menit,
             json.dumps(snapshot_ambang or {}), ambang_status, at, None, None, deadline, at, at))
    store.append_audit(conn, iid, f"coldchain_incident_created:{sensor_id}")
    conn.commit()
    return iid


def list_incidents(conn, *, kelompok: str = "aktif", now: datetime | None = None) -> list[dict]:
    with conn.cursor() as cur:
        cur.execute(f"SELECT {_COLS} FROM coldchain_incidents ORDER BY terdeteksi_pada ASC")
        cols = [c[0] for c in cur.description]
        rows = [dict(zip(cols, r)) for r in cur.fetchall()]
    # Aktif: pengakuan belum ATAU kondisi berlangsung. Riwayat: pulih + sudah.
    aktif = [r for r in rows if r["pengakuan"] == "belum" or r["kondisi"] == "berlangsung"]
    riwayat = [r for r in rows if r not in aktif]
    return aktif if kelompok == "aktif" else riwayat


def get_incident(conn, incident_id: str) -> dict | None:
    with conn.cursor() as cur:
        cur.execute(f"SELECT {_COLS} FROM coldchain_incidents WHERE incident_id=%s", (incident_id,))
        cols = [c[0] for c in cur.description]
        r = cur.fetchone()
    if not r:
        return None
    return dict(zip(cols, r))


def ack_incident(conn, incident_id: str, actor: str, *, now: datetime | None = None) -> dict:
    at = now or _utcnow()
    # Update kondisional: hanya baris belum diakui yang berubah.
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE coldchain_incidents SET pengakuan='sudah', diakui_oleh=%s, diakui_pada=%s,"
            " eskalasi_berikutnya_pada=NULL, updated_at=%s"
            " WHERE incident_id=%s AND pengakuan='belum'",
            (actor, at, at, incident_id))
        if cur.rowcount == 1:
            store.append_audit(conn, incident_id, f"coldchain_ack:{actor}:belum->sudah:{at.isoformat()}")
            conn.commit()
            return {"result": "acked", "diakui_oleh": actor, "diakui_pada": at.isoformat()}
    # Tanpa update: bedakan tidak ada vs sudah diakui (idempotent pengguna sama).
    row = get_incident(conn, incident_id)
    if row is None:
        conn.rollback()
        return {"result": "not_found"}
    if row["pengakuan"] == "sudah":
        if (row["diakui_oleh"] or "") == actor:
            conn.rollback()
            return {"result": "acked", "diakui_oleh": row["diakui_oleh"],
                    "diakui_pada": row["diakui_pada"].isoformat() if row["diakui_pada"] else None}
        store.append_audit(conn, incident_id, f"coldchain_ack_ditolak_sudah_diakui:{actor}")
        conn.commit()
        return {"result": "conflict", "diakui_oleh": row["diakui_oleh"],
                "diakui_pada": row["diakui_pada"].isoformat() if row["diakui_pada"] else None}
    conn.rollback()
    return {"result": "not_found"}


def run_escalation_job(conn, *, cfg: EskalasiConfig, now: datetime | None = None) -> dict:
    """Satu eksekusi: paling banyak 1 tingkat per incident yang lewat tenggat."""
    at = now or _utcnow()
    # Tenggat dari kenaikan terakhir bila ada (eskalasi_berikutnya_pada sudah
    # dihitung ulang saat kenaikan); deadline stored tidak dipakai di sini.
    with conn.cursor() as cur:
        cur.execute(f"SELECT {_COLS} FROM coldchain_incidents WHERE pengakuan='belum'")
        cols = [c[0] for c in cur.description]
        rows = [dict(zip(cols, r)) for r in cur.fetchall()]
    naik = 0
    for r in rows:
        # Tenggat disimpan di DB (eskalasi_berikutnya_pada, dihitung saat
        # create/kenaikan). Bila NULL (config belum aktif), sejak = deteksi.
        sudah_lewat = (r["eskalasi_berikutnya_pada"] is not None
                       and at >= r["eskalasi_berikutnya_pada"])
        sejak = r["terdeteksi_pada"]
        h = hitung_kenaikan(tingkat=r["tingkat_eskalasi"], pengakuan=r["pengakuan"],
                            severity="tinggi", sejak=sejak, now=at, cfg=cfg)
        if not sudah_lewat:
            h = hitung_kenaikan(tingkat=r["tingkat_eskalasi"], pengakuan=r["pengakuan"],
                                severity="tinggi", sejak=at, now=at, cfg=cfg)
        if not h.naik:
            continue
        deadline = cfg.tenggat("tinggi", at)
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE coldchain_incidents SET tingkat_eskalasi=%s, eskalasi_berikutnya_pada=%s,"
                " updated_at=%s WHERE incident_id=%s AND pengakuan='belum' AND tingkat_eskalasi=%s",
                (h.tingkat_baru, deadline, at, r["incident_id"], r["tingkat_eskalasi"]))
            if cur.rowcount == 0:  # di-ack / sudah naik oleh eksekusi paralel
                continue
        store.append_audit(conn, r["incident_id"],
                           f"coldchain_eskalasi:sistem:{r['tingkat_eskalasi']}->{h.tingkat_baru}:{at.isoformat()}")
        store.create_outbox(conn, kind="eskalasi", payload={
            "incident_id": r["incident_id"], "tingkat": h.tingkat_baru,
            "penerima": h.penerima_baru, "pada": at.isoformat()})
        conn.commit()
        naik += 1
    # Di tingkat maksimum: catat satu kali saja (tanpa outbox berulang).
    return {"naik": naik}


def panel(conn, *, cfg: EskalasiConfig, ambang_status: str, now: datetime | None = None,
          senyap_menit: int = 10) -> dict:
    at = now or _utcnow()
    from app.coldchain.prioritas import Incident, urutkan_prioritas
    from app.coldchain.eskalasi import eskalasi_berikutnya_label
    rows = list_incidents(conn, kelompok="aktif")
    incs = []
    for r in rows:
        det = r["terdeteksi_pada"]
        incs.append(Incident(incident_id=r["incident_id"], sensor_id=r["sensor_id"],
                             nama_unit=r["nama_unit"], suhu_puncak=r["suhu_puncak"],
                             batas_ambang=r["batas_ambang"], durasi_menit=r["durasi_menit"],
                             terdeteksi_pada=det, kondisi=r["kondisi"], pengakuan=r["pengakuan"],
                             tingkat_eskalasi=r["tingkat_eskalasi"], dampak_batch=1,
                             ambang_status=r["ambang_status"],
                             snapshot_ambang=r["snapshot_ambang"]))
    urut = urutkan_prioritas(incs, now=at)
    perlu = []
    for inc, r in zip(urut, [r for r in rows if r in
                             [{**rr} for rr in rows]]):
        pass
    perlu = []
    by_id = {r["incident_id"]: r for r in rows}
    for inc in urut:
        r = by_id[inc.incident_id]
        sejak = r["terdeteksi_pada"]
        perlu.append({
            "incident_id": inc.incident_id,
            "unit": {"sensor_id": inc.sensor_id, "nama": inc.nama_unit},
            "kondisi": inc.kondisi, "pengakuan": inc.pengakuan,
            "severity": inc.severity, "dampak": {"batch": inc.dampak_batch},
            "umur_menit": int(inc.umur_menit),
            "tingkat_eskalasi": inc.tingkat_eskalasi,
            "penerima_saat_ini": cfg.penerima(inc.tingkat_eskalasi) or "penerima belum ditetapkan",
            "eskalasi_berikutnya": ({"pada": r["eskalasi_berikutnya_pada"].isoformat()
                                    if r["eskalasi_berikutnya_pada"] else None,
                                    "ke": cfg.penerima(inc.tingkat_eskalasi + 1)}
                                   if cfg.aktif else {
                                       "pada": None, "ke": None,
                                       "label": "eskalasi otomatis belum aktif"}),
            "eskalasi_label": eskalasi_berikutnya_label(
                tingkat=inc.tingkat_eskalasi, severity=inc.severity, sejak=sejak, cfg=cfg, now=at),
            "alasan_prioritas": inc.alasan_prioritas(now=at),
        })
    with conn.cursor() as cur:
        cur.execute("SELECT sensor_id, nama_unit, pembacaan_terakhir, distribusi FROM coldchain_units")
        units = cur.fetchall()
    tanpa_data = []
    normal = []
    for sid, nama, last, distribusi in units:
        if last is None or (at - last).total_seconds() / 60.0 > senyap_menit:
            tanpa_data.append({"unit": {"sensor_id": sid, "nama": nama},
                               "pembacaan_terakhir": last.isoformat() if last else None,
                               "senyap_menit": (int((at - last).total_seconds() / 60.0)
                                                if last else None)})
        else:
            normal.append({"unit": {"sensor_id": sid, "nama": nama},
                           "pembacaan_terakhir": last.isoformat()})
    if perlu:
        ringkasan = "perlu_respons"
    elif ambang_status == "belum_diputuskan":
        ringkasan = "pemantauan_nonaktif"
    elif tanpa_data:
        ringkasan = "tanpa_data"
    else:
        ringkasan = "semua_normal"
    return {"diperbarui_pada": at.isoformat(), "ambang_status": ambang_status,
            "eskalasi_status": cfg.status, "ringkasan": ringkasan,
            "perlu_respons": perlu, "tanpa_data": tanpa_data,
            "sedang_ditangani": [], "normal": normal}
