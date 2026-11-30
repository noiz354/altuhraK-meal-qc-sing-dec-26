# Acceptance Criteria (Final-State) — Layar 03 — Keputusan menu

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | 2 usulan menu dengan sisa7 terisi | layar dibuka | bar chart menampilkan rata-rata sisa 7 hari per menu terurut menurun; setiap batang punya label nilai |
| AC-2 | User memilih Menu A | klik checklist | radio terpilih; sheet konfirmasi tampil 'Tetapkan rencana?' dengan hint advisory |
| AC-3 | Sheet konfirmasi terbuka | klik 'Ya, tetapkan' | `S.menuRencana` tersimpan; chip muncul; audit +1 'Keputusan menu ditetapkan: ...' |
| AC-4 | Backend kembalikan 10 menu (day 1-10) | validasi | setiap `gizi.kalori_kkal` 550-650; protein >= 20 g; biaya <= Rp 15000; nol bahan 'kacang' (case-insensitive substring) |
| AC-5 | (Riwayat: DB bahan D4 kosong → `basis:'estimasi'` + label `OPEN-QUESTION (D4)`; sejak RESOLVED 2026-11-30 berlaku basis hitung dari CSV resmi — celah hanya bila item tidak punya padanan TKPI, tampil "tidak lengkap") |
| N-AC1 | Angka gizi detail | menu dikonfirmasi | tampil sebagai hitung dari CSV resmi (D4 RESOLVED); tetap tidak boleh diklaim pasti di luar rentang validasi |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
