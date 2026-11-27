# Acceptance Criteria (Final-State) — Layar 07 — Antrean sinkron

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | 3 bukti menunggu, sinyal kembali | klik Sinkron semua | tiap baris jadi SINKRON satu per satu; badge berkurang; aria-live mengumumkan jumlah |
| AC-2 | 2 bukti menunggu | tampil di layar | badge: '2 menunggu'; daftar baris ada; tombol Sinkron semua aktif |
| AC-3 | Semua synced | layar dibuka | empty state: 'Semua bukti sudah terkirim'; chip 'Sinkron selesai' |
| AC-4 | Satu baris GAGAL | klik Coba lagi | retry 1 -> GAGAL permanen setelah 2x; tombol per baris tetap ada |
| AC-5 | Reload di tengah antrean | reload | antrean utuh (localStorage/IndexedDB) |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
