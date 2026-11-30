# Rencana Iteratif Integrasi CCTV (Owner & Dapur) — Agent Skills per Tiket

Tanggal: 2026-11-30 · Folder ADR: `docs/adr/integrasi-cctv/` (0001–0008)
Tujuan: dashboard CCTV live per dapur + semua alert, tanpa menulis ulang framework. Setiap tiket di bawah bisa dikerjakan satu-per-satu oleh agen dengan skill yang tercantum — tanpa skill tambahan di luar max 2 per tiket.

## Peta Skill → Tiket (maks 2 skill per tiket, sesuai AGENTS.md §4)

| Fase | Skill ID | Tiket |
|---|---|---|
| Scope | *(mode ponytail)* | CCTV-00 s/d CCTV-10: memotong scope (satu stack CCTV sudah cukup, jangan tambah framework kedua) |
| Scope | `verification-methodology` | CCTV-00 s/d CCTV-10: sebelum bilang "selesai" (per tiket kolom Bukti) |
| Backend | `python-fastapi` | CCTV-04 (FastAPI adaptor CCTV), CCTV-03 (schema PostgreSQL alert) |
| Backend | `pydantic` | CCTV-03 (schema `alerts` + `cameras` Pydantic) |
| Data | `design-postgres-tables` | CCTV-03: schema `alerts` + `cameras` (pilih ini ATAU `supabase-postgres-best-practices`) |
| Data | `supabase-postgres-best-practices` | CCTV-03+K–N (schema RDS bila migrasi) |
| Data | `postgres-database-migration` | CCTV-03 (ADD TABLE/ADD COLUMN; wajib ada rollback) |
| Audit | `audit-logging` | CCTV-06 (alert ledger hash-chain) |
| Ketahanan | `distributed-systems` | CCTV-02/03 (dedup Redis Streams + idempotency event + lock) |
| Keamanan | `api-security-best-practices` | CCTV-04/08 (WHEP/HLS auth, rate-limit), CCTV-05 (tile overlay P4) |
| Gateway | *(tanpa skill vendor)* | CCTV-10 (gateway OpenAI-compatible, ADR 0006/0007) |
| Async | `python-background-jobs` | CCTV-02/07 (frame batch: analisis > 2 dtk, batch 100 frame) |
| Vision | `image-processing` | CCTV-02 (resize/EXIF/thumbnail video frame) |
| Lapangan | `web-pwa-offline-first` | CCTV-05/06 (tile offline cache, lanjut antrean) |
| UI | `shadcn` | CCTV-05/06 — **hanya** frontend components tile/dashboard (default tetap HTML+HTMX tanpa build) |
| Repo | *(baca lokal)* | Semua tiket: pola dari `adopt/kitchen-cctv-repos-v2/clones/*` pola saja (lisensi pola saja) |

### Tabel tiket (update 2026-11-30 + scout CCTV agent skills 2026-11-30): 1 tiket 1 pipeline, urutan executive-summary-first

| Tiket | Pipeline (1 tiket = 1 pipeline utuh) | Skill ID (maks 2 per tiket) |
|---|---|---|
| CCTV-01 | MediaMTX RTSP→HLS/WHEP proxy | distributed-systems + supabase-postgres-best-practices |
| CCTV-02 | YOLOv8n+ByteTrack worker → Redis Streams → PostgreSQL alert | python-background-jobs + image-processing |
| CCTV-03 | PostgreSQL schema cameras+alerts + dedup_key + signals.alert_id | design-postgres-tables + postgres-database-migration |
| CCTV-04 | FastAPI adaptor CCTV (`/v1/cameras`, `/v1/cameras/{id}/alert`) + JWT/RBAC | python-fastapi + pydantic |
| CCTV-05 | Frontend tile grid per dapur (HlsPlayer + WebRTC fallback) | shadcn + web-pwa-offline-first |
| CCTV-06 | Alert gallery + audit ledger hash-chain (dari Streamlit pola) | shadcn + audit-logging |
| CCTV-07 | DVR recording MKV + playback calendar (home-cctv pola) | python-background-jobs + distributed-systems |
| CCTV-08 | WebRTC/WHEP phased upgrade (Eyevinn WHEP client, ADR-0005) | api-security-best-practices |
| CCTV-09 | Zone rules dapur Shapely polygon (raw-meat/allergen/clean) | python-fastapi + debugging-and-error-recovery |
| CCTV-10 | ADK/GenAI tetap P1 (tidak berubah) | *(tanpa skill vendor)* |
| CCTV-00 | OWNER approval arsitektur (gate sebelum eksekusi) | ponytail + verification-methodology |

