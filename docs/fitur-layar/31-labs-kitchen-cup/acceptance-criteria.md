# Acceptance Criteria (Final-State) — Layar 31 — Labs Kitchen Cup

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Layar dibuka dengan flag OFF | — | demo hidden; hanya catatan flag yang tampil |
| AC-2 | Flag kitchen_cup ON | layar dibuka | papan 3 sekolah tampil; tombol undi aktif |
| AC-3 | Klik undi | klik terjadi | 'Pemenang (undi simulasi): SDN 01 — 980 poin. Simulasi saja.'; audit +1 |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
