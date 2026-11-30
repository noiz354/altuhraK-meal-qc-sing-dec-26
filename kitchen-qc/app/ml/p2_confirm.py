"""Konfirmasi TTS 2 kalimat (AT-04 Slice 1) — helper murni, tanpa DB/jaringan.

Teks disusun server dari template, BUKAN LLM (P4/A1-A5): anti prompt-injection
dari audio (edge berbahaya tiket). Konstanta di sini dipin oleh test.
"""
from __future__ import annotations

import re

MAX_ISI_KATA = 25  # usulan tiket AT-04; redaksi final ikut spec FR-2
SENT2 = "Catatan sudah disimpan."

# "8,5°C"/"8.5°C"/"8.5" -> "delapan koma lima derajat Celsius"; "2 kg" -> "dua kilogram"
_ONES = ["nol", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan",
         "sembilan", "sepuluh", "sebelas"]
_TEENS = ["sepuluh", "sebelas", "dua belas", "tiga belas", "empat belas",
          "lima belas", "enam belas", "tujuh belas", "delapan belas", "sembilan belas"]
_TENS = {2: "dua puluh", 3: "tiga puluh", 4: "empat puluh", 5: "lima puluh",
         6: "enam puluh", 7: "tujuh puluh", 8: "delapan puluh", 9: "sembilan puluh"}
_HUNDREDS = {2: "dua ratus", 3: "tiga ratus", 4: "empat ratus", 5: "lima ratus",
             6: "enam ratus", 7: "tujuh ratus", 8: "delapan ratus", 9: "sembilan ratus"}
_UNITS = {"°c": "derajat Celsius", "celcius": "derajat Celsius", "celsius": "derajat Celsius",
          "kg": "kilogram", "g": "gram", "l": "liter", "ml": "mililiter",
          "d": "derajat", "°": "derajat"}


def _int_id(n: int) -> str:
    if 0 <= n <= 11:
        return _ONES[n]
    if 12 <= n <= 19:
        return _TEENS[n - 10]
    if 20 <= n <= 99:
        tens, ones = divmod(n, 10)
        return _TENS[tens] + (f" {_ONES[ones]}" if ones else "")
    if 100 <= n <= 999:
        h, rest = divmod(n, 100)
        head = "seratus" if h == 1 else _HUNDREDS[h]
        return head + (f" {_int_id(rest)}" if rest else "")
    if 1000 <= n <= 999999:
        th, rest = divmod(n, 1000)
        head = "seribu" if th == 1 else f"{_int_id(th)} ribu"
        return head + (f" {_int_id(rest)}" if rest else "")
    return str(n)


_NUM_RE = re.compile(
    r"(-?\d+(?:[.,]\d+)?)\s*(°c|celsius|celcius|kg|ml|g|l|d|°)?", re.IGNORECASE)
_PUNCT_RE = re.compile(r"[.?!;…\n]+")
_WS_RE = re.compile(r"\s+")


def normalize_number_unit(text: str) -> str:
    """Angka+satuan -> kata Indonesia agar TTS melafalkan dengan benar."""
    def _sub(m: re.Match) -> str:
        raw = m.group(1).replace(",", ".").replace(".", ",")
        num, _, frac = raw.partition(",")
        neg = num.startswith("-")
        words = _int_id(abs(int(num))) if num.lstrip("-").isdigit() else num
        if frac:
            words += " koma " + " ".join(_ONES[int(d)] for d in frac)
        elif neg:
            words = "minus " + words  # hmm: minus prefix below
        unit = _UNITS.get((m.group(2) or "").lower(), None)
        out = ("minus " if neg else "") + words
        return out + (f" {unit}" if unit else "")
    return _NUM_RE.sub(_sub, text)


def normalize_isi(transcript: str, max_kata: int = MAX_ISI_KATA) -> str:
    """Tanda akhir kalimat internal -> koma; normalisasi angka; potong di batas kata."""
    s = _PUNCT_RE.sub(",", transcript or "")
    s = normalize_number_unit(s)
    s = _WS_RE.sub(" ", s).strip(" ,-—")
    words = s.split(" ")
    if len(words) > max_kata:
        s = " ".join(words[:max_kata]).rstrip(", ").strip()
    return s


def confirmation_text(transcript: str) -> str:
    """Tepat 2 kalimat dari template: Tercatat + kalimat penutup."""
    isi = normalize_isi(transcript)
    return f"Tercatat: {isi}. {SENT2}" if isi else SENT2


def count_sentences(text: str) -> int:
    """Jumlah segmen kalimat (dipakai test); trailing tanpa titik tetap dihitung 1."""
    return sum(1 for p in text.split(".") if p.strip())