Deskripsi skill (dimuat lewat ID, maks 2 per tiket sesuai AGENTS.md §4):

- `python-fastapi` — FastAPI best practices (endpoint, dependency, error, pagination)
- `pydantic` — schema request/response, validator
- `design-postgres-tables` — merancang tabel baru (cameras+alerts)
- `supabase-postgres-best-practices` — alternatif RDS schema (pilih satu dengan design-postgres-tables)
- `postgres-database-migration` — mengubah schema yang sudah ada, wajib ada rollback
- `pgvector-semantic-search` — F02 SOP/halal RAG (schema alert + korpus SOP; bukan CCTV)
- `audit-logging` — ledger hash-chain, bukti tak dapat diubah
- `distributed-systems` — locking, resilience, idempotency, rate limiting
- `api-security-best-practices` — authentication, authorization, input validation, rate limiting, protection against common API vulnerabilities
- `prompt-injection-test` — foto/voice note = input tidak tepercaya (alert CCTV dipakai di prompt)
- `python-background-jobs` — analisis >2 dtk, batch 100 foto (deteksi async)
- `image-processing` — resize/EXIF/HEIC/thumbnail foto video frame
- `web-pwa-offline-first` — antrean upload foto dari sekolah sinyal buruk
- `verification-methodology` — sebelum bilang "selesai" (butuh kriteria lulus eksplisit)

Skill baru dari scout CCTV 2026-11-30 (belum di-install; ambil dari clone → cek lisensi → bawa dibutuhkan):
- A01 skill `hls-player` (`tkgstrator/KotoTV` via skills.lc) → CCTV-05 HlsPlayer low-latency config
- A02 `gumlet/react-hls-player` → CCTV-05 HlsPlayer drop-in (cek LICENSE sebelum ekstrak)
- A04/E01 `Eyevinn/webrtc-player` (`@eyevinn/webrtc-player`) → CCTV-08 WHEP client (phased ADR-0005, cek LICENSE)
- A05/C01 `bluenviron/mediamtx` (MIT ✅) → CCTV-01 config reference (bukan kode)
- B01 `roman01la/ripley` WebCodecs research doc → CCTV-07 useThumbnails pattern (keyframe-only + Worker)
- B02 `ennuicastr/libavjs-webcodecs-polyfill` → CCTV-07 polyfill browser lama (GPL jalur FFmpeg dilarang)
- D01 `nvmaditya/CrowdCount` → CCTV-02 zones.py polygon + vision.py YOLO+ByteTrack (cek LICENSE; weights AGPL flag)
- D02 `nithyaa021/crowd-analytics` → CCTV-02 OK/NEAR/OVER rule + test_pipeline.py mocked detector (cek LICENSE)
- D03 `QiuweiLiu/real-time-video-analytics` (kode MIT) → CCTV-02 Track abstraction isolasi AGPL + CCTV-09 loitering dwell event
- D04 `BilelBilelBilelBilel/vision-analytics` → CCTV-04 step2_telemetry.py JSON events pola

### Jangan pakai
Semua `aws-*`, `amazon-bedrock`, `cloudflare-*`, `vercel-*`, `Next.js`, `Nest.js`, framework kedua, model lokal tanpa approval owner, `aws-atlas`, `supabase` edge functions (sesuai larangan AGENTS.md §4).

---

## Urutan Iterasi (CCTV-01 → CCTV-10, 1 tiket 1 pipeline, urutan executive-summary-first)

Peringatan urutan: CCTV-00 (OWNER approval) adalah gate sebelum eksekusi — ia **tetap pertama**, lalu CCTV-01 (proxy) → CCTV-02 (worker) → CCTV-03 (schema) → CCTV-04 (API) → CCTV-05 (tile) → CCTV-06 (gallery) → CCTV-07 (DVR) → CCTV-08 (WHEP phased) → CCTV-09 (zone) → CCTV-10 (P1 verify). Urutan ini sesuai ringkasan eksekutif §1: proxy dulu, deteksi kedua, schema/API ketiga, frontend keempat, DVR/WHEP/zone terakhir.

### CCTV-00 — OWNER approval arsitektur (gate sebelum eksekusi)
- **Skill:** ponytail (scope), verification-methodology
- **Output:** ADR 0001–0008 disetujui owner; Plane/GitHub issue `CCTV-00` closed
- **Gate:** `git log --grep=CCTV-00` di main menunjukkan approval + work log update

