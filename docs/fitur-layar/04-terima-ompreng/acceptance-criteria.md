# Acceptance Criteria (Final-State) — Layar 04 — Terima ompreng

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Batch dikirim 310, diterima diisi 278 | klik Konfirmasi | status 'diterima'; selisih -32 tampil sebagai chip WARN; audit +1; antrean +1 'Menunggu sinkron' |
| AC-2 | Tanpa sinyal | klik Konfirmasi | aksi tersimpan lokal; chip 'MENUNGGU SINKRON' muncul < 200 ms |
| AC-3 | Jumlah diterima kosong | klik Konfirmasi | toast 'Isi jumlah diterima'; tidak ada audit baru |
| AC-4 | Pilih batch lain | ganti select | seluruh field (dikirim, diterima, selisih) diperbarui mengikuti batch baru |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
