# Acceptance Criteria (Final-State) — Layar 15 — Onboarding sekolah

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | 3 dari 4 slot terisi | layar dibuka | tombol disabled dengan alasan 'foto operator belum ada' |
| AC-2 | 4 slot terisi | tombol status | tombol aktif (bukan disabled) |
| AC-3 | Klik Verifikasi dengan 4 terisi | klik terjadi | chip 'Terverifikasi' muncul; audit +1 |
| N-AC1 | SELURUH LAYAR | inspeksi DOM | tidak ada field KTP/SIM (K2) |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
