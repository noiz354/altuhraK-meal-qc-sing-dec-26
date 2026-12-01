"""Aturan angka nota supplier — parse rupiah/qty/selisih (AT-06 Slice 1).

Pola ditiru dari `adopt/dokudata/pipeline/normalize.py` (`parse_amount`)
dan `pipeline/validate/rules.py` (`_close`, `sum_items_equals_subtotal`,
`line_qty_times_price`). Modul ini **murni** — tanpa I/O, tanpa model,
sehingga juga dipakai koreksi (PUT) dan tampilan (D04).

Invarian AT-06 (jangan diubah tanpa ticket):
- Uang berupa **integer rupiah**; qty desimal.
- Field ambigu/ragu => `None` + baris `needs_review` (sistem tidak menebak).
- `selisih`/`total_hitung` bernilai `null` bila salah satu tak diketahui,
  **bukan 0** (`null` != 0).
- Toleransi `mismatch_baris`: absolut 1 + relatif 0.001 (keputusan 2026-11-30).
"""

from __future__ import annotations

import re


def _close(a: float, b: float, tol_abs: float = 1.0, tol_rel: float = 0.001) -> bool:
    return abs(a - b) <= max(tol_abs, tol_rel * max(abs(a), abs(b)))


_CURR_RE = re.compile(r"(?i)\b(rp|idr)\.?\s*")


def parse_amount(text: str | None) -> int | None:
    """Parse `"Rp 12.500,00"` / `"12.500"` -> int rupiah; None bila tak jelas.

    Aturan (AC-2): pecahan selain `,00` -> None; tanpa angka -> None.
    Deterministik — tidak menebak.
    """
    if text is None:
        return None
    s = str(text).strip()
    if not s:
        return None
    s = _CURR_RE.sub("", s)
    s = re.sub(r"[^\d.,]", "", s).strip(".,")
    if not s or not re.search(r"\d", s):
        return None
    # Jumlah pecahan: "Rp 12.500,50" -> pecahan "50" != "00" -> None (AC-2).
    if "," in s:
        frac_part = s.rsplit(",", 1)[-1]
        if frac_part not in ("00", "0"):
            return None
    if "." in s and "," in s:
        dec = "." if s.rfind(".") > s.rfind(",") else ","
        thou = "," if dec == "." else "."
        s = s.replace(thou, "").replace(dec, ".")
    elif "." in s or "," in s:
        sep = "." if "." in s else ","
        groups = s.split(sep)
        if len(groups) > 1 and all(len(g) == 3 for g in groups[1:]) and len(groups[0]) <= 3:
            s = "".join(groups)
        elif len(groups) == 2:
            s = groups[0]  # ",00" sudah dicek di atas
        else:
            s = "".join(groups)
    try:
        return int(float(s))
    except ValueError:
        return None


def parse_qty(text: str | None) -> float | None:
    """Parse qty: `"1,5"` -> 1.5; `"1.500"` ambigu -> None (AC-2)."""
    if text is None:
        return None
    s = str(text).strip()
    if not s:
        return None
    s = s.replace(" ", "")
    if "," in s:
        # Koma = pemisah desimal: "1,5" -> 1.5
        whole, _, frac = s.partition(",")
        if not whole.isdigit() or not frac.isdigit():
            return None
        return float(f"{whole}.{frac}")
    if "." in s:
        # Titik: "1.500" ambigu (ribuan vs desimal) -> None
        return None
    try:
        return float(s)
    except ValueError:
        return None


def total_hitung(rows: list[dict]) -> int | None:
    """Jumlah total semua baris; None bila ada baris ber-total None."""
    s = 0
    for r in rows or []:
        if r.get("total") is None:
            return None
        s += int(r["total"])
    return s if rows else None


def selisih(total_rp: int | None, rows: list[dict]) -> int | None:
    """`total_rp - total_hitung`; null bila salah satu tak diketahui (AC-2)."""
    if total_rp is None:
        return None
    th = total_hitung(rows)
    if th is None:
        return None
    return int(total_rp) - th


def mismatch(total_rp: int | None, rows: list[dict]) -> bool | None:
    """True bila selisih ≠ 0; None bila selisih null; False bila selisih 0."""
    s = selisih(total_rp, rows)
    if s is None:
        return None
    return s != 0


def mismatch_baris(row: dict) -> bool | None:
    """qty × harga_satuan ≠ total (desimal eksak, toleransi 1/0.001).

    Semua nilai non-null diperlukan; None bila ada nilai null.
    Toleransi: |qty*harga - total| <= max(1, 0.001*max(...)).
    """
    qty, harga, total = row.get("qty"), row.get("harga_satuan"), row.get("total")
    if qty is None or harga is None or total is None:
        return None
    a, b = float(qty) * float(harga), float(total)
    return not _close(a, b)


def hitung_invoice(rows: list[dict], total_rp: int | None) -> dict:
    """Hitung lengkap untuk satu invoice (dipakai API + koreksi + D04)."""
    th = total_hitung(rows)
    s = selisih(total_rp, rows)
    return {
        "total_hitung": th,
        "selisih": s,
        "mismatch": (s != 0) if s is not None else None,
        "per_baris": [mismatch_baris(r) for r in (rows or [])],
    }
