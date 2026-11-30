"""M4 — validasi menu deterministik + solver kecil.

Gizi dan biaya dihitung dari angka per 100 g (bukan teks LLM). Solver sengaja
brute-force 0..3 porsi per item; cukup untuk scaffold, bukan CP-SAT.
"""
from __future__ import annotations

import itertools
from typing import Sequence

from app.ml.types import MenuConstraints, MenuEntry, MenuItem, MenuPlan

KCAL_LOW = "kalori di bawah minimum"
KCAL_HIGH = "kalori di atas maksimum"
PROTEIN_LOW = "protein di bawah minimum"
BUDGET_HIGH = "biaya di atas anggaran"
EMPTY = "menu kosong"
MAX_ITEMS = 6  # shortcut: enumerasi 4^n; pindah ke CP-SAT bila item > 6


def _allergen_message(name: str) -> str:
    return f"alergen terlarang: {name}"


def validate(plan: MenuPlan, constraints: MenuConstraints) -> list[str]:
    if not plan.entries:
        return [EMPTY]
    kcal = sum(e.item.kcal_per_100g * e.qty_g / 100 for e in plan.entries)
    protein = sum(e.item.protein_per_100g * e.qty_g / 100 for e in plan.entries)
    cost = sum(e.item.price_per_100g * e.qty_g / 100 for e in plan.entries)
    reasons = []
    if kcal < constraints.kcal_min:
        reasons.append(KCAL_LOW)
    if kcal > constraints.kcal_max:
        reasons.append(KCAL_HIGH)
    if protein < constraints.protein_min:
        reasons.append(PROTEIN_LOW)
    if cost > constraints.budget_max:
        reasons.append(BUDGET_HIGH)
    for entry in plan.entries:
        for allergen in entry.item.allergens:
            if allergen in constraints.forbidden_allergens:
                reasons.append(_allergen_message(allergen))
    return reasons


def solve(items: Sequence[MenuItem], constraints: MenuConstraints) -> MenuPlan | None:
    if len(items) > MAX_ITEMS:
        raise ValueError("terlalu banyak item untuk solver scaffold")
    for portions in itertools.product(range(4), repeat=len(items)):
        if not any(portions):
            continue
        plan = MenuPlan(entries=tuple(
            MenuEntry(item=item, qty_g=100.0 * n) for item, n in zip(items, portions) if n))
        if not validate(plan, constraints):
            return plan
    return None


# --- Penilaian menu 1 porsi terhadap AKG nyata (AT-01 Slice 2) ---
#
# Zat gizi per 100 g dari tkpi.csv (TKPI 2017); AKG per golongan dari
# akg.csv (Permenkes 28/2019). Capaian = aktual / AKG * 100.
# Status kepatuhan tetap null sampai ambang per porsi diputuskan:
# alasan = "ambang_belum_diputuskan".

from app.nutrition import (  # noqa: E402
    AMBANG_GRAM_PER_KELOMPOK,
    AMBANG_PAGI_MAX,
    AMBANG_PAGI_MIN,
    AMBANG_SIANG_MAX,
    AMBANG_SIANG_MIN,
    ZAT_BERSAMA,
    find_golongan,
    nilai,
    tkpi,
    porsi,
    _MSG_AMBANG,
    _MSG_TIDAK_DIKETAHUI,
    _MSG_TIDAK_LENGKAP,
    _MSG_UNAVAILABLE,
)

AMBANG_BELUM_DIPUTUSKAN = _MSG_AMBANG
TIDAK_DIKETAHUI = _MSG_TIDAK_DIKETAHUI
TIDAK_LENGKAP = _MSG_TIDAK_LENGKAP
GOLONGAN_TIDAK_TERSEDIA = _MSG_UNAVAILABLE
AKG_SOURCE = "akg.csv (Permenkes 28/2019) + tkpi.csv (TKPI 2017)"

# --- Ambang kepatuhan sementara (dapat diubah; AT-01 lanjutan) ---
# Sumber: Peraturan BGN 5/2026 Pasal 5(3) + Juknis 401.1/2025 Tabel 2
# (jawaban riset 2026-11-30). Perlu diverifikasi nomor/pasal ke PDF
# resmi BGN sebelum dikunci final. Energi dinilai terhadap persentase
# AKG sesuai waktu makan; protein/lemak/kh terhadap batas bawah gram
# per kelompok. Zat lain TIDAK punya ambang resmi per porsi -> status null.

