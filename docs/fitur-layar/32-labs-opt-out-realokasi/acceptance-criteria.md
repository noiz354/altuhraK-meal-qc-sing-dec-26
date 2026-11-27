# Acceptance Criteria (Final-State) — Layar 32 — Labs Opt-out & realokasi

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Flag ON, 1 checkbox dicentang | klik Simpan | '1 realokasi (12 porsi) tercatat (simulasi). Butuh keputusan dinas (D6).' |
| AC-2 | Tidak ada yang dicentang | klik Simpan | 'Pilih minimal 1 realokasi.' |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
