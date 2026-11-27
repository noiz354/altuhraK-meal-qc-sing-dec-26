# Acceptance Criteria (Final-State) — Layar 02 — Triase sinyal

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | 3 sinyal dengan urgensi berbeda | layar dibuka | urutan tampil CRITICAL -> WARN -> INFO; badge danger/warn/info |
| AC-2 | Sinyal INFO diklik | klik pertama | toast 'Tap lagi untuk konfirmasi'; tampil sheet konfirmasi; tombol jadi 'Selesai' setelah konfirmasi |
| AC-3 | Sheet konfirmasi terbuka | klik 'Ya, tutup sinyal' | sinyal status='selesai'; audit +1; toast 'Sinyal ditutup' |
| AC-4 | Semua sinyal selesai | layar dibuka | empty state tampil; chip 'Kritis dulu' berubah |
| AC-5 | Filter kritis diklik | klik terjadi | hanya sinyal critical tampil; role=status mengumumkan jumlah |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
