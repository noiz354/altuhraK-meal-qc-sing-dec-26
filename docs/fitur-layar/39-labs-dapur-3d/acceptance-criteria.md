# Acceptance Criteria (Final-State) — Layar 39 — Labs Dapur 3D

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Flag ON | layar dibuka | 6 zona tampil; Pengiriman berlabel 'ada data'; lainnya tidak |
| AC-2 | Klik Buka denah | klik terjadi | pesan simulasi tampil; tidak ada canvas WebGL di mockup |
| AC-3 | Flag OFF | — | 0 byte three.js dimuat (lazy-load gate di inspiration) |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
