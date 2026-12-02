# Alur CCTV: discover → join → live preview → gallery → VLM segmen — 2026-12-02

Status: **Berjalan** · Pemilik: coding-agent
Terkait: `docs/work/2026-12-02-prompt-coding-agent-cctv-alur.md` · `frontend/owner/src/CctvPage.tsx` · `frontend/dapur/src/DapurLiveCctv.tsx` · `frontend/dapur/src/hooks/useLiveBroadcast.ts` · `frontend/shared/packages/cctv/` · `kitchen-qc/app/api.py`

## 1. Tujuan

Implementasikan alur CCTV Meal QC (discover → join 1 klik → live preview WHEP→HLS→snapshot → gallery kamera ter-join → VLM per segmen 10 dtk) sesuai prompt `2026-12-02-prompt-coding-agent-cctv-alur.md`, tanpa menyentuh MJPEG, tanpa endpoint baru, dengan bukti per langkah.

## 2. Perubahan

| File | Perubahan |
|---|---|
| (diisi saat kerja) | |

## 3. Bukti

Hasil perintah verifikasi prompt (4 file test), manual curl, dan gerbang uji live preview 5 poin — dicatat di bawah per langkah 0–6.

## 4. Keputusan

(diisi saat kerja)

## 5. Open question

- `Q-CCTV-PROMPT-1` (warisan prompt): pola auth gambar — fetch+header lalu object URL (pola yang sudah dipakai `LiveTile`/`LiveGallery`) vs URL bertiket. Keputusan sementara: pertahankan fetch+header (sudah konsisten di halaman ini).
- `Q-CCTV-SEGMEN-1` (next feature, 2026-12-02): segmen/VLM dari siaran live. Sekarang segmen+VLM hanya untuk klip unggahan (`POST /v1/qc/videos` → `compliance_job` → `segments` → `analyze`); siaran live (WHIP/WHEP/HLS/frame) hanya mengisi `live_frames`. Bila mau segmen/VLM berjalan tiap streaming, butuh perekam potongan siaran jadi klip `compliance_videos` dulu — di luar cakupan tugas ini.

## 6. Yang dilewati (wajib bila ada)

- (diisi; bila tidak ada: “Tidak ada — semua langkah terverifikasi di §3.”)

## 7. Next step

- [ ] Langkah 0: peta (bagian Peta di bawah)
- [ ] Langkah 1–6 + bukti per langkah
- [ ] Test verbose hijau + `verify_docs.py` PASS, catat eksak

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
