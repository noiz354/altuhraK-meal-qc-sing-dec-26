# F11 — API Contract (live monitor)

> **Feature ID** F11 · **Dokumen** kontrak wire · **Versi** v1.0 · **Status** Review · **Diperbarui** 2026-11-27
> **Induk** `specs/F11-live-kitchen-monitor.md` · **Arsitektur** `03-ARCHITECTURE-SPEC.md` §4
> **Berlaku untuk** `kitchen-qc/app/api.py` (sekarang 1 endpoint, 74 test)

Dokumen ini adalah kontrak **yang akan dibangun**, bukan yang sudah ada. Bagian yang sudah
berjalan ditandai **ADA**; sisanya **BARU**. Kontrak yang sudah berjalan tidak boleh berubah
bentuknya — hanya boleh bertambah field.

## 1. Aturan umum

| Hal | Nilai |
|---|---|
| Base path | `/v1/qc` |
| Auth | header `X-Api-Key` = `config.QC_API_KEY` (**ADA**, `api.py:35`). Salah/kosong → `401 {"detail":"invalid_api_key"}` |
| Format error | `{"detail":"<kode_snake_case>"}` — konsisten dengan `HTTPException` FastAPI yang dipakai sekarang |
| Content-Type sukses biner | `image/jpeg` / `multipart/x-mixed-replace` |
| Zona waktu | ISO8601 dengan offset (`2026-11-27T04:12:00+07:00`). Tanpa offset → `422 {"detail":"invalid_timestamp"}` |
| Versi kebijakan | header/field `policy_version` = `live-policy-1` |
| Retensi | 30 hari (`LIVE_RETENTION_DAYS`, default 30) — P4 |
| Batas body upload | `MAX_UPLOAD_MB` = 8 (**ADA**), jalur live menambah batas 300 KB |

Catatan keamanan yang berlaku di semua endpoint: **tidak ada** URL kamera yang diterima dari
request. Kamera hanya dari env `QC_CAMERAS`. Ini yang mencegah SSRF.

## 2. `GET /v1/qc/live/policy` — BARU

Mengembalikan tabel rung + aturan anggaran. Klien **wajib** memakai tabel ini; angka tidak
boleh ditanam di klien.

**200**

```json
{
  "policy_version": "live-policy-1",
  "rule": "bytes_max = 0.30 * uplink_Bps * interval_s",
  "min_interval_s": 5,
  "hysteresis": {"down_after_failures": 2, "up_after_successes": 3, "max_step": 1},
  "rungs": [
    {"id": "L4",  "min_kbps": 800, "interval_s": 5,  "long_edge": 960, "quality": 60, "est_bytes": 129874},
    {"id": "L3",  "min_kbps": 256, "interval_s": 10, "long_edge": 640, "quality": 75, "est_bytes": 80326},
    {"id": "L2",  "min_kbps": 128, "interval_s": 20, "long_edge": 640, "quality": 70, "est_bytes": 72334},
    {"id": "L1",  "min_kbps": 64,  "interval_s": 20, "long_edge": 480, "quality": 60, "est_bytes": 33773},
    {"id": "L0a", "min_kbps": 32,  "interval_s": 20, "long_edge": 320, "quality": 55, "est_bytes": 13815},
    {"id": "L0b", "min_kbps": 0,   "interval_s": 0,  "long_edge": 320, "quality": 55, "est_bytes": 13815}
  ]
}
```

`L0b.interval_s = 0` berarti **tidak ada capture otomatis**: klien hanya mengantre dan
mengirim saat uplink ≥ 32 kbps.

**401** `{"detail":"invalid_api_key"}`

## 3. `GET /v1/qc/live/{camera_id}.jpg` — BARU

Proksi **satu** frame dari kamera yang terdaftar di `QC_CAMERAS`. Server yang menghubungi
kamera (bukan browser) karena: browser tidak boleh memegang kredensial kamera, dan kamera di
LAN tidak mengirim header CORS.

**Query**

| Param | Wajib | Nilai | Default |
|---|---|---|---|
| `w` | tidak | 160–1920, kelipatan 16 | tidak diubah |
| `q` | tidak | 40–90 | 70 |

**200** — body JPEG, header:

| Header | Isi |
|---|---|
| `Content-Type` | `image/jpeg` |
| `Cache-Control` | `no-store` |
| `X-Frame-Bytes` | panjang body desimal |
| `X-Frame-Width` / `X-Frame-Height` | dimensi **setelah** resize |
| `X-Camera-Latency-Ms` | durasi `GET` ke kamera, bilangan bulat ≥ 0 |
| `X-Camera-Masked` | `1` bila mask diterapkan, `0` bila tidak |
| `X-Policy-Version` | `live-policy-1` |

**Error**

