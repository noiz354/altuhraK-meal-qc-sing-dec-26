# Acceptance Criteria (Final-State) — Layar 21 — Dasar keputusan

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Layar dibuka | — | dua kolom tampil; Menu A memuat 'Keluhan: lauk asin'; Menu B kosong di baris keluhan (benar: tidak ada keluhan terkait) |
| AC-2 | Angka sisa 7 hari | dibaca | mono, urut waktu; tidak ada kolom biaya yang kosong |
| N-AC1 | Keputusan diambil dari layar ini | — | tidak ada tombol keputusan di layar ini — keputusan di layar 03 |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
