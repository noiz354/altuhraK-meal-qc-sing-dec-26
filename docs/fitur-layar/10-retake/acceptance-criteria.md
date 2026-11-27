# Acceptance Criteria (Final-State) — Layar 10 — Retake

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Alasan blur dipilih | layar dibuka | panduan teks persis: 'blur -> Dekatkan kamera 30 cm, kunci fokus ke sisa makanan...' |
| AC-2 | Alasan gelap dipilih | layar dibuka | panduan: 'gelap -> Dekatkan sumber cahaya, hindari backlight...' (satu tindakan) |
| AC-3 | Tombol Ambil ulang | diklik | kembali ke layar 09 dengan konteks batch sama; tidak ada panggilan model |
| N-AC1 | Panduan umum ('foto ulang dengan baik') | ditampilkan | dilarang — harus satu tindakan konkret per alasan |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
