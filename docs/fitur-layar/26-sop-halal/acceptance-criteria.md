# Acceptance Criteria (Final-State) — Layar 26 — SOP & Halal

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Query kosong | klik Cari | toast 'Isi pertanyaan'; tidak ada hasil |
| AC-2 | Query 'apakah ayam harus halal?' | klik Cari | hasil memuat teks 'belum ada korpus' + 'tidak bersitasi' + 'D3'; audit +1 |
| N-AC1 | Jawaban SOP tanpa sitasi | ditampilkan | dilarang tampil sebagai jawaban resmi — harus berlabel simulasi/belum bersitasi |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
