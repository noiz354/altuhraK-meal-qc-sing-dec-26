# Acceptance Criteria (Final-State) — Layar 25 — Rekap & pembayaran

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Daftar rekap | layar dibuka | 2 status tampil: menunggu + dibayar (dari DEMO.notaSupplier) |
| AC-2 | Klik Tandai dibayar pada nota menunggu | klik terjadi | status jadi 'dibayar'; audit +1 |
| N-AC1 | Pembayaran diklaim nyata | — | dilarang — ini status simulasi; tidak ada transfer uang (CUT per PETA-INSPIRASI Tier D) |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
