# Acceptance Criteria (Final-State) — Layar 08 — Pantangan siswa

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | `siswa_ref: A7F2`, kategori alergi | klik Tambah | baris tampil dengan chip FAIL-soft (bukan merah penuh); tidak ada field nama di DOM |
| AC-2 | Kategori alergi tersimpan | dibaca user | catatan 'Wajib dicek sebelum distribusi' tampil pada baris tersebut |
| AC-3 | Tabel kosong | layar dibuka | empty state 'Belum ada pantangan.' |
| AC-4 | siswa_ref invalid (mis. kosong) | klik Tambah | toast 'Isi siswa_ref 4–6 karakter'; tidak ada baris baru; audit tidak bertambah |
| N-AC1 | SELURUHH LAYAR | inspeksi DOM | tidak ada input dengan label nama/nama siswa (P4) |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
