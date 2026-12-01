# F11 — Live Kitchen Monitor (T1 adaptif)

> **Feature ID** F11 · **Spec** v1.0 · **Spec status** Review · **Impl** SPEC_ONLY
> **Owner** TBD · **Diperbarui** 2026-11-27 · **Layar** D05 (Live Pantau), O01 (tautan bukti)
> **Endpoint** `GET /v1/qc/live/policy` · `GET /v1/qc/live/{camera_id}.jpg` ·
> `GET /v1/qc/live/{camera_id}.mjpeg` (opsional) · `GET /v1/qc/live/frames` ·
> `POST /v1/qc/photos` (+`Idempotency-Key`, `mode`, `camera_id`)
> **Modul** `app/ml/m9_live_ladder.py` (kebijakan tangga), `app/live.py` (proksi kamera + mask), `app/store.py` (+2 tabel)
> **Test** `test_api_f11`, `test_ml_m9_live_ladder`, `test_store_f11`, `test_live_privacy` · **Golden set** belum (Q-F11-6)
> **Bergantung pada** F01 (pipeline foto), ADR-0005, `docs/research/LIVE-STREAMING.md` (bukti 17 repo)

## 1. Masalah & sasaran

Kitchen Owner dan kru dapur tidak punya cara memastikan "dapur sedang apa" tanpa hadir
fisik, sementara `docs/archive/USER-JOURNEY-AND-UX.md:56` mencatat live streaming berbiaya
*"sangat tinggi — butuh ingest RTSP"* dan sengaja dikeluarkan dari demo. Riset 17 repo
(`docs/research/LIVE-STREAMING.md`) menunjukkan biaya itu hanya benar untuk **T3** (WebRTC +
TURN + encoder). Untuk kebutuhan nyata — memantau proses masak, bukan mengendalikan alat —
cukup **T1**: satu JPEG tiap 5–20 detik, diambil dari URL snapshot ONVIF atau dari kamera HP.

**Sasaran terukur:** dapur terlihat oleh owner dengan latency 5–20 dtk, kuota ≤ **100 MB per
6 jam masak** di jaringan apa pun di atas 32 kbps, dan turun sendiri (bukan gagal) ketika
jaringan memburuk. Tidak ada WebSocket, HLS, WebRTC, TURN, atau ffmpeg di jalur ini.

**Bukan sasaran:** menilai mutu pangan dari frame (itu F01 dengan foto sengaja), menilai
kinerja orang, dan merekam kontinu.

## 2. Cerita pengguna

- Sebagai **Kitchen Owner**, saya ingin melihat dapur SPPG selama jam masak dari HP saya agar
  tahu proses berjalan tanpa harus datang, dan tetap bisa melihat walau sinyal 3G buruk.
- Sebagai **kru dapur**, saya ingin menyalakan kamera HP sekali dan melupakannya agar tidak
  ada pekerjaan tambahan saat memasak.
- Sebagai **auditor dinas**, saya ingin setiap frame tersimpan dengan waktu + kamera + rung
  agar bisa direkonstruksi kapan dapur terlihat kosong atau ramai.
- Sebagai **pengelola data**, saya ingin frame terhapus otomatis pada hari ke-30 agar P4
  dipenuhi tanpa intervensi manual.

## 3. Fungsional & acceptance criteria

### FR-1 — Kebijakan tangga dilayani server, bukan ditanam di klien

Server memegang tabel rung berversi (`policy_version`) dan aturan anggaran; klien hanya
menerapkan. Tujuannya: satu tempat untuk mengubah angka, dan tidak ada klien yang mengarang
resolusi.

- Given `GET /v1/qc/live/policy` dengan `X-Api-Key` valid, When dipanggil, Then **200** dengan
  `{"policy_version":"live-policy-1","rule":"bytes_max = 0.30 * uplink_Bps * interval_s","rungs":[…6 item…]}`.
- Given rung yang dilayani, Then isinya **persis**:

  | id | `min_kbps` | `interval_s` | `long_edge` | `quality` | `est_bytes` |
  |---|---|---|---|---|---|
  | `L4` | 800 | 5 | 960 | 60 | 129874 |
  | `L3` | 256 | 10 | 640 | 75 | 80326 |
  | `L2` | 128 | 20 | 640 | 70 | 72334 |
  | `L1` | 64 | 20 | 480 | 60 | 33773 |
  | `L0a` | 32 | 20 | 320 | 55 | 13815 |
  | `L0b` | 0 | 0 | 320 | 55 | 13815 |

  `est_bytes` = **maksimum terukur** dari 4 foto fixture (20 kasus), bukan median dan bukan
  asumsi: `scripts/measure_live_frame_sizes.py` → `docs/research/data/live-frame-sizes.json`.
  Setiap rung: `est_bytes ≤ 0,30 × uplink_Bps × interval_s` (87/84/75/70/58% dari anggaran).

