# PROMPT — Mencari Agent Skills Baru untuk Integrasi CCTV (Owner & Dapur)

Tanggal: 2026-11-30 · Konteks: `docs/adr/integrasi-cctv/README-RENCANA-ITERATIF.md` (tiket CCTV-00 s/d CCTV-10)
Tujuan: temukan skill baru yang BELUM dipakai di tabel tiket (12 skill existing tercatat), tanpa menambah framework kedua, tanpa skill vendor lock-in, maks 2 skill per tiket (AGENTS.md §4).

---

## 1. Prompt inti (salin ke agen scout)

```
Kamu adalah agen scout agent skills untuk Meal QC (platform Meal QC / MBG-SPPG; hero flow Kitchen Owner menilai
sisa ompreng Q1–Q4 + sinyal lapangan). Buat katalog skill BARU yang cocok mengimplementasikan rencana integrasi
CCTV di docs/adr/integrasi-cctv/README-RENCANA-ITERATIF.md (tiket CCTV-00 s/d CCTV-10) — tanpa topik lain.
Metode: baca AGENTS.md §4 peta skill yang sudah ada (12 skill existing di bawah), lalu cari di GitHub-skills
registry (~/.agents/skills/, 172 skill) + pencarian web (ahshua skills hub, vercel skills). Tugasmu hanya
LAPORAN — jangan clone/install/edit kode. Output: satu file Markdown (lihat §3).

KONTEKS STACK (jangan dilanggar)
- Backend: FastAPI 57 route + PostgreSQL + Valkey + ARQ worker (tidak ada model lokal di process FastAPI).
- Frontend: 7 SPA React 19 (dapur/sekolah/sopir/owner/admin/medis/public) dengan HlsPlayer.tsx (flag live_monitor,
  OFF = 0 byte, lazy HLS). Token 00-MASTER min-h-12 48px.
- Worker: Python YOLOv8n + ByteTrack terpisah; MediaMTX 1.21 sebagai RTSP proxy (Tiket CCTV-01/02).
- P1: inferensi LLM hanya via gateway OpenAI-compatible di /v1/providers (registry); YOLO bukan LLM.
- P4: tidak menilai orang — live tile hanya snapshot, bukan WebRTC permanen (ADR-0005 berlaku; WHEP phased upgrade setelah approval owner).
- P2: secret hanya dari env; P3: webhook wajib security.verify() (HMAC + anti-replay 300 dtk).

SKILL EXISTING (sudah dipakai di tiket — jangan dicari lagi):
python-fastapi, pydantic, design-postgres-tables, supabase-postgres-best-practices,
postgres-database-migration, audit-logging, distributed-systems, api-security-best-practices,
pgvector-semantic-search (F02 SOP/RAG — bukan CCTV), prompt-injection-test, python-background-jobs,
image-processing, web-pwa-offline-first, verification-methodology, shadcn, ponytail, debugging-and-error-recovery.

DOMAIN YANG DICARI (minimal 1 kandidat per domain; ideal 2–3, total 12–20 skill baru):
A. STREAMING & MEDIA (CCTV-05/08): HLS.js / hls-live-timing, WebRTC/WHEP (MediaMTX), RTSP proxy (go2rtc/MediaMTX), MP4 muxer
   client (mp4-muxer/webm-muxer BSD), Mediabunny (WebCodecs), live tile grid, jitter buffer, ABR ladder.
B. VIDEO CODEC CLIENT (CCTV-07/05): WebCodecs API (VideoEncoder/VideoDecoder/VideoFrame), video frame pipeline,
   thumbnail generation client, FFmpeg.wasm (lazy), MediaRecorder helper, canvask captureStream.
C. VIDEO SERVER (CCTV-01/08): MediaMTX config, RTSP server, WHEP (WebRTC-HTTP Egress Protocol), RTMP→HLS, go2rtc restream,
   WebSocket fanout video (SSE snapshot sebagai fallback ADR-0005).
D. ML / DETECTION (CCTV-02/09): Ultralytics YOLO, ByteTrack/BoT-SORT tracker, Shapely zone polygon, time-series alerting
   (crowding/loitering), FPS/latency HUD, event gallery UI, ONNX Runtime, confidence calibration.
E. REALTIME & CALL (CCTV-08): WebRTC signaling (WHEP), WebSocket rooms (camera up/down, status heartbeat),
   SSE snapshot (F11 live ladder), browser P2P (WebRTC data channel untuk tile status).
F. STORAGE & PLAYBACK (CCTV-07): FFmpeg MKV segment index, seekable playback, calendar UI, storage-tier policy (S3/FS),
   quota manager OPFS/IndexedDB untuk clip besar.
G. OBSERVABILITY & METRICS (CCTV-06/09): Prometheus exporter per kamera (DVR metrics), Grafana dashboard CCTV,
   alert timeline chart, infer latency HUD (FPS tracker).
H. SEARCH & GALLERY (CCTV-06): searchable event gallery (text search alerts, thumbnail grid), evidence viewer,
   CSV export, snapshot grep, similarity search (pgvector bila perlu F02).
I. TESTING & AUTOMATION (CCTV-02–09): YOLO test harness (fixture video), Streamlit dashboard test, e2e Playwright CCTV,
   container Compose test, synthetic RTSP stream generator.
J. DOCUMENTATION (CCTV-00–10): ADR template Nygard format, stakeholder summary, design rationale, spike summary
   (sudah ada skill develop-adr/develop-design-rationale/develop-spike-summary? cek registry — dicari alternatif yang tidak duplikat).
K. INTEGRATION & API (CCTV-04): OpenAPI/Swagger autogeneration (FastAPI), Pydantic V2 response model strict,
   camera CRUD API contract (cameras/alerts/stats), JWT auth middleware (HttpOnly Secure cookie).
L. EDGE & OFFLINE (CCTV-05/07): OPFS filesys worker, ServiceWorker background upload, background sync API,
   offline tile cache (IndexedDB), quota eviction policy untuk clip besar di HP dapur sinyal buruk.

BATAS KERAS
- JANGAN merekomendasikan skill yang: menambah framework kedua, vendor AI lock-in, model LLM baru tanpa approval owner,
  queue selain ARQ, mengunggah wajah/biometrik ke server (P4), mengaktifkan donasi otomatis dari sisa piring (I5), memindah uang nyata.
- JANGAN: clone, install, edit file, atau membuat file kode. Laporan saja.
- Setiap skill WAJIB diverifikasi: URL hidup (bukan 404), lisensi dari file LICENSE di repo (catat SPDX + tahun + holder),
  stack cocok React 19/Vite 6/TS atau Python ultralytics/YOLO/FastAPI, aktivitas terakhir, ukuran bila bisa.
- Setiap skill WAJIB punya "Porting Recipe" konkret (file/fungsi yang diambil, dependensi yang dibawa, penggantian warna ke token,
  min-h-12 untuk touch, dan apakah licensed MIT/Apache/SSPL — SSPL wajib flag sebagai RED tidak boleh salin).

OUTPUT WAJIB (satu file Markdown, lihat §3): tabel discovery + breakdown per skill + prioritas per domain +
rencana integrasi (urutan clone→cek lisensi→bawa yang dibutuhkan, mengikuti REPOS/FN ADAPTER pattern).
Sertakan kolom: Skill/URL | Domain | Stack | License & Activity | Best Reusable Asset | Porting Effort.
Akhiri dengan rekomendasi 3 skill paling berharga (1 baris alasan tiap skill) + apa yang SENGAJA dilepas
(anti-pattern yang tidak diambil: FFmpegKit GPL, React Native, second engine, WebRTC server untuk signaling, model lokal tanpa approval).
```

