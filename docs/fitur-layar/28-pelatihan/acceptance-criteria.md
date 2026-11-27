# Acceptance Criteria (Final-State) — Layar 28 — Pelatihan

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Layar dibuka | — | kartu pemutar tampil; label SPEC_ONLY terlihat |
| AC-2 | Klik putar | klik terjadi | toast 'Video simulasi...'; audit +1; tidak ada video nyata |
| N-AC1 | Video diklaim nyata | — | dilarang — F09 belum ada modul (SPEC_ONLY) |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
