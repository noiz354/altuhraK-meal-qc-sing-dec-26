"""Eskalasi bertingkat AT-05 Slice 2 — logika murni (jam disuntik, tanpa DB).

Aturan: X menit sejak terdeteksi_pada atau kenaikan terakhir; satu eksekusi
menaikkan tepat 1 tingkat; tenggat dihitung dari kenaikan sebenarnya.
Konfigurasi kosong = belum_diputuskan (timer tidak berjalan).
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta

STATUS_BELUM = "belum_diputuskan"
STATUS_SEMENTARA = "sementara"
STATUS_DIPUTUSKAN = "diputuskan"
LABEL_SEMENTARA = "eskalasi sementara (menunggu keputusan D12)"
LABEL_DIPUTUSKAN = "eskalasi diputuskan"

# X menit per severity (usulan AT-05: tinggi 15; rendah/sedang Open Question,
# default sama 15 supaya tidak terlupakan).
X_MENIT = {"tinggi": 15, "sedang": 15, "rendah": 15}
PERAN_DEFAULT = ("Pengawas operasional", "Kepala dapur", "Kepala SPPG")


@dataclass
class EskalasiConfig:
    status: str = STATUS_BELUM
    peran: tuple[str, ...] = ()
    x_menit: dict[str, int] | None = None

    def __post_init__(self):
        if self.x_menit is None:
            self.x_menit = dict(X_MENIT)
        if not self.peran:
            self.peran = PERAN_DEFAULT

    @property
    def aktif(self) -> bool:
        return self.status in (STATUS_SEMENTARA, STATUS_DIPUTUSKAN)

    @property
    def label(self) -> str:
        if self.status == STATUS_SEMENTARA:
            return LABEL_SEMENTARA
        if self.status == STATUS_DIPUTUSKAN:
            return LABEL_DIPUTUSKAN
        return "eskalasi otomatis belum aktif"

    @property
    def max_tingkat(self) -> int:
        return max(0, len(self.peran) - 1)

    def penerima(self, tingkat: int) -> str | None:
        if not self.aktif or not (0 <= tingkat < len(self.peran)):
            return None
        return self.peran[tingkat]

    def tenggat(self, severity: str, sejak: datetime) -> datetime | None:
        if not self.aktif:
            return None
        return sejak + timedelta(minutes=self.x_menit.get(severity, 15))


@dataclass
class HasilEskalasi:
    naik: bool
    tingkat_baru: int
    alasan: str
    outbox_kind: str | None = None
    penerima_baru: str | None = None


def hitung_kenaikan(*, tingkat: int, pengakuan: str, severity: str, sejak: datetime,
                    now: datetime, cfg: EskalasiConfig) -> HasilEskalasi:
    """Satu eksekusi: paling banyak 1 tingkat. Ack sebelum tenggat -> tidak naik."""
    if pengakuan == "sudah":
        return HasilEskalasi(False, tingkat, "diakui; timer berhenti")
    if not cfg.aktif:
        return HasilEskalasi(False, tingkat, "eskalasi otomatis belum aktif")
    if tingkat >= cfg.max_tingkat:
        return HasilEskalasi(False, tingkat, "tingkat maksimum")
    deadline = cfg.tenggat(severity, sejak)
    if deadline is None or now < deadline:
        return HasilEskalasi(False, tingkat, "belum lewat tenggat")
    baru = tingkat + 1
    return HasilEskalasi(True, baru, f"naik {tingkat}->{baru}",
                         outbox_kind="eskalasi", penerima_baru=cfg.penerima(baru))


def eskalasi_berikutnya_label(*, tingkat: int, severity: str, sejak: datetime,
                               cfg: EskalasiConfig, now: datetime) -> str:
    if not cfg.aktif:
        return "eskalasi otomatis belum aktif"
    if tingkat >= cfg.max_tingkat:
        return "tingkat maksimum"
    deadline = cfg.tenggat(severity, sejak)
    peran = cfg.penerima(tingkat + 1) or "?"
    if deadline is None:
        return "eskalasi otomatis belum aktif"
    wk = deadline.astimezone(now.tzinfo) if now.tzinfo else deadline
    return f"naik ke {peran} pukul {wk.strftime('%H:%M')}"
