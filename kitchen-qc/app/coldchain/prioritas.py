"""Prioritas control-room AT-05 Slice 1 — fungsi murni, tanpa DB.

Referensi pola: adopt/clinic-cold-chain/backend/simulation.py `priority_key`
(slack asc, jarak desc, id) + storage.escalate_due (level<2, satu langkah per
tenggat). Aturan AT-05 memakai kunci leksikografisnya sendiri,
bukan slack klinis: (severity, eskalasi, dampak, umur, incident_id).

Pita severity ilustrasi dari AT-05 (bukan nilai D12):
  puncak - batas < 2C rendah, 2..<5 sedang, >=5 tinggi.
Nilai dibulatkan 0,1C seperti AT-03 sebelum dibandingkan (strict >).
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone

SEVERITY_RANK = {"rendah": 1, "sedang": 2, "tinggi": 3}
SEVERITY_ORDER = ("rendah", "sedang", "tinggi")
LABEL_SEMENTARA = "ambang sementara (menunggu keputusan D12)"
LABEL_DIPUTUSKAN = "ambang diputuskan"

# Pita ilustrasi AT-05 (bukan nilai D12): puncak - batas < 2C rendah,
# 2..<5 sedang, >=5 tinggi.
BATAS_SEDANG_C = 2.0
BATAS_TINGGI_C = 5.0


@dataclass(frozen=True)
class Incident:
    incident_id: str
    sensor_id: str
    nama_unit: str | None = None
    suhu_puncak: float = 0.0
    batas_ambang: float | None = None
    durasi_menit: float = 0.0
    terdeteksi_pada: datetime | None = None
    kondisi: str = "berlangsung"  # berlangsung | pulih
    pengakuan: str = "belum"  # belum | sudah
    tingkat_eskalasi: int = 0
    dampak_batch: int = 0
    ambang_status: str = "sementara"  # sementara | diputuskan
    snapshot_ambang: dict | None = None

    def _now(self) -> datetime:
        return self.terdeteksi_pada or datetime.now(timezone.utc)

    @property
    def umur_menit(self) -> float:
        return max(0.0, (self._now() - self.terdeteksi_pada).total_seconds() / 60.0) \
            if self.terdeteksi_pada is not None else 0.0

    @property
    def selisih_c(self) -> float | None:
        if self.batas_ambang is None:
            return None
        return round(round(self.suhu_puncak - self.batas_ambang, 1), 1)

    @property
    def severity(self) -> str:
        d = self.selisih_c
        if d is None:
            return "rendah"
        if d >= BATAS_TINGGI_C:
            return "tinggi"
        if d >= BATAS_SEDANG_C:
            return "sedang"
        return "rendah"

    @property
    def severity_rank(self) -> int:
        return SEVERITY_RANK[self.severity]

    @property
    def aktif(self) -> bool:
        # Aktif: belum diakui ATAU masih berlangsung. Riwayat: pulih + sudah.
        return self.pengakuan == "belum" or self.kondisi == "berlangsung"

    @property
    def label_ambang(self) -> str:
        return LABEL_SEMENTARA if self.ambang_status == "sementara" else LABEL_DIPUTUSKAN

    @property
    def unit_tampil(self) -> str:
        return self.nama_unit or self.sensor_id

    def alasan_prioritas(self, now: datetime | None = None) -> str:
        ref = now or self._now()
        umur = max(0.0, (ref - self.terdeteksi_pada).total_seconds() / 60.0) if self.terdeteksi_pada else 0.0
        d = self.selisih_c
        if d is None:
            return (f"Severity {self.severity} ({self.label_ambang}), "
                    f"{self.dampak_batch} batch terdampak, berlangsung {umur:.0f} menit")
        return (f"Severity {self.severity} (puncak {self.suhu_puncak:.1f}°C, "
                f"{d:.1f}°C di atas {self.label_ambang}), "
                f"{self.dampak_batch} batch terdampak, berlangsung {umur:.0f} menit")

    def priority_key(self, now: datetime | None = None):
        # Leksikografis menurun: severity, eskalasi, dampak, umur; incident_id asc.
        ref = now or self._now()
        umur = self.umur_menit if now is None else max(
            0.0, (ref - self.terdeteksi_pada).total_seconds() / 60.0) if self.terdeteksi_pada else 0.0
        return (-self.severity_rank, -self.tingkat_eskalasi, -self.dampak_batch, -umur, self.incident_id)


def urutkan_prioritas(incidents: list[Incident], now: datetime | None = None) -> list[Incident]:
    return sorted(incidents, key=lambda i: i.priority_key(now))


def kelompok_aktif(incidents: list[Incident]) -> list[Incident]:
    return [i for i in incidents if i.aktif]


def kelompok_riwayat(incidents: list[Incident]) -> list[Incident]:
    return [i for i in incidents if not i.aktif]
