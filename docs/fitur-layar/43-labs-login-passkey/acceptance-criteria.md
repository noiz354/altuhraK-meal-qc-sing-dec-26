# Acceptance Criteria (Final-State) — Layar 43 — Labs Login passkey

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Flag ON | layar dibuka | kartu tampil + badge 'Siap' + tombol unlock |
| AC-2 | Klik Coba unlock | klik terjadi | teks 'Membuka kunci…' tampil; setelah 900 ms 'Terbuka (simulasi 0,9 dtk).' |
| AC-3 | Template biometrik | inspeksi | tidak ada unggahan template ke server; simulasi tanpa WebAuthn nyata |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
