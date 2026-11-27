# Acceptance Criteria (Final-State) — Layar 06 — Balikin ompreng

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Diterima 118, dibalikin 115 | klik Serahkan balik | banner: 'Selisih 3 ompreng'; status bisa ditutup; audit +1 |
| AC-2 | Diterima 118, dibalikin 118 | klik Serahkan balik | tidak ada banner WARN; langsung ditutup; audit +1 |
| AC-3 | Selisih > 0 | akibat terlihat | chip 'Temuan: selisih tercatat' tampil — selisih adalah temuan, bukan error input |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