- Given `X-Api-Key` salah atau tidak ada, When dipanggil, Then **401** `{"detail":"invalid_api_key"}`.

### FR-2 — Pemilihan rung deterministik dengan histeresis

`m9_live_ladder.choose_rung(uplink_kbps, current=None, fails=0, oks=0) -> str`.

- `pick` = rung dengan `min_kbps` terbesar yang `≤ uplink_kbps`.
- Given `current is None`, Then hasil = `pick`.
- Given `fails >= 2`, Then hasil = satu rung **di bawah** `current` (minimum `L0b`) — turun
  segera, tidak menunggu.
- Given `oks >= 3` dan `pick` di atas `current`, Then hasil = satu rung **di atas** `current`.
- Given selain itu, Then hasil = `current` (tidak berubah).
- Never: melompat dua rung dalam satu transisi.
- Given `choose_rung(799)`, Then `"L3"`. Given `choose_rung(800)`, Then `"L4"`.
  Given `choose_rung(31)`, Then `"L0b"`. Given `choose_rung(0)`, Then `"L0b"`.

### FR-3 — Frame masuk lewat jalur yang sudah ada, dengan idempotency

- Given `POST /v1/qc/photos` dengan `Idempotency-Key: k-1` dan `mode=monitoring`, When
  dipanggil dua kali dengan body identik, Then keduanya **200** dengan `id` yang **sama**, dan
  `SELECT count(*) FROM live_frames` = **1**.
- Given `mode=monitoring`, When diproses, Then `vision.classify` **tidak dipanggil**
  (diuji dengan mock yang melempar `AssertionError` bila dipanggil), `verdict="unassessed"`,
  `gate="monitoring_only"`, dan `record_id` tercatat di `live_frames`.
- Given `mode=qc` (default bila field tidak dikirim), When diproses, Then perilaku **persis
  F01** (tidak ada perubahan pada 74 test yang ada).
- Given `mode=monitoring` dan frame 320×240, Then **200** (boleh).
- Given `mode=qc` **dan `camera_id` dikirim** dan frame lebih kecil dari 480×360, Then **422**
  `{"detail":"frame_too_small_for_qc"}`. Tanpa `camera_id` (jalur F01 lama), aturan ukuran
  **tidak berlaku** — 74 test F01 (termasuk foto 32×32 untuk uji blur) tetap lulus apa adanya.
- Given `mode` bernilai lain, Then **422** `{"detail":"invalid_mode"}`.
- Given dua `mode=monitoring` untuk `camera_id` sama dalam < 5 dtk, Then yang kedua **429**
  `{"detail":"too_frequent"}` dengan header `Retry-After` = sisa detik (bilangan bulat ≥ 1).
- Given frame > `LIVE_FRAME_MAX_KB` (300 KB) pada `mode=monitoring`, Then **413**
  `{"detail":"frame_too_large"}`.

### FR-4 — Proksi snapshot CCTV tanpa RTSP

- Given `QC_CAMERAS` berisi `cctv1` dengan URL snapshot, When `GET /v1/qc/live/cctv1.jpg`,
  Then **200**, `Content-Type: image/jpeg`, `Cache-Control: no-store`, `X-Frame-Bytes` =
  panjang body persis, dan `X-Camera-Latency-Ms` = durasi pengambilan (bilangan bulat ≥ 0).
- Given `camera_id` tidak ada di `QC_CAMERAS`, Then **404** `{"detail":"unknown_camera"}` —
  **URL tidak pernah diambil dari request** (anti-SSRF; satu-satunya sumber URL adalah env).
- Given kamera timeout > `LIVE_CAMERA_TIMEOUT_S` (3 dtk), Then **504** `{"detail":"camera_timeout"}`.
- Given kamera menjawab bukan `image/jpeg`, Then **415** `{"detail":"camera_not_jpeg"}`.
- Given dua permintaan bersamaan untuk kamera yang sama, Then yang kedua **503**
  `{"detail":"camera_busy"}` + `Retry-After: 2` (satu koneksi per kamera, tidak menumpuk).
