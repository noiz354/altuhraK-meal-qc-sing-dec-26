# Acceptance Criteria (Final-State) — Layar 24 — Nota tercatat

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Nama=Beras, qty=10, satuan=kg, harga=120000 | klik Tambah baris | baris tampil di tabel; total = 1.200.000; audit +1 |
| AC-2 | Nota kosong | layar dibuka | tabel kosong + total 0; tidak ada error |
| AC-3 | Harga kosong | klik Tambah | total tidak berubah (0 untuk baris itu); baris tetap tampil |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