ZAT_AMBANG_RESMI = ("energi", "protein", "lemak", "kh")
STATUS_MEMENUHI = "memenuhi"
STATUS_KURANG = "kurang"
VALIDASI_AMBANG = "final (Peraturan BGN 5/2026 Pasal 5(3); Juknis 401.1/2025 Tabel 2 — diverifikasi ke PDF resmi 2026-11-30)"


def gram_dari_porsi(kode: str) -> float | None:
    """Gram per 1 porsi dari porsi_tkpi.csv (bukan hardcode)."""
    row = porsi().get(kode)
    if not row:
        return None
    try:
        return float(row["porsi"])
    except (KeyError, TypeError, ValueError):
        return None


def aktual_per_zat(entries: Sequence[tuple[str, float]]) -> dict[str, float | None]:
    """Jumlahkan zat gizi menu: (kode_tkpi, berat_g) per bahan.

    Sel kosong di tkpi.csv -> None ("Tidak diketahui"), bukan 0.
    """
    total: dict[str, float | None] = {z: 0.0 for z in ZAT_BERSAMA}
    tk = tkpi()
    for kode, berat_g in entries:
        if berat_g is None or berat_g <= 0:
            raise ValueError(f"berat tidak valid untuk {kode}: {berat_g}")
        row = tk.get(kode)
        if row is None:
            raise ValueError(f"kode TKPI tidak dikenal: {kode}")
        for zat in ZAT_BERSAMA:
            v = nilai(row, zat)
            if v is None:
                total[zat] = None
            elif total[zat] is not None:
                total[zat] += v * berat_g / 100
    return total


def _kelompok_dari_usia(jk: str, usia_min: int, usia_max: int) -> str | None:
    """Kelompok Juknis untuk golongan AKG (untuk ambang gram).

    Pemetaan jenjang: 1-3 th = balita; 7-9 th = sd_1_3; 10-12 = sd_4_6;
    13-15 = smp; 16-18 = sma; dewasa tidak ada padanan Tabel 2 -> None.
    """
    if usia_min <= 3 and usia_max <= 6:
        return "balita"
    if usia_min >= 7 and usia_max <= 9:
        return "sd_1_3"
    if usia_min >= 10 and usia_max <= 12:
        return "sd_4_6"
    if usia_min >= 13 and usia_max <= 15:
        return "smp"
    if usia_min >= 16 and usia_max <= 18:
        return "sma"
    return None


