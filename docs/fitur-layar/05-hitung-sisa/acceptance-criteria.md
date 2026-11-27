# Acceptance Criteria (Final-State) — Layar 05 — Hitung sisa

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Q1=25, Q2=10, Q3=0, Q4=40 | Simpan lengkap | total = 75%; tiap nilai tersimpan terpisah (bukan rata-rata) |
| AC-2 | Hanya 1 kuadran terisi | Simpan parsial | chip 'Sampel < 4' tampil; simpan tetap boleh; pesan 'parsial disimpan' |
| AC-3 | Semua kosong | layar dibuka | tombol Simpan lengkap disabled dengan alasan terlihat; Simpan parsial juga disabled (tidak ada data) |
| AC-4 | Reload halaman | setelah simpan | nilai tetap tampil (localStorage) |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
