# Uji S3: Funnel publik, multipart 498 MiB, dan presigned URL — 2026-12-02

Status: **Selesai diuji** · Pemilik: coding-agent
Terkait: `2-12-26-deployment-plan/README.md` · `docs/adr/0017-tailnet-s3-tujuan-berbeda.md` · `kitchen-qc/app/object_store.py`

## 1. Tujuan

Memverifikasi apakah S3 SeaweedFS di VPS `mabaryx` dapat dipakai melalui Funnel publik dari mesin dev, termasuk akses anonim, operasi bertanda tangan dengan boto3 dan AWS CLI, multipart lebih dari 200 MiB, presigned URL, serta pemulihan unduhan dengan HTTP Range. Tujuan pengguna: punya bukti yang dapat dipakai sebelum backend Meal QC diarahkan ke S3 terdistribusi.

Semua kredensial diambil sementara dari VPS melalui SSH/SCP lalu dihapus dari disk lokal. Nilai access key, secret key, token, isi `s3.json`, dan URL presigned tidak dicatat dalam dokumen ini.

## 2. Perubahan

Dokumen ini hanya mencatat pengujian. Tidak ada perubahan kode aplikasi.

| File | Perubahan |
|---|---|
| `docs/work/2026-12-02-s3-funnel-multipart-presigned.md` | Work log bukti pengujian S3 Funnel, multipart, presigned URL, dan Range/resume |
| `2-12-26-deployment-plan/README.md` | Menggunakan deployment plan yang sudah ada sebagai konteks topologi |
| `docs/adr/0017-tailnet-s3-tujuan-berbeda.md` | ADR konteks tailnet berbeda, sudah ada sebelum pengujian ini |

Objek uji di bucket `stream` yang dibuat selama pengujian telah dihapus setelah bukti diperoleh:

| Key | Hasil akhir |
|---|---|
| `deployment-test/openclaw-agent-objective-498m.mp4` | Dihapus; `HEAD` berikutnya 404 |
| `deployment-test/presigned-put-get-2026-12-02.txt` | Dihapus |
| `uji-aws-retry-2026-12-02.txt` | Dihapus lewat boto3 |
| `uji-publik-retry-2026-12-02.txt` | Dihapus |

## 3. Bukti

### 3.1 Konteks akses

Mesin dev menggunakan Tailscale dengan IP `100.101.185.53`. VPS S3 adalah `100.91.55.104` dengan hostname Tailscale `mabaryx.tailb712eb.ts.net`.

Perintah akses server yang berhasil:

```bash
ssh vps-96 "echo ssh-ok && hostname"
# ssh-ok
# mabaryx

scp vps-96:/root/minio/config/s3.json /tmp/opencode/s3.json
chmod 600 /tmp/opencode/s3.json
```

Jalur langsung tailnet tetap tidak terjangkau dari mesin dev:

```text
ssh root@100.91.55.104 : Connection timed out
tailscale status       : tidak ada peer mabaryx
```

Ini sesuai ADR-0017: kedua sisi berada pada tailnet berbeda. Funnel adalah satu-satunya jalur dari mesin dev ke S3 `mabaryx` yang terverifikasi hidup.

### 3.2 Perlindungan anonim

Endpoint publik:

```text
https://mabaryx.tailb712eb.ts.net:8443/s3
```

Hasil:

```text
ANON_LIST status=403 code=AccessDenied
```

Artinya akses anonim ditolak. Ini perilaku yang benar untuk S3 ber-kredensial.

### 3.3 Operasi kecil bertanda tangan

Boto3:

```text
SIGNED_LIST status=200 buckets=['cli-test', 'stream']
PUT status=200 bytes=28
GET status=200 bytes=28 byte_sama=True
HEAD status=200 bytes=28
DELETE status=204 objek_uji_dihapus=true
```

SHA-256 put/get sama:

```text
5b1bbd3dd0fca2aa7836519df1202046e98ba307099b9a648587425099a4e680
```