| Kode | Body | Kapan |
|---|---|---|
| 401 | `invalid_api_key` | header salah |
| 404 | `unknown_camera` | `camera_id` tidak ada di `QC_CAMERAS` |
| 415 | `camera_not_jpeg` | `Content-Type` kamera bukan `image/jpeg` |
| 422 | `invalid_width` | `w` di luar 160–1920 atau bukan kelipatan 16 |
| 503 | `camera_busy` + `Retry-After: 2` | permintaan kedua saat kamera yang sama masih diambil |
| 504 | `camera_timeout` | `GET` ke kamera > `LIVE_CAMERA_TIMEOUT_S` (3 dtk) |
| 502 | `camera_error` | status kamera ≥ 400 atau koneksi ditolak |

```bash
curl -sS -D- -H "X-Api-Key: $QC_API_KEY" \
  "http://localhost:8000/v1/qc/live/cctv1.jpg?w=640" -o frame.jpg
```

```mermaid
sequenceDiagram
  participant B as Browser D05
  participant A as FastAPI
  participant C as CCTV ONVIF
  B->>A: GET /v1/qc/live/cctv1.jpg?w=640
  A->>A: cek X-Api-Key
  A->>A: ambil URL dari QC_CAMERAS (bukan dari request)
  A->>C: GET url snapshot (Digest, timeout 3 dtk)
  C-->>A: image/jpeg 1920x1080
  A->>A: resize ke long edge 640, terapkan mask
  A-->>B: 200 image/jpeg + X-Frame-Bytes + X-Camera-Latency-Ms
  Note over A: tidak ada inferensi di jalur ini
```

## 4. `GET /v1/qc/live/{camera_id}.mjpeg` — BARU (opsional, di balik flag)

Hanya bila kamera **sendiri** menyajikan MJPEG (`Content-Type: multipart/x-mixed-replace`).
Server hanya mem-proksi byte; tidak ada transcode.

**Query wajib:** `rung` = rung aktif klien. Bila `rung` bukan `L4`/`L3` → **409**
`{"detail":"mjpeg_requires_rung_l3"}`.

**200** — `Content-Type: multipart/x-mixed-replace; boundary=frame`; server menutup koneksi
setelah `LIVE_MJPEG_MAX_S` (60 dtk) dan mengirim `X-Closed-Reason: max_duration` pada trailer.

**501** `{"detail":"mjpeg_not_supported"}` bila kamera tidak menyajikan MJPEG.
**404** `unknown_camera` · **401** `invalid_api_key` · **422** `rung_required` bila `rung` tidak dikirim.

Kenapa dibatasi: pada MJPEG 640×480 5 fps ≈ 900 MB/jam. 60 dtk = **15 MB** — cukup untuk satu
pemeriksaan cepat, tidak cukup untuk menggantikan T1.

## 5. `POST /v1/qc/photos` — ADA, ditambah field

Bentuk lama tetap sah: `file` + `X-Api-Key` → 200 dengan `{id, verdict, confidence, gate,
evidence, model, prompt_version, reasons, dhash}` (`api.py:62`). Semua tambahan bersifat
**opsional** sehingga 74 test lama tidak berubah.

**Header**

| Header | Wajib | Aturan |
|---|---|---|
| `X-Api-Key` | ya | sama dengan sekarang |
| `Idempotency-Key` | tidak | 8–64 karakter `[A-Za-z0-9._-]`; TTL 24 jam |

**Form field**

| Field | Wajib | Nilai | Default |
|---|---|---|---|
| `file` | ya | jpeg / png / heic | — |
| `camera_id` | tidak | `[a-z0-9_-]{1,32}`, harus ada di `QC_CAMERAS` bila dikirim | tidak ada (jalur F01 murni) |
| `mode` | tidak | `qc` \| `monitoring` | `qc` |
| `captured_at` | tidak | ISO8601 ber-offset | waktu server |
| `rung` | tidak | `L4`…`L0b` | `L2` |

**200** — body F01 + tiga field baru:

```json
{
  "id": "9f2c…", "frame_id": "3ab1…", "mode": "monitoring", "rung": "L2",
  "verdict": "unassessed", "confidence": 0.0, "gate": "monitoring_only",
  "evidence": [], "model": "precheck", "prompt_version": "f01-v0",
  "reasons": [], "dhash": "1234567890123456"
}
```

Untuk `mode=qc` dengan `camera_id`, field `frame_id` terisi dan `record_id` ditautkan;
`verdict`/`gate`/`evidence` mengikuti F01 apa adanya.

**Error**

