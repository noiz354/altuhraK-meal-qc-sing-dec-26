# Stream nyata: MJPEG live_frames + WHIP HP langsung ke MediaMTX — 2026-12-02

Status: **Selesai + pytest hijau (2 passed)** · Test formal `test_stream_nyata.py` hijau 2026-12-02 ~10:20
Terkait: `GET /v1/qc/live/{id}.mjpeg` · `GET /v1/cameras/{id}/publish` · `whip.ts` · `useLiveBroadcast` · `CctvPage`

## 1. Masalah

- MJPEG kirim placeholder 1x1 (`_placeholder_jpeg`), bukan frame — owner lihat gambar diam.
- HP tidak bisa siaran HLS (browser tidak publish RTSP); tile HLS hanya untuk kamera IP.
- `GET /publish` 500 (`NameError _live`); `GET .mjpeg` 404 `unknown_camera` untuk kamera dari DB.

## 2. Perbaikan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/api.py` | MJPEG baca frame terbaru `live_frames` (S3 → lokal fallback), header `X-Stream: live_frames`; `_camera_known(id, conn)` cek env + tabel `cameras`; endpoint `GET /v1/cameras/{id}/publish` (whip/hls/whep/mjpeg_url, tanpa proxy media) |
| `kitchen-qc/app/config.py` | `MTX_WHIP_URL` (`:19889`) + `MTX_HLS_URL` (`:19888`) via env |
| `frontend/shared/packages/cctv/whip.ts` | Baru: `publishWhip(stream, url, signal)` — WebRTC sendonly lawan `whep.ts` |
| `frontend/dapur/.../useLiveBroadcast.ts` | `start("frame"\|"whip")`: frame = POST monitoring 10 dtk (hemat); whip = `getUserMedia` → `GET /publish` → `publishWhip` langsung ke MediaMTX |
| `frontend/dapur/.../LivePreviewDapur.tsx` | 2 tombol: `Mulai frame` + `Mulai siaran` |
| `frontend/owner/.../CctvPage.tsx` | `joinCam` ambil `/publish` → simpan `whep_url`; tombol `Putar WebRTC` (`playWhep`); MJPEG pakai `?rung=L4`; tombol `← Daftar kamera`; galeri refresh 15 dtk |
| `kitchen-qc/tests/test_stream_nyata.py` | Baru: 2 test (publish 200 + URL; mjpeg 200 + boundary nyata) |

Tidak diubah: kontrak rung L3/L4 MJPEG, allowlist SSRF snapshot, `whep.ts` play.

## 3. Bukti (produksi :8017)

```bash
curl -s -H "X-Api-Key: dev-admin-token" http://127.0.0.1:8017/v1/cameras/cctv/publish
# 200 {"camera_id":"cctv","whip_url":"http://127.0.0.1:19889/cctv/whip","hls_url":"http://127.0.0.1:19888/cctv/index.m3u8","whep_url":"http://127.0.0.1:19889/cctv/whep","mjpeg_url":"/v1/qc/live/cctv.mjpeg?rung=L4"}

curl -s -H "X-Api-Key: dev-admin-token" "http://127.0.0.1:8017/v1/qc/live/cctv.mjpeg?rung=L4"
# HTTP 200, x-stream: live_frames, content-type: multipart/x-mixed-replace; boundary=mealqc-frame
```

Background TestClient: `daftar 201` + `mjpeg 200 ... live_frames` + boundary `--mealqc-frame image/jpeg` (job `sh_234bec...`).

`tsc` dapur bersih; owner bersih (selain error lama `AdminTable` React 19 vs 18, tidak tersentuh).

## 4. Keputusan

- **Backend hanya bagi URL, media tidak lewat backend.** Alasan: user minta tanpa backend di jalur media; WHIP/WHEP/HLS langsung browser↔MediaMTX, MJPEG baca frame yang memang lewat backend (monitoring).
- **MJPEG tetap butuh `?rung=L4`.** Alasan: kontrak rung dipertahankan; frontend sudah pasang otomatis.
- **`_camera_known(id, conn)` terima conn eksplisit.** Alasan: `conn` global dibuat di `create_app` (baris 758), fungsi modul tidak bisa akses langsung.

## 5. Perintah

```bash
# Backend sudah jalan :8017 (kode baru). Bila restart: ENV=LOCAL DATABASE_URL=... uvicorn app.api:create_app --factory --port 8017
# Dapur :5174 → tab Pantau → Mulai siaran (WebRTC) atau Mulai frame (hemat)
# Owner :5173 → Pantau dapur → Muat kamera → klik cctv → Putar WebRTC (atau Tampilkan mjpeg)
VITE_HLS_TARGET=http://127.0.0.1:19888 npm run dev -- --host 127.0.0.1 --port 5173
```

## 6. Yang dilewati

- pytest formal `test_stream_nyata.py` hijau (2 passed, 62 dtk — termasuk tunggu rate-limit).
- Uji WHIP nyata HP→MediaMTX belum (butuh browser + kamera + port 19889 dari HP).
- Full pytest + verify_docs tidak dijalankan.

## 7. Next step

- [x] MJPEG nyata + publish-info + WHIP/WHEP + curl produksi 200
- [x] pytest `test_stream_nyata` hijau (2 passed) setelah rate-limit reda
- [ ] Uji siaran WHIP dari HP nyata + `Putar WebRTC` owner
- [ ] Q-DISC-1: snapshot rutin agar badge Live jujur

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| MJPEG nyata | `test_stream_nyata.py::test_mjpeg_nyata_baca_frame_bukan_placeholder` | Owner lihat gambar diam/404 |
| Publish-info WHIP | `test_stream_nyata.py::test_publish_info_bagi_url_tanpa_proxy_media` | HP tidak tahu URL siaran; WebRTC mati |

## 10. Aturan test: seed dulu di dalam test (2026-12-02 siang)

Temuan user: TestClient pakai DB yang sama dengan backend (lokal :5433, bukan docker).
Fixture `conftest._truncate_tables` (autouse) truncate `cameras` + `live_frames` tiap test.
Akibat: seed via backend lalu verifikasi via pytest = data hilang = discover kosong.

Aturan: setiap test CCTV/live WAJIB seed (daftar kamera + POST frame monitoring)
di dalam test sendiri. Test kontrak string-kode tetap boleh tanpa DB.
Diperbaiki: `test_cctv_discover` (+1 e2e), `test_owner_lihat_siaran` (+1 e2e,
sekaligus ganti pola N+1 DISTINCT jadi LATERAL tunggal).

## 11. Discover hijau via skill DB (2026-12-02 ~11:30)

2 test e2e `test_discover_ketemu_setelah_seed` + `test_join_ketemu_hls_dan_publish_setelah_seed`:
**2 passed** (41 dtk). Akar dua kegagalan = tipe UNION (integer vs boolean,
timestamptz vs text) — diperbaiki dengan cast eksplisit sesuai skill
`design-postgres-tables` + `supabase-postgres-best-practices` (baca skema dulu,
bukan coba-coba). Aturan seed-dulu (user) + verbose wajib (AGENTS.md §2) berlaku.
