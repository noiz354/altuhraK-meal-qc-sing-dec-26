# Acceptance Criteria (Final-State) — Layar 42 — Labs Klip insiden

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Flag ON | layar dibuka | kartu klip tampil + hint 'bukan bukti keracunan/gizi' |
| AC-2 | Klik Buka perekam klip | sheet terbuka | timer 0:00; tombol Mulai rekam; mode klip (bukan suara) |
| AC-3 | Klik Simpan | klik terjadi | antrean +1 'Klip insiden simulasi'; audit +1; toast 'Klip masuk antrean lokal' |
| N-AC1 | Klip diklaim bukti keracunan | — | dilarang — video bukan bukti keracunan/gizi (hint wajib tampil) |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
