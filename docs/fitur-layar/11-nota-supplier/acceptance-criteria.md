# Acceptance Criteria (Final-State) — Layar 11 — Nota supplier

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Nota dengan 5 baris | klik Simpan koreksi | tabel tampil 5 baris; tiap baris punya tombol Koreksi; total terhitung otomatis |
| AC-2 | Satu field confidence rendah | layar dibuka | field diberi label 'Perlu dicek'; total berchip 'belum final' |
| AC-3 | User koreksi 1 baris | klik Simpan koreksi | audit +1; baris tersimpan; total terupdate |
| N-AC1 | Total dihitung OCR | tampil sebelum konfirmasi | tidak boleh dianggap final — chip 'belum final' wajib tampil |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
