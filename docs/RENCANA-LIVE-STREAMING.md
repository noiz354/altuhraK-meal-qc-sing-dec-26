# LIVE STREAMING — Penjelasan + Rencana (untuk pemilik produk)

Tanggal: 2026-11-28 · Bahasa: sederhana, level SMA
Sumber: `docs/research/LIVE-STREAMING.md`, `docs/research/LIVE-STREAMING-REPOS.md`, `docs/specs/F11-live-kitchen-monitor.md`, `docs/specs/F11-DATA-PRIVACY.md`

## Berkas referensi yang sudah ada

| # | Berkas | Isi |
|---|---|---|
| 1 | `docs/research/LIVE-STREAMING.md` (152 baris) | Riset T1/T2/T3 + kuota data — **jangan bangun live streaming penuh** |
| 2 | `docs/research/LIVE-STREAMING-REPOS.md` | Daftar repo per tingkat (mstreamer, ZLMediaKit, EasyDarwin, dll) + P1 |
| 3 | `docs/specs/F11-live-kitchen-monitor.md` (186 baris) | Spec resmi F11: T1 adaptif, 7 FR, rung L4–L0b |
| 4 | `docs/specs/F11-DATA-PRIVACY.md` | Retensi 30 hari, tanpa wajah, mask Pillow |
| 5 | `docs/specs/F11-CLIENT-ADAPTATION.md` | Algoritma tangga rung + anggaran kuota |

## Penjelasan sederhana

Bayangkan "live streaming dapur" seperti **cek dapur lewat HP**. Ada 3 tingkat:

| Tingkat | Nama | Analogi | Kuota / bulan | Status di sini |
|---|---|---|---|---|
| **T1** | **Snapshot** (foto tiap 5–20 detik) | HP foto dapur berkala, kayak status WA story | On-demand 20 mnt/hari: **0,36 GB** | **Dipilih** — cocok untuk SPPG |
| **T2** | **HTTP-FLV/stream** | Video terus jalan, kayak YouTube | 44,6 GB — **8x** paket 5 GB | Tunda — kuota jebol |
| **T3** | **WebRTC penuh** | Zoom/Meet kontinu | 139,5 GB — **28x** paket 5 GB | Ditolak |

Angka di atas dari hitungan: 640×480, 60 KB/frame, 5 jam masak/hari, 26 hari/bulan. **T1 pada interval 2 detik bukan T1 yang murah** — itu T3 dengan cara sederhana.

### Kenapa bukan langsung pakai repo GitHub?

- `pikvm/ustreamer` (2.046★): MJPEG-HTTP, ringan, untuk PiKVM — tapi **C + GPL-3.0**, kamera V4L2 bukan RTSP.
- `ZLMediaKit` (17.740★): media server menjembatani RTSP → HLS/WebRTC — berat (C++), berlebihan untuk 1–2 kamera demo.
- **Semua T2/T3 butuh 1 layanan server tambahan** yang harus dijalankan dan dijaga.
- **T1 tidak butuh repo sama sekali**: `setInterval` + `fetch` + `<img src=blob>` cukup.

## Rencana build (urutan kerja)

### Fase 0 — Tanpa kamera nyata (demo 3 menit)

| Langkah | Lakukan | Bukti selesai |
|---|---|---|
| 0.1 | Jalankan `scripts/measure_live_frame_sizes.py --check` — konfirmasi rung L4–L0b masuk anggaran | exit 0 |
| 0.2 | Layar D05 pakai **simulasi**: `_policy()` statis + canvas 4:3 + label "Bukan bukti QC" | 390 px + 1440 px tanpa overflow |
| 0.3 | Flag `live_monitor` OFF default, label "Eksperimen · data simulasi" | toggle ON mengunci kamera virtual |

### Fase 1 — Frame dari HP kru (T1 nyata, tanpa server baru)

| Langkah | Lakukan | Bukti selesai |
|---|---|---|
| 1.1 | `POST /v1/qc/photos` dengan `mode=monitoring` + `Idempotency-Key`; **tidak panggil vision** | test: `vision.calls == 0`, `verdict="unassessed"`, `gate="monitoring_only"` |
| 1.2 | `GET /v1/qc/live/policy` — layani tabel rung (6 baris, `policy_version="live-policy-1"`) | 401 tanpa API key; 200 dengan key |
| 1.3 | Klien pilih rung (`m9_live_ladder.choose_rung`: turun 2 gagal, naik 1 rung per 3 sukses, tidak pernah lompat 2 rung) | `choose_rung(799)="L3"`, `choose_rung(800)="L4"` |
| 1.4 | 429 bila < 5 dtk antar kiriman; 413 bila > 300 KB | `Retry-After`, `frame_too_large` |
| 1.5 | Retensi 30 hari: job harian hapus `live_frames` + berkas + tulis `frame_purged` ke audit | run 2x → run kedua menambah 0 baris audit |

### Fase 2 — Kamera CCTV (butuh env `QC_CAMERAS`)

| Langkah | Lakukan | Bukti selesai |
|---|---|---|
| 2.1 | `GET /v1/qc/live/{camera_id}.jpg` — server menarik JPEG dari URL snapshot (bukan dari request — anti-SSRF) | `Cache-Control: no-store`, `X-Frame-Bytes` persis panjang body |
| 2.2 | Tangani gagal: 404 `unknown_camera`, 504 `camera_timeout` (> 3 dtk), 415 `camera_not_jpeg`, 503 `camera_busy` + `Retry-After: 2`, 422 `invalid_width` | test per kasus |
| 2.3 | `GET /v1/qc/live/{camera_id}.mjpeg` — 501 bila kamera tidak menyajikan MJPEG; 200 dibatasi 60 dtk bila rung ≥ L3; 409 `mjpeg_requires_rung_l3` bila di bawah L3 | stream ditutup server setelah 60 dtk, header `X-Closed-Reason: max_duration` |
| 2.4 | Mask persegi hitam (Pillow) sebelum disimpan/dikirim; aplikasi menolak start bila total mask > 50% frame | 1 varian frame, bukan 2 |

### Fase 3 — Ukur di lokasi nyata (wajib sebelum naik T2)

| Langkah | Lakukan |
|---|---|
| 3.1 | M1: ukur uplink di 3 SPPG, jam masak 04:00–10:00, HP sasaran (RAM 2–4 GB). 10 sampel per lokasi. |
| 3.2 | M3: latency snapshot kamera (10x curl). Bila median > 2.000 ms → naikkan `LIVE_CAMERA_TIMEOUT_S` ke 5. |
| 3.3 | M4: kuota harian. Bila `L0b` (< 32 kbps) > 30% waktu → pemantauan kontinu tidak realistis di lokasi itu; **jangan naik ke T2 atas dasar satu lokasi**. |

## Yang dilarang (dari riset + konstitusi)

- **WebRTC/HLS penuh** — kuota 44–139 GB/bulan.
- **YOLO/PPE lokal di kamera** — melanggar P1 (inferensi harus lewat provider gateway).
- **Deteksi wajah** (`deface`) — sistem tidak boleh menilai orang; `verdict` dari frame **belum boleh** (golden 6/15 gagal).
- **Record kontinu** — frame adalah foto, bukan rekaman; retensi 30 hari.

## Verifikasi cepat

```bash
.venv/bin/python scripts/measure_live_frame_sizes.py --check   # 20 kasus, 5/5 rung OK
.venv/bin/python -m pytest kitchen-qc/tests -q                 # 121 test hijau
docker compose up -d valkey postgres                           # broker + pgvector
```