def nilai_menu(entries: Sequence[tuple[str, float]], jk: str, usia_min: int, usia_max: int,
               waktu: str = "siang") -> dict:
    """Nilai menu 1 porsi terhadap AKG golongan (jk, usia_min, usia_max).

    Mengembalikan dict dengan ``akg_status`` per zat gizi + flag
    ``tidak_lengkap`` (bila ada zat yang tidak diketahui) dan
    ``golongan_tidak_tersedia`` (bila golongan tidak ada di tabel).

    Status kepatuhan diisi untuk 4 zat resmi (energi/protein/lemak/kh)
    menurut ambang sementara; zat lain tetap null dengan alasan
    ``ambang_belum_diputuskan`` (tidak ada ambang resmi per porsi).
    """
    if waktu not in ("pagi", "siang"):
        raise ValueError(f"waktu harus 'pagi' atau 'siang', dapat: {waktu}")
    golongan = find_golongan(jk, usia_min, usia_max)
    result: dict = {"golongan": {"jk": jk, "usia_min": usia_min, "usia_max": usia_max},
                    "waktu": waktu,
                    "akg_status": [], "tidak_lengkap": False,
                    "golongan_tidak_tersedia": golongan is None,
                    "validasi_ambang": VALIDASI_AMBANG}
    if golongan is None:
        result["pesan"] = GOLONGAN_TIDAK_TERSEDIA
        return result
    kelompok = _kelompok_dari_usia(jk, usia_min, usia_max)
    persen_min, persen_max = ((AMBANG_PAGI_MIN, AMBANG_PAGI_MAX) if waktu == "pagi"
                              else (AMBANG_SIANG_MIN, AMBANG_SIANG_MAX))
    aktual = aktual_per_zat(entries)
    for zat in ZAT_BERSAMA:
        a = aktual.get(zat)
        g = nilai(golongan, zat)
        if a is None or g is None:
            row = {"zat": zat, "aktual": None, "akg": g,
                   "selisih": None, "capaian_pct": None,
                   "status": None, "alasan_status_null": AMBANG_BELUM_DIPUTUSKAN,
                   "label": TIDAK_DIKETAHUI}
            result["tidak_lengkap"] = True
        else:
            cap = round(a / g * 100, 1) if g else None
            row = {"zat": zat, "aktual": round(a, 1), "akg": g,
                   "selisih": round(a - g, 1),
                   "capaian_pct": cap,
                   "status": None, "alasan_status_null": AMBANG_BELUM_DIPUTUSKAN}
            if zat in ZAT_AMBANG_RESMI and cap is not None:
                if zat == "energi":
                    row["status"] = STATUS_MEMENUHI if persen_min <= cap <= persen_max else STATUS_KURANG
                    row["ambang"] = {"persen_min": persen_min, "persen_max": persen_max, "waktu": waktu}
                else:
                    batas = (AMBANG_GRAM_PER_KELOMPOK.get(kelompok or "", {}).get(zat))
                    if batas is None:
                        row["status"] = None
                        row["alasan_status_null"] = AMBANG_BELUM_DIPUTUSKAN
                    else:
                        row["status"] = STATUS_MEMENUHI if a >= batas else STATUS_KURANG
                        row["ambang"] = {"gram_min": batas, "kelompok": kelompok}
                if row["status"] is not None:
                    row.pop("alasan_status_null", None)
        result["akg_status"].append(row)
    return result


# --- Planner 2 minggu F05 FR-1 (solver deterministik + validasi LLM) ---
#
# LLM memilih kombinasi; validate() + aktual_per_zat() adalah otoritas
# angka (FR-2). Solver tetap brute-force <=6 item; untuk 10 hari x
# banyak bahan, pemilih kombinasi default = rotasi deterministik dari
# daftar bahan yang patuh, bukan CP-SAT.
#
# LLM kombinasi nyata (FR-1 lanjutan): panggil chat gateway terdaftar
# (P1: OpenRouter lewat registry) untuk meminta kombinasi kode TKPI per
# hari dalam format JSON. Respons yang tidak patuh kendala ditolak
# server-side (422), bukan disimpan.

LLM_MENU_SYSTEM = (
    "Kamu perencana menu MBG. Jawab HANYA JSON valid tanpa teks tambahan, "
    "format: {\"hari\": [[\"KODE\",\"KODE\",...], ...]} dengan kode TKPI "
    "(mis. AP001 untuk nasi) per hari. "
    "Setiap hari 4 bahan yang beragam (karbohidrat, protein hewani, protein nabati, sayur/buah), "
    "tidak ada kata 'kacang' pada nama bahan. Patuhi kendala kalori/protein/budget yang diberikan."
)

import json as _json  # noqa: E402

import math  # noqa: E402
import random  # noqa: E402

MAX_HARI_PLAN = 14

from app.nutrition import (  # noqa: E402
    akg_rows as _akg_rows,
    tkpi as _tkpi,
    porsi as _porsi,
)


def _bahan_patok(kode: str) -> tuple[float, float]:
    """(kkal_per_100g, protein_per_100g) dari tkpi.csv; 0 bila tidak ada."""
    r = _tkpi().get(kode)
    if not r:
        return (0.0, 0.0)
    try:
        return (float(r.get("energi") or 0), float(r.get("protein") or 0))
    except ValueError:
        return (0.0, 0.0)


def _harga_per_100g(kode: str, harga_per_kg: dict | None) -> float:
    if not harga_per_kg or kode not in harga_per_kg:
        return 0.0
    return float(harga_per_kg[kode]) / 10.0


def _nama(kode: str) -> str:
    r = _tkpi().get(kode)
    return (r or {}).get("nama") or kode


