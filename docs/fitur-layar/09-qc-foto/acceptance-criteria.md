# Acceptance Criteria (Final-State) — Layar 09 — QC foto

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Foto JPEG 2.5 MB talam nasi+ayam+sayur, idempotency-key: abc-1 | POST diulang 2x key sama | respons 1: 201; ulangan: 200 dengan id sama; baris DB tidak duplikat |
| AC-2 | File 9 MB | upload | 413 body `{"detail":"max_size_8_mb"}` (kontrak: detail, bukan error) |
| AC-3 | File BMP / HEIC korup | upload | 415 `{"detail":"allowed: jpeg|png|heic"}` |
| AC-4 | Foto blur | kirim | tidak ada panggilan model (vision.calls==0); chip WARN + alasan 'blur' + panduan konkret |
| AC-5 | Foto valid | verdict tampil | strip advisory tampil verbatim; confidence + evidence + model + prompt_version tampil |
| AC-6 | API tidak dikonfigurasi | layar dibuka | mode simulasi 900 ms; chip 'Mode simulasi' terlihat; tidak ada fetch ke server |
| AC-7 | Tanpa evidence (AI gagal/tanpa evidence) | respons | gate = needs_review; chip 'Perlu verifikasi'; bukan angka palsu |
| N-AC1 | Foto mengandung wajah siswa | dikirim | P4: frame difokuskan ke talam/dapur, bukan wajah; retensi 30 hari |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
