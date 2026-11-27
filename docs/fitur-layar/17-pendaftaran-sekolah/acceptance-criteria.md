# Acceptance Criteria (Final-State) — Layar 17 — Pendaftaran sekolah

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Nama=SDN 09 Remote, SPPG dipilih, kuota=180 | klik Daftarkan | chip 'Status: terdaftar' muncul; audit +1; sekolah baru muncul di layar 18 |
| AC-2 | Select SPPG | dibuka | semua SPPG yang sudah mendaftar tampil (setidaknya 1 dari DEMO.sppg) |
| AC-3 | Kuota kosong | klik Daftarkan | toast error; tidak tersimpan |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
