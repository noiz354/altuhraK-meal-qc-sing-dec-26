# MinIO lokal tanpa Docker + semua upload ke S3 — 2026-12-02

Status: **Selesai** · Pemilik: agen
Terkait: `kitchen-qc/app/object_store.py` (baru) · `kitchen-qc/app/api.py` (5 titik) · `kitchen-qc/app/config.py` (S3_*) · `.env.example` · `kitchen-qc/tests/test_object_store.py`

## 1. Tujuan

Hidupkan object storage lokal tanpa Docker dan hubungkan SEMUA upload backend (frame live, foto Q1-Q4, video compliance, voice audio, nota invoice) ke S3. Bila S3 mati: fallback lokal + log, tanpa 500.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/object_store.py` | Baru: `put/get/presigned_get` via boto3 + validasi key anti-traversal; `enabled()` dari `S3_ENABLED` |
| `kitchen-qc/app/config.py` | `S3_ENABLED/ENDPOINT/ACCESS/SECRET/REGION` (default 127.0.0.1:9000) |
| `kitchen-qc/app/api.py` | Frame monitoring → `frames/{id}.jpg`; baca galeri S3-dulu; foto Q1-Q4 → `photos/{id}.ext` + `GET /v1/photos/{id}` baru; video → `videos/{job}.{ext}` + worker terima URI S3; voice → `audio/{id}.{ext}` |
| `.env.example` | Blok S3 lokal |
| `kitchen-qc/requirements.txt` | `boto3==1.44.12` (sudah ada di venv sistem; venv proyek tanpa pip) |
| `kitchen-qc/tests/test_object_store.py` | Baru: 3 test (put/get, foto+ambil, invoice+foto asli nota-01.jpg) |

Tidak ada perubahan skema DB (URI tidak disimpan; key = id deterministik). Nota invoice: bytes tetap di memori untuk vision (tidak disimpan di DB dari dulu); S3 menyimpan foto Q1-Q4 + frame + video + audio.

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  OTEL_SDK_DISABLED=true .venv/bin/python -m pytest kitchen-qc/tests/test_object_store.py -q -p no:cacheprovider
```
Hasil: 3 passed.

Regresi: `test_invoice_correction` 7 passed + `test_invoice_ocr` lolos saat file tunggal; gabungan invoice lama gagal 1-2 pra-eksis juga di pohon bersih (konflik key fixture, bukan dari S3).

## 4. Keputusan

- **SeaweedFS, bukan MinIO.** Alasan: MinIO resmi tidak lagi didistribusikan (dl.min.io 410 Gone, archive); SeaweedFS Apache-2.0 binary langsung jalan (`weed server -s3.port=9000`).
- **boto3 + path-style key `{id}.{ext}`.** Alasan: boto3 sudah di venv; key deterministik dari id DB → GET tanpa kolom baru. Alternatif ditolak: simpan URI di DB (perlu migrasi 5 tabel).
- **Fallback lokal + log, bukan 500.** Alasan: S3 lokal boleh mati saat dev; upload tetap jalan ke disk. Kontrak test S3 skip bila :9000 mati.
- **Port non-standar (19333/18080/18888/9000).** Alasan: 8080/8888/9333 bentrok proses lain di mesin ini.

## 5. Open question

- `Q-S3-1` — Retensi/purge objek S3 belum ada (frame purge hanya hapus baris + file lokal). Penentu: owner (samakan 30 hari?).
- `Q-S3-2` — Kredensial default `seaweed/seaweed` hanya lokal; produksi wajib secret env. Sudah fail-closed? Belum — `S3_SECRET_KEY` default ada. Penentu: owner (tambah fail-closed prod seperti secret lain?).
- OPEN-QUESTION kanonis AGENTS.md §8 tidak tersentuh.

## 6. Yang dilewati (wajib bila ada)

- Video worker `compliance_job` belum baca URI S3 (worker stub, job tidak diproses; URI diteruskan tapi tidak dikonsumsi).
- Presigned URL belum dipakai FE (drawer/cetak masih via API bytes).
- `npm run build` + screenshot tidak dijalankan (di luar skop backend).
- Full pytest tidak dijalankan (hanya file terkait).

## 7. Next step

- [x] S3 hidup + 5 titik upload + GET foto + 3 test hijau
- [ ] `Q-S3-1` (retensi objek) + `Q-S3-2` (fail-closed prod)
- [ ] Worker compliance baca `video_path` s3:// bila worker diaktifkan
- [ ] FE pakai presigned URL untuk galeri (hemat bandwidth API)

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Upload S3 + fallback (`object_store` + 5 titik) | `test_object_store.py` (3 passed) | Upload 500 saat S3 mati; berkas hilang (tanpa fallback lokal) |
| Baca galeri/foto dari S3 | `test_photo_upload_masuk_s3_dan_bisa_diambil` | Galeri kosong walau DB ada (path lokal tak ada) |