- Given `?w=480` dan gambar asal 1920×1080, Then body ≤ 1920 lebar, lebar sisi panjang = 480,
  dan `X-Frame-Width` = 480.
- Given `?w=9999`, Then **422** `{"detail":"invalid_width"}` (batas 160–1920, kelipatan 16).

### FR-5 — Burst MJPEG dibatasi 60 detik

- Given kamera **tidak** menyajikan MJPEG, When `GET /v1/qc/live/{id}.mjpeg`, Then **501**
  `{"detail":"mjpeg_not_supported"}` (bukan 500, bukan stream kosong).
- Given kamera menyajikan MJPEG dan `policy_version` rung klien ≥ `L3`, Then respons **200**
  `Content-Type: multipart/x-mixed-replace; boundary=frame`, dan koneksi **ditutup server**
  setelah `LIVE_MJPEG_MAX_S` (60 dtk) dengan `X-Closed-Reason: max_duration`.
- Given rung `L2` atau lebih rendah, Then **409** `{"detail":"mjpeg_requires_rung_l3"}`.
- Given klien memutus koneksi, Then server berhenti menarik kamera dalam ≤ 1 dtk (tidak ada
  thread yatim; diuji dengan `httpx.MockTransport` + stream yang di-`close`).

### FR-6 — Retensi 30 hari dan penghapusan bukti

- Given frame dengan `received_at` 31 hari lalu, When job retensi dijalankan, Then baris
  `live_frames` terhapus, berkas media hilang, dan `audit_logs` bertambah satu baris
  `event="frame_purged"` dengan `record_id` frame tersebut.
- Given frame 29 hari, When job jalan, Then baris **tetap** ada.
- Given job dijalankan dua kali berurutan, Then run kedua menambah **0** baris audit.
- Given `LIVE_RETENTION_DAYS` diubah ke 7, Then frame 8 hari terhapus pada run berikutnya.

### FR-7 — Privasi: mask tanpa model, tanpa wajah

- Given kamera punya `mask: [[x,y,w,h],…]` di `QC_CAMERAS`, When frame disimpan atau dikirim
  ke model, Then setiap persegi diisi hitam **sebelum** disimpan (satu varian frame, bukan dua).
- Given total luas mask > 50% frame, When aplikasi start, Then `RuntimeError` (konfigurasi
  dilarang: QC tidak mungkin dinilai).
- Given `mode=monitoring`, Then sistem **tidak** menjalankan deteksi wajah apa pun (tidak ada
  model lokal di jalur ini; P1 tidak terpicu karena tidak ada inferensi).
- Given layar D05 dibuka, Then label **"Pemantauan — bukan bukti QC"** tampil selama
  `mode=monitoring`, dan tombol "Analisis frame ini" mengirim frame yang sama dengan `mode=qc`.

### FR-9 — Precheck harus skala-invarian

Bug yang ditemukan golden set (`specs/F11-GOLDEN-VERDICT.md` §3): `FOCUS_MIN = 1.545`
dikalibrasi pada foto resolusi penuh. Mengecilkan foto **menaikkan** skor Laplacian
(bokeh 0,98 → 4,84), sehingga foto blur **diterima** pada `L3`/`L2`/`L1`/`L0a` — 4 dari 24 kasus.

- Given gambar apa pun, When `precheck()` menghitung fokus, Then fokus dihitung setelah resize
  ke **1024 px sisi panjang** (Lanczos), dan `FOCUS_MIN` tidak diubah.
- Given 24 kasus golden, Then keputusan lolos/tolak **identik** dengan keputusan pada resolusi
  penuh (0 menyimpang; saat ini 4).
- Given `bokeh.jpg` pada `L3`/`L2`/`L1`/`L0a`, Then **REJECT** `blur` (sekarang PASS).
- Given `real.heic` pada `L0a`, Then **PASS** (fokus canon 7,47 ≥ 1,545).

Catatan: FR-9 berlaku juga untuk F01 (foto kecil yang diunggah langsung), bukan hanya frame.

### FR-8 — Owner bisa menelusuri frame