Presigned objek kecil:

```text
PRESIGNED_PUT status=200 bytes=34
PRESIGNED_GET_SMALL status=200 bytes=34 byte_sama=True
PRESIGNED_SMALL_DELETE status=ok
```

### 3.4 Perbedaan boto3 dan AWS CLI

AWS CLI berhasil melakukan `ListBuckets` dan `PUT`, tetapi putaran terakhir menghasilkan:

```text
upload: uji-aws.txt to s3://stream/uji-aws-retry-2026-12-02.txt
GetObject: SignatureDoesNotMatch: signature mismatch (public path)
DeleteObject: SignatureDoesNotMatch: signature mismatch (public path)
```

Boto3 pada host, bucket, dan endpoint yang sama berhasil melakukan `GET`, `HEAD`, dan `DELETE`. AWS CLI karena itu belum dapat dinyatakan kompatibel penuh melalui Funnel. Perbedaan ini dicatat sebagai keterbatasan proxy/kompatibilitas, bukan sebagai kegagalan SeaweedFS untuk boto3.

### 3.5 Multipart 498 MiB

Sumber yang dipilih dari `/mnt/d/Downloads`:

```text
/mnt/d/Downloads/OpenClaw - Agent Objective.mp4
bytes    = 521686090
SHA-256  = 7546620ff06056042ab0d3757ab947841d3292e66d740f2b8452bb227d278a3c
```

Konfigurasi boto3 transfer:

```text
multipart_threshold = 16 MiB
multipart_chunksize  = 16 MiB
max_concurrency      = 4
```

Hasil:

```text
MULTIPART_OK elapsed_s=229.2
HEAD bytes=521686090 matches_local=True
ETag="3727e04b47112be666db376ae279d9a8-32"
```

Boto3 `download_file` penuh:

```text
BOTO3_DOWNLOAD_OK
SHA-256 unduhan = 7546620ff06056042ab0d3757ab947841d3292e66d740f2b8452bb227d278a3c
```

Artinya multipart lebih dari 200 MiB bekerja ujung-ke-ujung dengan hash yang sama.

### 3.6 Presigned GET besar dan Range/resume

Satu presigned GET kontinu untuk file 521.686.090 byte:

```text
PRESIGNED_GET_LARGE status=200
diterima = 63406080 byte
elapsed = 134,9 detik
```

Streaming berhenti sebelum selesai. Objek remote tidak rusak. Ini dibuktikan oleh Range:

```text
BOTO3_RANGE awal                bytes=1048576 same=True
BOTO3_RANGE sekitar-truncate    bytes=8388608 same=True
BOTO3_RANGE akhir               bytes=1048576 same=True

PRESIGNED_RANGE awal            status=206 bytes=1048576 same=True
PRESIGNED_RANGE sekitar-truncate status=206 bytes=8388608 same=True
PRESIGNED_RANGE akhir           status=206 bytes=1048576 same=True
RESUME_RANGE start=63406080 bytes=8388608 same=True
```

Kesimpulan terukur: satu presigned GET kontinu tidak andal untuk file 498 MiB pada jalur ini; Range/resume dan boto3 multipart download bekerja dan cocok dengan hash sumber.

## 4. Keputusan

1. **Multipart boto3 dinyatakan lulus di atas 200 MiB.** Bukti: 521.686.090 byte, 229,2 detik, ukuran remote cocok, unduhan penuh SHA-256 sama.
2. **Presigned URL untuk objek kecil dinyatakan lulus.** Bukti: PUT 200, GET 200 byte sama.
3. **Presigned GET kontinu untuk objek besar belum dinyatakan andal.** Satu run berhenti pada 63.406.080 byte. Penyebab belum dipilah antara Funnel, signing proxy, dan jaringan.
4. **Jalur cadangan untuk unduh besar adalah boto3 `download_file` dan HTTP Range/resume.** Keduanya terbukti byte-identik.
5. **Kompatibilitas Funnel belum umum untuk seluruh klien S3.** boto3 lulus untuk operasi yang diuji; AWS CLI masih `SignatureDoesNotMatch` pada GET/DELETE publik.
6. **Backend belum otomatis diarahkan ke Funnel.** Keputusan deploy harus dibuat terpisah setelah kompatibilitas klien dan perilaku unduhan kontinu ditetapkan.

