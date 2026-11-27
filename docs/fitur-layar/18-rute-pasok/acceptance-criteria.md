# Acceptance Criteria (Final-State) — Layar 18 — Rute pasok

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Supplier dipilih + 2 checkbox sekolah dicentang | klik Simpan rute | chip 'Rute tersimpan' muncul; audit +1; rute berisi kedua sekolah |
| AC-2 | Tidak ada sekolah dicentang | klik Simpan rute | toast 'Pilih minimal 1 sekolah'; tidak ada audit |
| AC-3 | Ganti supplier | select diubah | daftar sekolah diperbarui mengikuti supplier baru |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
