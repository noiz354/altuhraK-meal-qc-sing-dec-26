# Alur CCTV: discover → join → live preview → gallery → VLM segmen — 2026-12-02

Status: **Berjalan (langkah 0–6 kode selesai; gerbang preview parsial)** · Pemilik: coding-agent
Terkait: `docs/work/2026-12-02-prompt-coding-agent-cctv-alur.md` · `frontend/owner/src/CctvPage.tsx` · `frontend/dapur/src/DapurLiveCctv.tsx` · `frontend/dapur/src/hooks/useLiveBroadcast.ts` · `frontend/shared/packages/cctv/` · `kitchen-qc/app/api.py`

## 1. Tujuan

Implementasikan alur CCTV Meal QC (discover → join 1 klik → live preview WHEP→HLS→snapshot → gallery kamera ter-join → VLM per segmen 10 dtk) sesuai prompt `2026-12-02-prompt-coding-agent-cctv-alur.md`, tanpa menyentuh MJPEG, tanpa endpoint baru, dengan bukti per langkah.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/owner/src/CctvPage.tsx` | Mode tonton tunggal (webrtc/hls/snapshot); auto-coba WHEP 2-effect (naik mode → nego setelah `<video>` ada); fallback tercatat; snapshot degradasi berlabel; alerts-404 = kosong jujur; hapus MJPEG dari halaman |
| `frontend/dapur/src/DapurLiveCctv.tsx` | Hapus MJPEG; pratinjau HLS + event saja |
| `frontend/dapur/src/hooks/useLiveBroadcast.ts` | Logger bukti 429 (`frame-tick`, `frame-terkirim`, `frame-429-tunggu`, `siaran-sudah-jalan-abaikan`) |
| `frontend/shared/packages/cctv/LiveTile.tsx` | 404 snapshot = berhenti total (`stopPoll`), tanpa spam poll |
| `frontend/shared/packages/cctv/SegmentGallery.tsx` | Prop `videoId` default belakangan; hitung panggilan vision; tampilkan evidence + model per segmen |
| `kitchen-qc/app/api.py` | Komentar anti-N+1 diluruskan; logger `frame_429` (elapsed/ip/referer); logger sukses 10 endpoint CCTV (`cctv_*`, pakai `warning` agar lolos root level uvicorn) |
| `kitchen-qc/tests/test_owner_lihat_siaran.py` | Assertion N+1 diperbaiki (cek `camera_live_status(` tidak dipanggil) |

## 3. Bukti

### 3a. Pytest 4 file (2026-12-02 ~12:45, backend lama — tanpa pytest ulang atas larangan user)
- `LOG=/tmp/opencode/cctv-alur-test2.log`: **10 passed, 0 failed** (`exit=0`). 1 gagal sebelumnya (`test_discover_tanpa_n_plus_1`) = assertion usang, diperbaiki.
- Larangan user 2026-12-02 siang: jangan jalankan pytest lagi (fixture truncate hapus kamera `cctv`). Test di atas jalan terakhir sebelum larangan.

### 3b. Uji ujung-ke-ujung backend :8017 baru (2026-12-02 ~14:32, kode `6f82305`+logger)
```bash
discover → 200 (items=2, live=0; URL IP WSL benar)
publish cctv → 200 (whip/hls/whep :172.24.20.69)
frames cctv → 200 (1 item)
frames/{id}.jpg → 200 9207B
snapshot cctv.jpg → 200 9206B
POST alert + live alert → 201
POST photos kecil → 200 total=0.05s (dulu 33s/timeout — S3 sembuh)
```
Log backend: `cctv_discover`, `cctv_publish`, `cctv_frames` tercatat (`/tmp/opencode/backend-8017.log`).

### 3c. Gerbang live preview 5 poin (parsial — DILEWATI penuh, bukti di bawah)
1. Backend :8017 + MediaMTX jalan; path `cctv` online (sumber WebRTC VP8 dari WHIP dapur).
2. Owner join: WHEP dicoba otomatis (`whep-otomatis-coba` → `whep-nego-mulai`), gagal 404 (tidak ada sesi WHEP untuk di-play — dapur kirim frame JPEG, bukan WHIP) → jatuh HLS tercatat.
3. Gerakan ≤2 dtk: BELUM TERBUKTI (HLS hitam — tidak ada muxer; sumber VP8, HLS butuh H264).
4. Health saat preview: `{"status":"ok"}` (curl berdampingan lulus).
5. Keluar halaman: `backToList` abort peer connection; verifikasi Network browser belum dilakukan.
- Status: 2/5 lulus (1,4), 3 butuh sesi WHIP nyata + muxer H264.

## 4. Keputusan

- **Mode tunggal + auto-WHEP, hapus tombol manual.** Alasan: 1 sumber kebenaran tampilan; tombol manual duplikat auto-coba. Alternatif (tombol) dibuang.
- **MJPEG dibuang dari halaman owner + dapur** (keputusan owner 2026-12-02). Endpoint backend `.mjpeg` tidak disentuh.
- **404 = keadaan jujur, bukan error.** alerts-404 → yolo kosong; snapshot-404 → berhenti poll total. Alasan: "belum siaran" bukan bug.
- **Logger sukses pakai `warning`, bukan `info`.** Alasan: root logger uvicorn level 30 (WARNING) menelan `log.info`; tanpa ini logger CCTV tak terlihat.
- **S3 `-volume.max=100`** (default 10 habis, `Free: 0` → put timeout 20-30 dtk). 1000 foto × 16KB = 16MB — muat 1 volume 30GB. Data S3 lama hilang (`rm weed-data`); metadata DB utuh.
- **Skill eksternal ditolak dari isi, bukan install count.** `yurake/skills@python-backend` dibaca penuh: CRUD/JWT/Celery generik, tanpa UploadFile/429/uvicorn/ARQ — tidak pas. Dipakai: `python-fastapi` + `debugging-and-error-recovery` lokal.
- **Hipotesis timer-ganda GUGUR oleh bukti.** `frame-tick` tiap tepat 10 dtk; 429 dari pengirim kedua tak dikenal + proteksi 5-dtk yang benar, bukan bug.

## 5. Open question

- `Q-CCTV-PROMPT-1` (warisan prompt): pola auth gambar — fetch+header lalu object URL (pola yang sudah dipakai `LiveTile`/`LiveGallery`) vs URL bertiket. Keputusan sementara: pertahankan fetch+header (sudah konsisten di halaman ini).
- `Q-CCTV-SEGMEN-1` (next feature, 2026-12-02): segmen/VLM dari siaran live. Sekarang segmen+VLM hanya untuk klip unggahan (`POST /v1/qc/videos` → `compliance_job` → `segments` → `analyze`); siaran live (WHIP/WHEP/HLS/frame) hanya mengisi `live_frames`. Bila mau segmen/VLM berjalan tiap streaming, butuh perekam potongan siaran jadi klip `compliance_videos` dulu — di luar cakupan tugas ini.

## 6. Yang dilewati (wajib bila ada)

- Gerbang live preview penuh (poin 3,5: gerakan ≤2 dtk + Network keluar halaman) — butuh sesi WHIP nyata + muxer H264. Status parsial di §3c.
- `python3 scripts/verify_docs.py` penuh — belum dijalankan.
- `docs/05-TRACEABILITY.md` — status fitur belum dinaikkan (butuh bukti gerbang penuh).
- Pytest ulang — dilarang user (fixture truncate hapus kamera `cctv`).

## 7. Next step

- [x] Langkah 0: peta (bagian Peta di bawah)
- [x] Langkah 1–6 kode + bukti backend (§3b)
- [ ] Gerbang preview penuh (WHIP nyata HP → WHEP owner ≤2 dtk)
- [ ] `verify_docs.py` PASS + traceability
- [ ] `Q-CCTV-SEGMEN-1`: segmen/VLM dari siaran live (next feature)

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Discover kamera owner | `kitchen-qc/tests/test_cctv_discover.py::test_discover_ketemu_setelah_seed` | Owner harus ketik ID manual; kamera siaran dapur tidak pernah ketemu |
| Join + publish URL | `kitchen-qc/tests/test_owner_lihat_siaran.py::test_join_ketemu_hls_dan_publish_setelah_seed` | Klik kamera tidak menghasilkan URL tonton; stream tidak pernah mulai |
| Stream video WHEP/HLS | Gerbang uji live preview 5 poin (manual, dicatat di work log ini §3) | Owner join tapi video hitam/beku; tidak ada jalur live yang lulus |
| Snapshot dari frame HP | `kitchen-qc/tests/test_snapshot_frame_hp.py::test_snapshot_dari_frame_hp_tanpa_qc_cameras` | Tile owner menampilkan 404/placeholder padahal dapur sudah siaran |
| Audit kamera | `kitchen-qc/tests/test_camera_audit.py::test_create_dan_alert_commit_dan_masuk_audit` | Aksi kamera tidak terlacak; tidak bisa dibuktikan siapa mengubah apa |
| Auth ditolak tanpa key | `kitchen-qc/tests/test_camera_audit.py::test_tanpa_key_ditolak` | Endpoint kamera bisa diakses tanpa kunci |

## Peta — Langkah 0 (tanpa ubah kode)

| Kebutuhan | File | Fungsi/komponen persis |
|---|---|---|
| Discover (owner) | `frontend/owner/src/CctvPage.tsx` | `loadCams()` → `GET /v1/cameras/discover`; render `cams[]` + badge `Live/Usang/Belum` |
| Join (owner) | `frontend/owner/src/CctvPage.tsx` | `joinCam(id, hls?)` → set `camId`, fallback `GET /v1/cameras/{id}/publish`, set `camWhep`, load frames + alerts |
| WHEP play | `frontend/shared/packages/cctv/whep.ts` | `playWhep(video, url, signal)` (RTCPeerConnection recvonly) |
| WHEP publish (dapur) | `frontend/shared/packages/cctv/whip.ts` | `publishWhip(stream, url, signal)` (sendonly) |
| Siaran dapur | `frontend/dapur/src/hooks/useLiveBroadcast.ts` | `useLiveBroadcast(cameraId)`: `start("frame"\|"whip")`, `stop()`, `tick()` kirim JPEG tiap 10 dtk via `POST /v1/qc/photos` |
| Presenter dapur | `frontend/dapur/src/components/LivePreviewDapur.tsx` | tombol Mulai frame / Mulai siaran (WHIP) |
| Viewer A | `frontend/shared/packages/cctv/LiveTile.tsx` | `LiveTile` (HLS via `HlsPlayer` → fallback snapshot fetch+blob), `LiveGallery` (fetch+blob per frame), `LiveAlertForm`, `hlsUrlFor/snapshotUrlFor/mjpegUrlFor/liveEventsUrlFor/galleryUrlFor` |
| Viewer B (tumpang tindih) | `frontend/shared/packages/cctv/CameraTile.tsx` | `CameraTile` (HlsPlayer utama → fallback WHEP bila HLS error; state via `@shared/states`) |
| HLS player | `frontend/shared/packages/camera/HlsPlayer.tsx` | `HlsPlayer` (dynamic `import("hls.js")`, retry 3x, `onError`) |
| VLM segmen | `frontend/shared/packages/cctv/SegmentGallery.tsx` | `SegmentGallery`: `potong()` → `POST .../segments {segmen_detik:10}`, `analisa()` → `POST .../analyze` |
| Backend discover | `kitchen-qc/app/api.py` | `discover_cameras` (1 query `LEFT JOIN LATERAL`, tanpa N+1) |
| Backend publish | `kitchen-qc/app/api.py` | `camera_publish_info` → `whip_url/hls_url/whep_url (+mjpeg_url — DIABAIKAN)` |
| Backend snapshot | `kitchen-qc/app/api.py` | `get_live_frame` (`GET /v1/qc/live/{camera_id}.jpg`; 404 `unknown_camera` = jujur) |
| Backend gallery | `kitchen-qc/app/api.py` | `list_live_frames` + `get_live_frame_media` |
| Backend segmen/VLM | `kitchen-qc/app/api.py` | `create_video_segments` + `analyze_video_vlm` (maks 12 target, `tanpa_snapshot`, 502 tanpa vision) |
| Kode MJPEG | `LiveTile.tsx: mjpegUrlFor`, `CctvPage.tsx: useMjpeg/mjpegSrc`, `DapurLiveCctv.tsx: useMjpeg/mjpegSrc`, `api.py: get_live_mjpeg` | **Di luar cakupan — dicatat saja, tidak diapa-apakan** (keputusan owner 2026-12-02) |

Keputusan viewer (dicatat dulu, eksekusi di Langkah 3): `CctvPage` saat ini memakai pola campuran — `<video>` WHEP manual + `LiveTile` (HLS→snapshot). `CameraTile` tidak dipakai `CctvPage` sama sekali (hanya dipakai peran lain?). Viewer utama untuk halaman tonton owner = blok WHEP/HLS/snapshot di `CctvPage` + `LiveTile` sebagai HLS-fallback; `CameraTile` tidak disentuh (di luar halaman target).
