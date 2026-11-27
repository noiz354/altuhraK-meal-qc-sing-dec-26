# Acceptance Criteria (Final-State) — Layar 41 — Labs Voice note

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Klik Buka perekam | sheet terbuka | timer 0:00; tombol Simpan disabled; teks 'Belum ada rekaman...' |
| AC-2 | Klik Mulai rekam | timer berjalan | angka detik naik tiap 1 dtk; tombol Mulai disabled, teks 'Merekam…' |
| AC-3 | Klik Simpan ke antrean (tanpa API) | klik terjadi | antrean +1 'Voice note simulasi' (Menunggu sinkron); audit +1; toast 'Voice note masuk antrean lokal'; sheet tutup |
| AC-4 | API terkonfigurasi + flag ON + audio nyata, POST berhasil | kirim | teks menjadi 'F03 nyata: <kategori> · gate <gate> · transkrip: ...'; audit +1 'F03 nyata: kategori ...' |
| AC-5 | POST gagal (413/415/422/502) | kirim | teks: 'Gagal nyata — <code> (antrean lokal tersimpan)'; antrean tetap ada |
| AC-6 | Izin mikrofon ditolak | klik Mulai | teks: 'mikrofon tidak tersedia/ditolak'; tetap timer simulasi |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
