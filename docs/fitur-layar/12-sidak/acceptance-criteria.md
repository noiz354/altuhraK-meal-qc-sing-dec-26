# Acceptance Criteria (Final-State) — Layar 12 — Sidak

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | User memilih SDN 05 | klik radio SDN 05 | alasan tampil: 'SDN 05 dipilih karena Q4 di bawah 35% tiga hari berturut.' |
| AC-2 | User memilih SDN 02 | klik radio SDN 02 | alasan: 'SDN 02 dipilih karena skor konsisten tinggi 14 hari.' |
| AC-3 | Checklist 8 poin | klik Tutup inspeksi | chip 'Inspeksi ditutup' muncul; audit +1 |
| AC-4 | User tutup sebelum checklist penuh | klik Tutup | tetap ditutup; tidak ada validasi blokir (inspeksi parsial boleh) |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
