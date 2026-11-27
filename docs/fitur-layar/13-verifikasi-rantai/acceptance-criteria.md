# Acceptance Criteria (Final-State) — Layar 13 — Verifikasi rantai

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Rantai utuh 8 baris dimuat | klik Verifikasi ulang | chip PASS 'Rantai utuh (8 baris)'; jumlah baris diperiksa tampil |
| AC-2 | Rantai putus baris 5 | klik Verifikasi ulang | chip FAIL 'Rantai terputus di baris <id>'; baris 5 ditandai di tabel |
| AC-3 | Judul layar dibaca | — | judul memuat teks 'mendeteksi, bukan tamper-proof' (tidak ada klaim tamper-proof) |
| N-AC1 | Satu baris diubah manual | verifikasi | terdeteksi sebagai putus pada baris itu — hash chain mendeteksi, bukan mencegah |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
