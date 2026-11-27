# Acceptance Criteria (Final-State) — Layar 22 — Pengalihan berlebih

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Pilih Yayasan Al-Hikmah | klik Alihkan | chip konfirmasi muncul; audit +1 ('Alihkan ke Yayasan Al-Hikmah') |
| AC-2 | Teks syarat | layar dibuka | banner syarat selalu tampil: 'wajib verifikasi suhu + kondisi fisik' |
| N-AC1 | Sisa piring diklaim layak donasi | — | dilarang — harus ada verifikasi suhu + kondisi fisik dulu (foodBank.syarat) |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