### CCTV-01 — MediaMTX compose terpisah
- **Skill:** distributed-systems (lock/RTSP proxy), supabase-postgres-best-practices (ops) — maks 2
- **Tugas:** `home-cctv docker/mediamtx/mediamtx.yml` sebagai compose `mediamtx` terpisah (bukan Django). Port 8554 RTSP, HLS 8888, WHEP 8889. File kerja di `adopt/kitchen-cctv-repos-v2/clones/cctv/` (referensi) — ditulis ulang minimal ke `infra/mediamtx/`.
- **Bukti:** `docker compose up mediamtx`; `curl -I http://localhost:8888/hls/test.m3u8` → 200. Ukuran ≤ 10 MB.
- **Dampak bila rusak:** tidak ada stream; aplikasi tidak hang (fail-open)

### CCTV-02 — Python worker YOLOv8n + ByteTrack (RTSP → deteksi → Redis)
- **Skill:** python-background-jobs, image-processing
- **Tugas:** `VisionTrack` pola (`detect.py`→`database.py` DAL → `camera.py` RTSP; `detector.py` YOLO+ByteTrack wrapper; `processor.py` analytics). Tulis ulang minimal (pola saja, 5 repo tanpa LICENSE). RTSP input dari MediaMTX; stream `cctv_test.mp4` lokal (VisionTrack `videos/`) untuk smoke tanpa kamera nyata.
- **Bukti:** `python detect.py --source videos/cctv_test.mp4` → 1 deteksi/person terlihat; Redis event `detection.events` enqueued 1 row. `test_worker_yolo_metrics` lolos (< 30 fps CPU).
- **Dampak bila rusak:** worker crash tidak mematikan FastAPI (fail-open)

### CCTV-03 — PostgreSQL schema alert (cameras + alerts)
- **Skill:** design-postgres-tables, postgres-database-migration
- **Tugas:** `CREATE TABLE cameras (id, dapur_id, zone, rtsp_url, status)` + `alerts (id, camera_id, zone, class, confidence, bbox, dedup_key, created_at)`; tambah kolom `signals.alert_id` (nullable FK) agar alert YOLO masuk ke sinyal istniej tanpa tabel kedua paralel. Tulis ulang minimal dari pola `vanshit api/src/db.ts`, `VisionTrack database.py`, `VigilEye database.py`.
- **Bukti:** Migrasi reversible (`DROP TABLE alerts, cameras CASCADE`); `pytest` schema lolos; indeks dedup_key
- **Dampak bila rusak:** rollback migrasi tersedia; alert hilang tidak menahan API

### CCTV-04 — FastAPI adaptor CCTV (bukan Django/Bun)
- **Skill:** python-fastapi, pydantic
- **Tugas:** `app/cctv.py`: POST `/v1/cameras`, GET `/v1/cameras/{id}/stream`, POST `/v1/cameras/{id}/alert` (worker tulis alert); tiru pola `vanshit api/src/{auth,routes,db}.ts` tapi tulis ulang di FastAPI. JWT auth (X-Api-Key per camera atau cookie HttpOnly Secure) + permisson admin vs sopir/dapur (RBAC) — harus gantikan X-Api-Key shared (Track L audit).
- **Bukti:** `POST /v1/cameras` → 201 + GET Swagger/OpenAPI `/openapi.json`; test `test_cctv_cameras` lolos
- **Dampak bila rusak:** endpoint non-destruktif; tidak menimpa `qc_records`/`audit_logs`

### CCTV-05 — Tile grid frontend (7 SPA React 19)
- **Skill:** shadcn (opsional) + web-pwa-offline-first
- **Tugas:** Modify `frontend/owner/src/App.tsx` — tambah tile grid per dapur (komponen React) yang memanggil `HlsPlayer.tsx` existing; `frontend/dapur/src/App.tsx` — pakai tile per kamera batch terkait. Token 00-MASTER + `min-h-12` + flag `live_monitor` (OFF = 0 byte, lazy HLS).
- **Bukti:** `npx vite build` + `google-chrome --headless --dump-dom` tampil tile + tombol `data-flag-toggle="live_monitor"`; Lighthouse a11y≥96
- **Dampak bila rusak:** tile kosong kiranya browser tidak crash; offline banner tetap tampil