## 5. Open question

- `Q-S3-FUNNEL-1` — Mengapa AWS CLI `GetObject`/`DeleteObject` melalui Funnel menghasilkan `SignatureDoesNotMatch (public path)` sementara boto3 lulus? Dampak: kompatibilitas tooling belum umum.
- `Q-S3-FUNNEL-2` — Apakah batas sekitar 60 MiB pada presigned GET kontinu berasal dari Funnel, signing proxy, atau jaringan? Dampak: streaming satu koneksi tidak boleh diandalkan sebelum diketahui.
- `Q-S3-FUNNEL-3` — Apakah backend Meal QC di Google Cloud cukup memakai boto3 multipart/Range untuk semua baca besar, atau memang memerlukan presigned GET kontinu? Dampak: konfigurasi `S3_ENDPOINT_URL` dan pola unduhan worker.

## 6. Yang dilewati

- Objek besar tidak dikirim dari `/mnt/d/Downloads/dev-seed-20260908.zip` yang berukuran 1,7 GiB; file 498 MiB sudah melampaui ambang 200 MiB yang diminta.
- Multipart 1 GiB ke atas belum diuji.
- Uji presigned GET dengan beberapa percobaan berulang belum dilakukan; kesimpulan memakai satu run terputus dan tiga Range yang berhasil. Penyebab 60 MiB belum dibuktikan.
- AWS CLI tidak dibedah lebih jauh daripada menyatakan incompatibilitasnya; root cause canonical request proxy belum diperiksa pada source VPS.
- `verify_docs.py` dan diagram deployment tidak dijalankan dalam tugas pencatatan ini.
- Tidak ada perubahan kode, konfigurasi backend, atau status di `docs/05-TRACEABILITY.md`.
- Tidak ada pengujian S3 melalui jalur privat tailnet dari host Google Cloud karena host tersebut belum dipakai dalam putaran ini.

## 7. Next step

- [ ] Bedah signing proxy untuk AWS CLI `GetObject`/`DeleteObject` (FR terpisah bila dipilih).
- [ ] Ulangi presigned GET besar beberapa kali dan catat titik berhenti untuk membedakan timeout Funnel/proxy dari jaringan.
- [ ] Putuskan pola baca besar backend: boto3 multipart download/Range versus presigned kontinu.
- [ ] Setelah deploy nyata diputuskan, catat pola tersebut sebagai ADR atau update deployment plan.

## 8. Dampak per fitur

| Fitur | Test (nama/perintah eksak) | Dampak bila rusak |
|---|---|---|
| Multipart S3 200 MiB++ | Boto3 `upload_file` 521.686.090 byte → `HEAD` cocok, `download_file` SHA sama | Video/frame besar tidak bisa disimpan atau dipulihkan dari S3 jarak jauh |
| Presigned PUT/GET kecil | Boto3 `generate_presigned_url` PUT/GET → 200 byte sama | Browser/client tidak dapat memakai URL bertanda tangan |
| Presigned GET kontinu besar | Satu `urllib` GET menerima 63.406.080/521.686.090 byte | Streaming unduhan besar berhenti sebelum EOF |
| Range/resume unduhan | Presigned `Range` dari byte 63.406.080 → 206, 8 MiB, SHA sama | Client harus mengunduh ulang dari awal untuk file besar |
| Kompatibilitas Funnel antar-klien | AWS CLI GET/DELETE → `SignatureDoesNotMatch`, boto3 → sukses | Tool operasional dan SDK tidak selalu dapat dipertukarkan melalui proxy |