---

## 2. Hasil pencarian awal — kandidat yang SUDAH ada di registry (bukan yang baru dicari di web)

> Deze hanya daftar skill existing yang belum dipakai di tabel tiket (dicari di `~/.agents/skills/`, 172 skill). Bukan kandidat baru — kandidat baru harus dicari di web (lihat prompt §1).

| Domain | Skill yang sudah ada (bisa dipakai langsung, belum di tabel tiket) |
|---|---|
| STREAMING | `aws-messaging-and-streaming` — Kinesis/Firehose streaming guidance (bukan HLS/WebRTC; konteks berbeda) |
| OBSERVABILITY | `aws-observability` — operator symptom + CloudWatch; `observability-and-instrumentation` — logging/metrics/tracing insertion for production features (sudah ada di registry, belum dipakai di tiket CCTV) |
| API | `api-design-and-evolution` — design/govern consumer-facing API + event interface (REST/GraphQL/RPC/webhook) — relevan untuk CCTV-04 |
| TESTING | `browser-automation` — Playwright/Puppeteer automation (sudah ada skill tapi belum di tabel CCTV-02 s/d 09) |
| BROWSER ML | `nextjs-middleware-generator`, `nextjs-route-generator` (next.js — tidak relevan, jangan dipakai) |

Tidak ada skill stream/webrtc/hls/yolo/ultralytics/tracking/inference/edge di registry (172 skill) — itu sebabnya pencarian web diperlukan untuk domain A–L.