| Kode | Body | Kapan |
|---|---|---|
| 401 | `invalid_api_key` | header salah (**ADA**) |
| 413 | `file_too_large` | > 8 MB (**ADA**) / frame live > 300 KB → `frame_too_large` (BARU) |
| 415 | `allowed: jpeg\|png\|heic` | format di luar daftar (**ADA**, dari `precheck`) |
| 422 | `frame_too_small_for_qc` | `mode=qc` + `camera_id` + long edge < 480 atau short edge < 360 |
| 422 | `invalid_mode` | `mode` bukan `qc`/`monitoring` |
| 422 | `unknown_camera` | `camera_id` tidak terdaftar (dipakai juga oleh `.jpg`) |
| 422 | `invalid_timestamp` | `captured_at` tanpa offset / tidak parse |
| 409 | `idempotency_conflict` | key sama, `camera_id` berbeda, dalam 24 jam |
| 429 | `too_frequent` + `Retry-After: <1..4>` | `mode=monitoring` untuk kamera sama < 5 dtk |

`mode=qc` **tidak** di-rate-limit — perilaku F01 tidak boleh berubah.

**Semantik idempotency** (menggantikan drift A2 di `05-TRACEABILITY.md` §5):

- Key yang sama + payload sama (`camera_id`, `mode`) dalam 24 jam → **tidak ada** frame baru,
  **tidak ada** panggilan model baru, respons yang tersimpan dikembalikan (`200`).
- Key yang sama dengan `camera_id` berbeda → `409`.
- Key kedaluwarsa (≥ 24 jam) → diperlakukan sebagai key baru.
- Tanpa `Idempotency-Key` → perilaku sekarang: setiap POST = satu record.

```mermaid
sequenceDiagram
  participant P as HP kru
  participant A as FastAPI
  participant S as SQLite
  participant V as pendekatan lama Vision
  P->>A: POST /v1/qc/photos mode=monitoring Idempotency-Key k-1
  A->>S: SELECT record_id FROM idempotency_keys WHERE key='k-1'
  alt key ada dan < 24 jam
    S-->>A: record_id lama
    A-->>P: 200 body tersimpan (tanpa model, tanpa frame baru)
  else key baru
    A->>A: precheck() + rate limit 5 dtk per kamera
    A->>S: INSERT live_frames + qc_records + idempotency_keys
    alt mode=qc
      A->>V: classify() (wajib pendekatan lama)
      V-->>A: AiResult
    end
    A-->>P: 200 {id, frame_id, gate, …}
  end
```

**Retry klien saat offline:** ulangi POST yang sama (key sama, blob sama). Karena respons
pertama mungkin hilang di jaringan, klien **tidak boleh** membuat key baru setelah timeout —
kalau membuat baru, server menyimpan dua frame dan kuota terbuang.

## 6. `GET /v1/qc/live/frames` — BARU

Daftar metadata frame untuk layar owner. Tidak mengembalikan gambar (gambar diambil lewat
`.jpg` per id pada iterasi berikut; untuk v1 cukup metadata + `record_id`).

**Query:** `camera_id` (opsional), `from`, `to` (ISO8601, wajib berpasangan), `limit`
(default 50, maks 200). Rentang > 31 hari → `422 range_too_wide`.

**200**

```json
{"policy_version": "live-policy-1",
 "items": [{"id": "3ab1…", "camera_id": "cctv1", "mode": "monitoring", "rung": "L2",
            "bytes": 49876, "width": 640, "height": 480, "masked": 1,
            "captured_at": "2026-11-27T05:02:11+07:00",
            "received_at": "2026-11-27T05:02:14+07:00",
            "record_id": null}],
 "next": null}
```

`next` berisi `received_at` kursor bila masih ada baris; `null` bila habis.

## 7. Env yang mengikat kontrak

| Var | Default | Dipakai |
|---|---|---|
| `QC_CAMERAS` | `{}` | JSON: `{"cctv1":{"url":"…","user":"…","pass":"…","source":"onvif_snapshot","mask":[[x,y,w,h]],"mjpeg":false}}` |
| `LIVE_CAMERA_TIMEOUT_S` | `3` | FR-4 |
| `LIVE_FRAME_MAX_KB` | `300` | FR-3 |
| `LIVE_MIN_INTERVAL_S` | `5` | FR-3 (rate limit) |
| `LIVE_MJPEG_MAX_S` | `60` | FR-5 |
| `LIVE_RETENTION_DAYS` | `30` | FR-6 |
| `IDEMPOTENCY_TTL_H` | `24` | §5 |
| `LIVE_ENABLED` | `false` | semua endpoint `/v1/qc/live/*` → `404` bila OFF; `POST /v1/qc/photos` tetap jalan tanpa field live |

Kredensial kamera **hanya** dari env (P2). Log wajib menulis `camera_id`, `bytes`,
`latency_ms`, `event`; **dilarang** menulis URL yang memuat user/pass (redaksi `***`).

## 8. Yang sengaja tidak ada di kontrak

WebSocket, SSE, HLS, RTSP, TURN, endpoint upload chunked, endpoint "subscribe", dan endpoint
analisis antrean. Alasan: ADR-0005 + `docs/research/LIVE-STREAMING.md` §1–§3.
