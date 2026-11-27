# Acceptance Criteria (Final-State) — Layar 19 — Jadwal mingguan

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Hari=Senin (kosong), menu='Nasi ayam', porsi=310 | klik Jadwalkan | baris Senin terisi: Nasi ayam, 310, status 'terjadwal'; audit +1 |
| AC-2 | Tabel 7 hari | layar dibuka | 3 hari terisi; 4 hari kosong benar-benar kosong (empty state, bukan '0'); baseline menu tampil |
| AC-3 | Porsi kosong | klik Jadwalkan | toast error; tidak ada baris baru |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
