# Acceptance Criteria (Final-State) — Layar 20 — Pemberangkatan batch

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Batch siap-kirim | klik Berangkat | status jadi 'dikirim'; chip 'Terkirim · audit tertulis' muncul; audit +1 |
| AC-2 | Batch sudah dikirim | layar dibuka | tombol disabled (tidak bisa berangkat 2x); chip tetap |
| AC-3 | Setelah berangkat | buka layar 04 | batch muncul sebagai item 'dikirim' di select Terima ompreng |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
