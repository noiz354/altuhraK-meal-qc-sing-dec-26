# Acceptance Criteria (Final-State) — Layar 33 — Labs Pencairan supplier

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Flag ON | layar dibuka | kartu saldo + tombol tampil; label 'Eksperimen · data simulasi' |
| AC-2 | Klik Cairkan | klik terjadi | toast 'Pencairan simulasi · tidak ada uang berpindah'; saldo tetap |
| N-AC1 | Payout diklaim nyata | — | dilarang — tidak ada transfer (CUT per PETA-INSPIRASI Tier D) |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
