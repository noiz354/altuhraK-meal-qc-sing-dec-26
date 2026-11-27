# Acceptance Criteria (Final-State) — Layar 44 — Labs Face recognition server

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Layar dibuka | — | chip 'LOCKED · P4' tampil; hint penolakan tampil verbatim |
| AC-2 | Inspeksi switch | DOM | tidak ada `<input type=checkbox data-flag-toggle>` untuk kunci ini |
| AC-3 | User mencoba mengaktifkan | — | tidak ada jalan: flag tidak ada di FLAG_DEFAULTS; chip selalu LOCKED |
| N-AC1 | Face recognition server diaktifkan | — | DILARANG — P4 (00-CONSTITUTION.md): wajah/biometrik siswa dilarang; face recognition di server dilarang (ADR-0007) |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
