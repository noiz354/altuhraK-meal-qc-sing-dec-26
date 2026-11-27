# Acceptance Criteria (Final-State) — Layar 40 — Labs Live pantau dapur

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Flag ON | layar dibuka | 2 baris rung tampil + kartu D05 + tombol live/analisis |
| AC-2 | Teks pemantauan | dibaca | ada kalimat 'Pemantauan — bukan bukti QC' + 'monitoring_only' |
| N-AC1 | Frame dipakai sebagai bukti QC | — | dilarang — F11 mengangkut frame saja; verdict dari frame diblokir (golden 6/15 gagal) |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