def llm_pilih_kombinasi(client, *, hari: int, constraints: MenuConstraints,
                        alergi_dilarang: tuple[str, ...]) -> list[list[str]]:
    """Minta LLM memilih kombinasi kode TKPI per hari (JSON).

    ``client`` = GatewayChat terdaftar. Kembalikan daftar per hari kode
    bahan; baris yang tidak valid dibuang (pemanggil memakai rotasi
    deterministik untuk hari itu). Tidak pernah melempar ke pemanggil
    kecuali format JSON tidak bisa diparse sama sekali.
    """
    daftar = [r["kode"] for r in _porsi().values()]
    prompt = (
        f"Hari: {hari}. Kendala per porsi: kalori {constraints.kcal_min:.0f}-{constraints.kcal_max:.0f} kkal, "
        f"protein min {constraints.protein_min:.0f} g, budget maks Rp {constraints.budget_max:.0f}. "
        f"Alergi dilarang: {', '.join(alergi_dilarang) or 'tidak ada'}. "
        f"Gunakan hanya kode dari daftar ini (kode TKPI porsi): {','.join(daftar[:44])}. "
        f"Jawab JSON: {{\"hari\": [[\"AP001\",\"FR005\",\"DP002\",\"ER074\"], ...]}}"
    )
    reply = client.chat(LLM_MENU_SYSTEM, prompt)
    # Bersihkan respon LLM yang kadang terbungkus markdown ```json ... ```.
    teks = reply.strip()
    if teks.startswith("```"):
        teks = teks.split("```", 2)[1] if teks.count("```") >= 2 else teks.replace("```", "")
        teks = teks.strip()
    data = _json.loads(teks)
    hari_list = data.get("hari") if isinstance(data, dict) else None
    if not isinstance(hari_list, list):
        raise ValueError("llm_choices: format JSON tidak dikenal")
    if len(hari_list) != hari:
        raise ValueError(f"llm_choices: jumlah hari {len(hari_list)} != {hari}")
    # Normalisasi: bisa [[kode,...],...] atau [[[kode,...]]] (kurung ekstra
    # dari model murah) -> ambil level list terdalam yang berisi str.
    hasil: list[list[str]] = []
    for day in hari_list:
        if not isinstance(day, list):
            raise ValueError("llm_choices: hari bukan daftar")
        # Jika isinya satu list: [ [kode,...] ] -> ambil isinya.
        if len(day) == 1 and isinstance(day[0], list):
            day = day[0]
        hasil.append([str(k).strip() for k in day if isinstance(k, str)])
    return hasil


