# Acceptance Criteria (Final-State) — Layar 00 — Peta fitur (F01–F11 + Labs)

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | User membuka peta | status F01 tampil nyata | chip BUILD hijau muncul untuk F01; 6 PARTIAL dan 4 SPEC_ONLY memakai label persis `05-TRACEABILITY.md` |
| AC-2 | User membuka indeks Labs | 13 flag Lab + 2 LOCKED | setiap baris punya toggle (non-LOCKED) + label 'Eksperimen · data simulasi' saat ON; 44/45 tanpa toggle dan berlabel LOCKED |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