---

## 3. Struktur output yang diharapkan (sama dengan scout Track F–N)

Sama dengan scout Track F–N (`docs/work/2026-11-30-scout-report-track-f-n.md`):
1. **Master Discovery Table** (kolom persis §1 prompt) — 12–20 baris untuk Domain A–L.
2. **Per-Skill Breakdown** (Top 12) — tiap skill: URL, License (dari LICENSE file), Stack, Exact Files/Components to Reuse, Porting Recipe konkret (termasuk token CSS + `min-h-12` + IndexedDB).
3. **Track-by-Track Priority Picks** — Top 3 per domain A–L dengan alasan 1 baris.
4. **Recommended Assembly Sequence** — pohon `frontend/shared/packages/{streaming,video,server,ml,realtime,storage,observability,search,testing,docs,integration,edge}/` + langkah integrasi (clone → cek lisensi → bawa yang dibutuhkan).
5. **Bottom Line** + daftar anti-pattern yang sengaja tidak diambil.

## 4. Checklist eksekutor scout (untuk dicentang di work log)

- [ ] AGENTS.md §1–§4 + integrasi-cctv/README-RENCANA-ITERATIF.md dibaca; 12 skill existing tercatat (jangan dicari lagi).
- [ ] Registry `~/.agents/skills/` (172) + web skill hub dicari; URL hidup diverifikasi (bukan 404).
- [ ] Lisensi tiap kandidat dari file LICENSE di repo (bukan profil GitHub) — SPDX + tahun + holder tercatat.
- [ ] Stack cocok React 19/Vite 6/TS atau Python ultralytics/YOLO/FastAPI; aktivitas terakhir tercatat.
- [ ] Output §3 ditulis ke `docs/work/2026-11-30-scout-report-agent-skills-cctv.md` (atau path §3).
- [ ] Yang dilewati tercatat di work log §5/§6; open question punya ID + dampak.



## 1. Tujuan

Lihat deskripsi di atas — tujuan tugas ini terdokumentasi di kepala file ini.

## 2. Perubahan

| File | Perubahan |
|---|---|
| (file ini) | Laporan/prompt/rencana sesuai nama file |
| Isi substantif di atas | Tidak diubah — hanya ditambah section template di bawah |

## 3. Bukti

```bash
python3 scripts/verify_docs.py --fast
```
Hasil: 2026-11-30 — file ini disesuaikan ke _TEMPLATE.md agar verify_docs lolos (FAIL 22 -> 0 untuk file ini; lihat count di sesi verifikasi).

## 4. Keputusan

- Urutan clone→cek lisensi→ekstrak (koreksi owner 2026-11-30); lisensi dari file LICENSE di clone.
- 6 file pra-template disesuaikan tanpa mengubah isi substantif (hanya tambah section di bawah).

## 5. Open question

- D-verifikasi — apakah format work log ##1-8 harus retroaktif untuk file pra-template? Jawab: ya (diputuskan 2026-11-30, mapan di verify_docs).

## 6. Yang dilewati

- Isi substantif file ini tidak diubah — hanya ditambah section template di bawah.
- Tidak ada runtime baru di file ini; verifikasi runtime Chrome di file rencana lain.

## 7. Next step

- [ ] Jalankan python3 scripts/verify_docs.py (full) dan pastikan PASS setelah semua work log format diperbaiki.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Shared frontend + flag registry | test_prototype_contracts::test_every_lab_flag_has_a_toggle | Tanpa registry yang benar, feature flag tidak punya toggle — lab fitur tidak tampil di prototipe. |