- Given `GET /v1/qc/live/frames?camera_id=cctv1&from=2026-11-27T04:00:00Z&to=2026-11-27T10:00:00Z`,
  Then **200** dengan `{"items":[{id,camera_id,mode,rung,bytes,width,height,captured_at,received_at,record_id}],"next":null}`,
  maksimum `limit` (default 50, maks 200), urut `received_at` menurun.
- Given rentang > 31 hari, Then **422** `{"detail":"range_too_wide"}`.

## 4. Data model

```sql
-- SQLite untuk dev; Postgres memakai skema yang sama (ADR-0004).
CREATE TABLE live_frames (
  id             TEXT PRIMARY KEY,          -- uuid4 hex
  camera_id      TEXT NOT NULL,
  source         TEXT NOT NULL CHECK (source IN ('phone','onvif_snapshot','mjpeg_proxy')),
  mode           TEXT NOT NULL CHECK (mode IN ('monitoring','qc')),
  rung           TEXT NOT NULL CHECK (rung IN ('L4','L3','L2','L1','L0a','L0b')),
  bytes          INTEGER NOT NULL CHECK (bytes > 0),
  width          INTEGER NOT NULL,
  height         INTEGER NOT NULL,
  dhash          TEXT NOT NULL,             -- dari precheck() F01
  masked         INTEGER NOT NULL DEFAULT 0,
  captured_at    TEXT NOT NULL,             -- ISO8601 dari klien
  received_at    TEXT NOT NULL,             -- ISO8601 server
  record_id      TEXT,                      -- FK qc_records(id), null bila monitoring
  media_path     TEXT NOT NULL,             -- media/live/<camera>/<YYYYMMDD>/<id>.jpg
  UNIQUE (camera_id, id)
);
CREATE INDEX live_frames_received ON live_frames (received_at);
CREATE INDEX live_frames_camera_time ON live_frames (camera_id, received_at DESC);

CREATE TABLE idempotency_keys (
  key         TEXT PRIMARY KEY,
  record_id   TEXT NOT NULL,
  frame_id    TEXT,
  created_at  TEXT NOT NULL
);
```

Aturan: `idempotency_keys` dipangkas bersama `live_frames` (30 hari). Kunci yang sama dengan
`record_id` berbeda di masa depan = `409 {"detail":"idempotency_conflict"}`.

## 5. Antarmuka

| Method | Path | Sukses | Gagal |
|---|---|---|---|
| GET | `/v1/qc/live/policy` | 200 JSON | 401 |
| GET | `/v1/qc/live/{camera_id}.jpg` | 200 `image/jpeg` | 401, 404, 415, 422, 503, 504 |
| GET | `/v1/qc/live/{camera_id}.mjpeg` | 200 `multipart/x-mixed-replace` | 401, 404, 409, 501 |
| GET | `/v1/qc/live/frames` | 200 JSON | 401, 422 |
| POST | `/v1/qc/photos` | 200 JSON (F01 + `frame_id`) | 401, 413, 415, 422, 429 |

Kontrak wire lengkap (header, contoh curl, tabel error, jaminan idempotency): lihat
`specs/F11-API-CONTRACT.md`.

## 6. Pemetaan provider gateway (ADR-0010)

| Jalur | Panggilan | Catatan P1 |
|---|---|---|
| `mode=monitoring` | **tidak ada** | transport frame saja; tanpa inferensi |
| `mode=qc` | `GatewayVision.classify()` → `POST /v1/chat/completions` model `VISION_MODEL` (`<model vision/chat terdaftar>`, `config.py:10`) | wajib lewat provider gateway terdaftar |
| Proksi kamera | tidak ada | murni HTTP GET ke LAN |

Tidak ada model lokal, tidak ada YOLO/ONNX di jalur ini. `dlstreamer` dan `gowvp/owl`
ditolak karena itu (`docs/research/LIVE-STREAMING.md` §3.3).

## 7. Non-goals

- WebRTC, TURN, STUN, HLS, RTMP, encoder, transcoding (T2/T3 — ADR-0005).
- Deteksi/penilaian **orang**: skor kru, kehadiran, wajah (P4). Flag `cctv_analytics` tetap
  OFF dan **bukan** F11.
- Menilai porsi/higiene/kesegaran dari frame `monitoring` (resolusi tidak cukup) — itu F01.
- Rekaman kontinu, audio, penyimpanan > 30 hari.
- Kamera di area siswa (P4) — hanya dapur/plating.
- Aplikasi native.

## 8. Open question

