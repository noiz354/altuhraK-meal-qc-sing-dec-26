# Acceptance Criteria (Final-State) — Layar 16 — Pendaftaran SPPG

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Nama=SPPG Kebayoran, alamat diisi, kapasitas=500 | klik Daftarkan | chip 'Status: terdaftar' muncul; audit +1; SPPG baru tersedia di select layar 17 |
| AC-2 | Kapasitas kosong | klik Daftarkan | toast 'Isi kapasitas'; tidak ada chip; audit tidak bertambah |
| AC-3 | Reload | setelah daftar | status terdaftar tetap (localStorage) |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