### CCTV-06 — Alert gallery (Streamlit pola → React component)
- **Skill:** shadcn + audit-logging
- **Tugas:** Port `ai-smart-surveillance` `app.py` pengalaman Streamlit (searchable evidence viewer) sebagai komponen React di `owner`. Schema alert tampil di tabel + clip playback `<video controls>`. Ledger hash-chain: sifat alert harus tercatat di `audit_logs` (chain_hash + prev_hash) seperti insiden medis.
- **Bukti:** Viewer menampilkan snapshot + clip + CSV export; `test_alert_gallery` lolos
- **Dampak bila rusak:** gallery kosong tidak menggagalkan dashboard; alert tetap masuk signals

### CCTV-07 — Recording + Playback DVR (home-cctv pola)
- **Skill:** python-background-jobs, distributed-systems
- **Tugas:** `src/recordings/{playback,services,indexer}.py` pola (FFmpeg MKV segments) → `infra/recordings/`; playback calendar UI di owner (pola `home-cctv/src/templates/dashboard/`). Jangan jalankan Django backend; tulis ulang pola di FastAPI `/v1/cameras/{id}/recordings`.
- **Bukti:** Playback `/recordings/2026-11-30/14-00/segment.mkv` → 200; seek works; benchmark CPU
- **Dampak bila rusak:** tidak ada recording; live tetap jalan (fail-open)

### CCTV-08 — WebRTC/WHEP upgrade (phased, ADR baru disetujui owner)
- **Skill:** api-security-best-practices (auth WHEP: token JWT 10 menit, anti-replay)
- **Tugas:** `vanshit mediamtx.yml` WHEP path → merge ke `infra/mediamtx/`; browser via WHEP `<video>` (bukan HLS). ADR baru sebelum migrasi (ADR-0005 snapshot hari ini tetap berlaku sampai disetujui owner).
- **Bukti:** WHEP 405 → 200 handshake; latensi < 2 detik; tidak ada regresi HLS (fallback tetap HLS)
- **Dampak bila rusak:** fallback HLS (tidak crash viewer)

### CCTV-09 — Zone rules dapur (Shapely polygon)
- **Skill:** python-fastapi, debugging-and-error-recovery (2 tiket ini dibolehkan; max 2)
- **Tugas:** VigilEye Shapely polygon logic ditulis ulang sebagai `kitchen-qc/app/ml/m1_vision_qc.py` zone guard (raw meat zone / allergen zone / clean zone). Rules: `loitering, zone_intrusion, crowding` di kitchen dari `ai-smart-surveillance` rules diterapkan sebagai pola.
- **Bukti:** Unit test zone polygon (dalam–luar) lolos; tidak ada PII/wajah siswa (P4)
- **Dampak bila rusak:** alert zone-rule tidak jalan; dashboard tidak hang

### CCTV-10 — ADK/GenAI tetap P1 (tidak berubah)
- **Skill:** *(tanpa skill vendor; gateway OpenAI-compatible)*
- **Tugas:** Verifikasi tidak ada perubahan provider/adapter di `app/adapters/` dan `/v1/providers` — semua klien CCTV bebas pilih provider. Tidak ada model TTS/embedding/rerank baru tanpa approval owner.
- **Bukti:** `GET /v1/providers` → 200 tanpa regresi
- **Dampak bila rusak:** tidak ada

---

## Verifikasi tiap tiket (lisensi + UX + kode)

- **Lisensi:** Sebelum menyalin file apa pun dari 5 repo tanpa LICENSE, cek `LICENSE` di clone. **Tidak ada file LICENSE di 5 repo ini** → pola saja, JANGAN salin verbatim (di luar G03 MIT). `THIRD_PARTY_NOTICES.md` untuk G03 mp4-muxer/webm-muxer wajib ada.
- **UX:** Setiap tile/tombol `min-h-12` (48px) + token `--pass/--warn/--fail` + 5 screen states (Empty/Loading/Partial/Error/Success dari `frontend/shared/packages/states/`).
- **Kode:** Setiap tiket: `tsc --noEmit` (frontend) atau `pytest` (backend) lolos + `vite build` (frontend) per app + `google-chrome --headless --dump-dom` buktikan tile/stream tampil. Jangan eksekusi worker nyata tanpa kamera; smoke dengan `cctv_test.mp4` (VisionTrack `videos/`).
- **Docker Compose tidak dijalankan mentah di repo utama;** jalankan di `infra/` atau worktree/sandbox terkontrol.

## Files yang ditulis rencana ini

- `docs/adr/integrasi-cctv/00-README.md`, `0001-arsitektur.md` s/d `0008-live-monitor.md`
- `docs/adr/integrasi-cctv/README.md` ini? — tidak; yang ini adalah rencana iteratif tersendiri
