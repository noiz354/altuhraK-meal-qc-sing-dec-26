# Acceptance Criteria (Final-State) — Layar 01 — Audit sisa Q1–Q4

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Batch dengan sisa Q1=249, Q2=215, Q3=168, Q4=86 (total 718) dan confidence >= ambang | layar dibuka | 4 kuadran tampil dengan persentase mono; tombol 'Tandai perlu revisi' aktif dan 44 px |
| AC-2 | Confidence < ambang | layar dibuka | chip 'Perlu verifikasi' tampil DAN tombol aksi tetap aktif dengan konfirmasi tambahan — keputusan di manusia |
| AC-3 | Sheet terbuka | klik 'Ya, tandai revisi' | `S.revisi=true`; chip muncul; audit +1; KPI pending turun 3->2; toast 2.5 dtk |
| AC-4 | Sheet terbuka | klik Batal/Esc/scrim | audit TIDAK bertambah; `S.revisi` tetap false |
| AC-5 | Owner klik kuadran Q2 | klik terjadi | baris detail: 'Q2 dipilih — 81% habis...'; Q2 aria-checked=true, lainnya false |
| AC-6 | Owner klik Tinjau keputusan | klik terjadi | sheet: kicker 'Rekomendasi AI 0.72 · advisory', 3 opsi radio, teks advisory tampil verbatim di bawah sheet |
| AC-7 | Sheet keputusan terbuka | klik konfirmasi | markDecisionDone: tombol jadi 'Tercatat' + disabled; KPI -1; audit +1 |
| AC-8 | Batch kosong | layar dibuka | empty state 'Belum ada batch hari ini' + 1 aksi utama |
| AC-9 | Chart tanpa JS | #trend dirender | fallback teks tampil: 'Q1 94% · Q2 81% · Q3 58% · Q4 31% (21–27 Nov)' |
| AC-10 | Lebar 390 px | layar dimuat | tidak ada overflow horizontal; CTA full-width; judul alert tidak terpotong |
| N-AC1 | Sisa Q4 rendah | dibaca user | tidak ada kalimat 'siswa tidak suka lauk ini' sebagai fakta — hanya 'Sisa tinggi bukan bukti selera' |
| N-AC2 | Data simulasi | semua KPI | semua KPI punya chip 'Mode simulasi' |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