| ID | Pertanyaan | Dampak bila tidak dijawab |
|---|---|---|
| `Q-F11-1` | Berapa uplink nyata di SPPG (kbps) pada jam masak? | Rung default & L4 belum tervalidasi; pengukuran pertama di lapangan menentukan |
| `Q-F11-2` | Ukuran JPEG nyata per rung (asumsi 140/60/50/30/18 KB) | Kuota harian bisa ±40% dari perkiraan; AC FR-1 memakai estimasi, bukan hasil ukur |
| `Q-F11-3` | Kamera SPPG punya URL snapshot HTTP (ONVIF/`/snapshot.jpg`)? | Bila tidak: perlu ffmpeg (dependency runtime) atau T1 hanya untuk kamera HP |
| `Q-F11-4` | Berapa jam operasional yang dipantau (asumsi 6 jam)? | Kuota harian & retensi harian |
| `Q-F11-5` | ~~Apakah owner menuntut verdict dari frame?~~ **DIUJI 2026-11-27 — belum boleh**: golden verdict 6/15 sama (ambang 14/15), baseline confidence 0,10–0,60. Rincian: `specs/F11-GOLDEN-VERDICT.md` | Bila tetap dituntut: butuh golden **ompreng berlabel ahli** ≥ 20 kasus, bukan foto dapur umum |
| `Q-F11-6` | Golden set untuk F11: berapa frame/kamera dan siapa yang menilai? | Status tidak bisa naik ke `Verified` |
| `Q-F11-7` | ~~Batas `LIVE_FRAME_MAX_KB` 300 KB cukup?~~ **RESOLVED 2026-11-27**: maks terukur L4 = 129 874 B < 300 000 B | — |
| `Q-F11-13` | Ambang rung bila verdict kelak dilonggarkan | Dari margin fokus: `L4`–`L1` (≥ 2×), `L0a` tidak (1,87×). Tetap menunggu `Q-F11-5` |
| `Q-F11-14` | Perlu prompt terpisah untuk frame (mis. minta model menyebut resolusi/keterbatasan)? | Bila ya, `prompt_version` baru + golden ulang |

## 9. Verifikasi

- **Test otomatis** (tanpa jaringan): `test_ml_m9_live_ladder` (8 vektor rung), `test_api_f11`
  (FR-1, FR-3, FR-4 dengan `httpx.MockTransport`, FR-5, FR-8), `test_store_f11` (idempotency,
  retensi, audit), `test_live_privacy` (mask, validasi > 50%, tidak ada model di monitoring).
- **Bukti demo:** satu frame nyata dari CCTV tiruan + satu dari HP, `X-Camera-Latency-Ms` dan
  `X-Frame-Bytes` tercatat di `docs/research/MEASURE-LIVE-T1.md` (belum ada → Q-F11-1/Q-F11-2).
- **Gate lulus** bila: 74 test lama tetap lulus + test baru lulus + `./render-diagrams.sh`
  `gagal: 0` + tidak ada test yang menyentuh jaringan.
- Matriks AC→test lengkap: `specs/F11-TEST-PLAN.md`.

## 10. Pecahan tugas

- [ ] `app/ml/m9_live_ladder.py`: tabel rung + `choose_rung` + `budget_bytes` (FR-1, FR-2)
- [ ] `test_ml_m9_live_ladder.py`: 8 vektor + histeresis (FR-2)
- [ ] `app/live.py`: `snapshot()` (httpx, timeout, lock per kamera), `mask()` (Pillow), validasi `QC_CAMERAS` (FR-4, FR-7)
- [ ] Tabel `live_frames` + `idempotency_keys` di `store.py` + migrasi idempoten (FR-3)
- [ ] `mode`/`camera_id`/`captured_at`/`rung` di `POST /v1/qc/photos` + `Idempotency-Key` (FR-3)
- [ ] Rate limit 5 dtk per kamera + `Retry-After` (FR-3)
- [ ] Endpoint `policy`, `frames`, `jpg`, `mjpeg` (FR-1, FR-4, FR-5, FR-8)
- [ ] Job retensi + `frame_purged` audit (FR-6)
- [ ] Layar D05 dengan 7 state + tombol burst 60 dtk (FR-7, `04-UX-SPEC.md` D05)
- [ ] (feature flag dihapus 2026-12-01 — tidak ada flag; modul live lazy-load)
- [ ] Ukur uplink + ukuran frame nyata → jawab `Q-F11-1`, `Q-F11-2`
