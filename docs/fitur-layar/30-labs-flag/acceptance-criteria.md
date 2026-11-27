# Acceptance Criteria (Final-State) — Layar 30 — Labs & flag

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Layar dibuka pertama kali | — | 13 switch semua OFF; chip OFF; demo hidden |
| AC-2 | Toggle kitchen_cup di-ON | change | localStorage flags={kitchen_cup:true}; demo layar 31 tampil; chip 'ON'; toast 'Eksperimen aktif · data simulasi'; audit +1 |
| AC-3 | Toggle di-OFF kembali | change | demo hidden lagi; chip 'OFF'; audit +1 |
| AC-4 | Reset demo diklik | — | semua flag OFF; localStorage dihapus; reload ke default |
| AC-5 | Kartu 44/45 | layar dibuka | chip 'LOCKED' merah; tidak ada switch; tidak ada demo yang bisa diaktifkan |
| N-AC1 | Demo Lab ON | tampil di user | semua demo Lab wajib berlabel 'Eksperimen · data simulasi' (chip warn) |
| N-AC2 | Toggle flag | diklik | tidak ada request jaringan yang dibuat (prototipe statis, localStorage saja) |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
