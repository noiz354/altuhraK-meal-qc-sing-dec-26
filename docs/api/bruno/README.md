# Bruno — Koleksi Meal QC API

Koleksi ini **dibuat otomatis** dari `docs/api/openapi.yaml`. Jangan edit file `.bru` manual —
perubahan akan hilang saat regenerate dan hook akan menolaknya.

## Pakai

1. Buka Bruno → **Open Collection** → pilih folder `docs/api/bruno/meal-qc`.
2. Pilih environment **local** (`environments/local.bru`).
3. Isi `apiKey` dengan nilai `QC_API_KEY` (dev: `dev-admin-token`).
4. Jalankan `GET /v1/health` lebih dulu — status `planned` berarti endpoint belum ada di kode.

## Variabel

| Variabel | Default | Dipakai |
|---|---|---|
| `baseUrl` | `http://localhost:8000` | semua |
| `apiKey` | `dev-admin-token` | header `X-Api-Key` |
| `batchId` | `b-2026-11-27-01` | semua endpoint anak batch |
| `cameraId` | `cctv1` | `/v1/qc/live/*` |
| `incidentId` | `inc-1` | ACK insiden |
| `idempotencyKey` | UUID tetap | unggah bukti, transisi |
| `webhookSecret` | **secret, tidak di-commit** | tanda tangan webhook |

## Status per request

Setiap `.bru` memuat `docs { Status implementasi: **...** }` yang diambil dari `x-status` di spec.

- `implemented` — ada di `kitchen-qc/app/api.py`, bisa dijalankan sekarang (saat ini **hanya**
  `POST /v1/qc/photos`).
- `planned` — kontrak disepakati, endpoint belum ada. Bruno akan mengembalikan `404`.

## Regenerate

```bash
python3 scripts/gen_bruno.py
python3 scripts/check_api_contract.py --bru
```

Kalau `check` gagal dengan pesan *"koleksi Bruno berbeda dari spec"*, berarti ada yang mengedit
`.bru` manual atau spec berubah tanpa regenerate. Jalankan generator, lalu commit.

## Webhook

`POST /v1/webhooks/coldchain` butuh `X-Signature: sha256=<hex>` atas **raw body** dan
`X-Timestamp`. Bruno tidak menghitung HMAC otomatis; pakai pre-request script atau kirim manual:

```bash
python3 -c "
import sys; sys.path.insert(0,'kitchen-qc')
from app import security
sig, ts = security.sign('$WEBHOOK_SECRET', b'{\"batch_id\":\"b-1\",\"suhu_c\":4.5,\"ts\":\"2026-11-27T05:00:00+07:00\"}')
print(f'X-Signature: {sig}'); print(f'X-Timestamp: {ts}')"
```
