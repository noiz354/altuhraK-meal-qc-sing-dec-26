# Acceptance Criteria (Final-State) — Layar 27 — NL-to-SQL

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Query kosong | klik tombol | toast 'Isi pertanyaan' |
| AC-2 | Query 'sisa Q4 tanggal 27' | klik tombol | tabel 1 baris: SQL tampil mono + hasil '31% (simulasi)' |
| N-AC1 | SQL disembunyikan | — | dilarang — SQL harus tampil agar bisa diaudit |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