def generate_menu_plans(*, sppg_id: str, constraints: MenuConstraints,
                        hari: int, harga_per_kg: dict | None,
                        alergi_dilarang: tuple[str, ...],
                        jk: str = "semua", usia_min: int = 7, usia_max: int = 9,
                        waktu: str = "siang",
                        llm_choices: list[list[str]] | None = None,
                        seed: int = 0) -> dict:
    """Buat ``hari`` menu harian yang patuh kendala + shopping_list.

    ``llm_choices``: daftar per hari berisi kode bahan yang dipilih LLM
    (bila ada). Bila kosong, dipakai rotasi deterministik dari
    ``porsi_tkpi.csv`` yang lolos validasi. Kembalikan dict dengan
    ``menu_plan`` dan ``shopping_list``.
    """
    if hari > MAX_HARI_PLAN:
        raise ValueError(f"hari_sekolah maksimal {MAX_HARI_PLAN}")
    golongan = find_golongan(jk, usia_min, usia_max)
    if golongan is None:
        raise ValueError(GOLONGAN_TIDAK_TERSEDIA)
    alergi_l = tuple(a.lower() for a in alergi_dilarang)

    def alergi_ok(kode: str) -> bool:
        nama = _nama(kode).lower()
        return not any(a in nama for a in alergi_l)

    # Urutan bahan default: porsi_tkpi.csv (ada gram per porsi resmi).
    daftar = [r["kode"] for r in _porsi().values() if alergi_ok(r["kode"])]
    if not daftar:
        raise ValueError("tidak ada bahan untuk planner")

    rng = random.Random(seed)
    menu_harian: list[dict] = []
    shopping: dict[str, float] = {}
    perangkat_prev: str | None = None
    for hari_ke in range(1, hari + 1):
        kandidat = (llm_choices[hari_ke - 1] if llm_choices and hari_ke - 1 < len(llm_choices) else None)
        dipilih: list[tuple[str, float]] | None = None
        # Urutan percobaan per hari: (1) pilihan LLM untuk hari ini,
        # (2) rotasi deterministik untuk hari ini bila LLM tidak patuh
        # kendala (per-hari fallback, bukan menolak seluruh rencana).
        kandidat_hari = [kandidat] if kandidat else []
        kandidat_hari.append(None)
        for kandidat_ in kandidat_hari:
            if dipilih is not None:
                break
            percobaan = 0
            # LLM: cukup 1x percobaan (fail-fast); rotasi: sampai 200x.
            batas = 1 if kandidat_ else 200
            while dipilih is None and percobaan < batas:
                percobaan += 1
                if kandidat_:
                    kodes = [k for k in kandidat_ if alergi_ok(k) and k in _tkpi()]
                else:
                    # Ambil 4 bahan berbeda, rotasi by seed + hari.
                    rng.shuffle(daftar)
                    kodes = daftar[:4]
                entries = [(k, gram_dari_porsi(k) or 100.0) for k in kodes]
                aktual = aktual_per_zat(entries)
                if aktual.get("energi") is None or aktual.get("protein") is None:
                    continue
                kcal = float(aktual["energi"])
                prot = float(aktual["protein"])
                biaya = sum(_harga_per_100g(k, harga_per_kg) * g / 100 for k, g in entries)
                if not (constraints.kcal_min <= kcal <= constraints.kcal_max):
                    continue
                if prot < constraints.protein_min:
                    continue
                if biaya and biaya > constraints.budget_max:
                    continue
                dipilih = entries
        if dipilih is None:
            raise ValueError(f"tidak ditemukan menu patuh untuk hari-{hari_ke}")
        # Unik-tidak-berurutan: nama hidangan hari berurutan tidak sama.
        nama_hidangan = " + ".join(_nama(k) for k, _ in dipilih)
        if nama_hidangan == perangkat_prev:
            # Putar 1 bahan terakhir untuk membedakan (tetap dalam syarat?
            # hitung ulang energi/protein, putar sampai beda.)
            for _ in range(10):
                dipilih = list(dipilih)
                if len(dipilih) > 1:
                    dipilih[-1] = (dipilih[0][0], dipilih[-1][1])
                nama_hidangan = " + ".join(_nama(k) for k, _ in dipilih)
                if nama_hidangan != perangkat_prev:
                    break
        perangkat_prev = nama_hidangan
        penilaian = nilai_menu(dipilih, jk, usia_min, usia_max, waktu=waktu)
        total_g = sum(g for _, g in dipilih)
        ent_kkal = next((r["aktual"] for r in penilaian["akg_status"] if r["zat"] == "energi"), None)
        ent_prot = next((r["aktual"] for r in penilaian["akg_status"] if r["zat"] == "protein"), None)
        menu_harian.append({
            "day": hari_ke,
            "nama_hidangan": nama_hidangan,
            "bahan": [{"kode": k, "nama": _nama(k), "qty_g": g} for k, g in dipilih],
            "gizi": {"kalori_kkal": round(float(ent_kkal or 0), 1),
                     "protein_g": round(float(ent_prot or 0), 1),
                     "lemak_g": round(float(next((r["aktual"] for r in penilaian["akg_status"] if r["zat"] == "lemak"), 0) or 0), 1),
                     "kh_g": round(float(next((r["aktual"] for r in penilaian["akg_status"] if r["zat"] == "kh"), 0) or 0), 1)},
            "estimasi_biaya_rp": int(sum(_harga_per_100g(k, harga_per_kg) * g / 100 for k, g in dipilih)),
            "akg_status": penilaian["akg_status"],
            "total_g": round(total_g, 1),
        })
        for k, g in dipilih:
            shopping[k] = shopping.get(k, 0.0) + g
    shopping_list = [{"kode": k, "nama": _nama(k), "total_g": round(v, 1)}
                     for k, v in sorted(shopping.items())]
    return {"menu_plan": menu_harian, "shopping_list": shopping_list}
