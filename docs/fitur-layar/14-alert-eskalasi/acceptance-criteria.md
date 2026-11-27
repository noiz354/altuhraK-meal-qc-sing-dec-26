# Acceptance Criteria (Final-State) — Layar 14 — Alert + eskalasi

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Alert level 1 terkirim | layar dibuka | stepper menunjukkan langkah 1 'Terkirim'; hitung mundur 8:00 tampil |
| AC-2 | Tidak di-ACK dalam N menit | timer habis | level 2 terkirim ke Kepala SPPG; stepper langkah 2->3; audit +1 |
| AC-3 | Petugas klik Konfirmasi sebelum N menit | klik terjadi | stepper berhenti; chip 'Eskalasi dihentikan' tampil; audit +1 'Eskalasi dihentikan' |
| AC-4 | Tiga laporan sekolah | layar dibuka | daftar 3 laporan tampil di alert-laporan dengan jam masing-masing |
| N-AC1 | Angka N (8 menit) | ditampilkan | harus berlabel asumsi/OPEN-QUESTION (Q-UX1) — bukan angka final |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
