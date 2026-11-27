# RESEARCH — Live Streaming Dapur (T1/T2/T3)

**MODE A** (HTTP + shell + tulis file). Semua `owner/repo` di bawah berasal dari
`docs/research/data/live-streaming-candidates.json` yang dihasilkan
`scripts/scout_live_streaming.py` pada 2026-11-27, lalu diverifikasi ulang lewat
`GET /repos/{owner}/{repo}`, `/readme`, `/git/trees`, `/contents` (authenticated,
5000 req/jam). Tidak ada repo dari ingatan.

Konteks yang dihormati: `docs/archive/USER-JOURNEY-AND-UX.md:56` mencatat live
streaming berbiaya *"sangat tinggi — butuh ingest RTSP"*. Dokumen ini tidak
mengulang penolakan itu; ia menunjukkan **tingkat mana** yang benar-benar butuh RTSP.

---

## §1 Pencarian

| Hal | Nilai |
|---|---|
| Query dijalankan | 22 (5 cluster) |
| Respons API | 142 kandidat, dedup by `full_name` |
| Per cluster | T1 35 · T2 27 · T3 12 · PRIV 43 · OFFL 25 |
| Filter relevansi | **ditolak** bila `name`+`description` tidak memuat kata kunci tier (topic-only = sirkular) |
| Dibuang setelah review | **125** dari 142 |
| Dinilai penuh (§2) | **17** |

Yang ditolak dan alasannya (contoh, bukan daftar penuh):

| Repo | Alasan buang |
|---|---|
| `Ullaakut/cameradar` | alat menyerang kredensial RTSP, bukan mengangkut frame |
| `s60sc/ESP32-CAM_MJPEG2SD`, `arkhipenko/*` | butuh hardware ESP32 yang tidak ada di dapur |
| `data-privacy-stack/presidio`, `GreenmaskIO/greenmask`, `Rizzo-AI-Academy/rizzo-pii` | anonimisasi **teks**, bukan piksel |
| `yakhyo/uniface`, `hukkelas/DeepPrivacy`, `chi0tzp/FALCO` | riset wajah/generatif; menambah model, tidak menjawab streaming |
| `jaityron/new-pac-wiki`, `chikitang/A`, `NhaPhatHanh/github` | isi repo = dump HTML halaman GitHub |
| `mathieudutour/redux-queue-offline`, `helfer/apollo-link-queue`, `carvajalconsultants/apollo-link-offline` | antrean GraphQL/Redux, bukan antrean frame |
| `blueimp/jQuery-File-Upload`, `FineUploader/fine-uploader` | ARCHIVED |
| `aws-samples/amazon-rekognition-video-analyzer` | ARCHIVED + memanggil AWS Rekognition → melanggar P1 |
| `gowvp/owl` | README menyebut "本地 YOLO 检测" → inferensi lokal di edge (P1-KONFLIK) |
| `reolink/reolink-cli` | tidak ada `src/` di repo: hanya `checksums/`, `container/`, `skills/` — source tidak dapat diaudit walau lisensi Apache-2.0 |
| `slynn1324/BambuP1Streamer`, `kaloyaan/reframe` | domain lain (printer 3D, kamera e-paper) |

---

## §2 Penilaian per repo

Format: transport · sumber kamera · latency · bandwidth · TURN · auth · GPU · baris kode inti.
`tidak terverifikasi` = repo tidak menyatakannya dan saya tidak mengukurnya.

### T1 — Snapshot polling

#### pikvm/ustreamer — T1 — ★ 2.046 — GPL-3.0 — push 2026-11

**Alur data:** kamera V4L2 (USB/CSI) → MJPEG-HTTP atau H.264 → browser `<img>`/Janus

**Transport:** MJPEG over HTTP (`/stream`) + JPEG tunggal (`/snapshot`) + H.264 via Janus WebRTC
**Sumber kamera:** V4L2 saja (USB/CSI). **Bukan** RTSP.
**Latency diklaim:** `tidak terverifikasi` — README hanya memperingatkan proxy Nginx menambah latency karena buffering
**Bandwidth per penonton:** MJPEG `tidak terverifikasi`; H.264 default `h264_bitrate = 5000` Kbps (`stream.c`)
**Butuh TURN/STUN?** Tidak untuk MJPEG. Ya bila dipakai jalur WebRTC/Janus.
**Auth:** tidak ditemukan di README → `tidak terverifikasi`
**Jalan tanpa GPU?** Ya (C murni, encode H.264 lewat `ffmpeg` bila perlu)
**Baris kode inti:** `src/ustreamer/http/server.c` → `_http_callback_snapshot` / `_http_send_snapshot`
(`evhttp_set_cb(run->http, "/snapshot", _http_callback_snapshot, …)`); MJPEG di `_http_callback_stream`

**Yang bisa diambil:** dua endpoint dari satu proses: `/snapshot` (T1) dan `/stream` (T2), dengan satu frame buffer bersama — klien yang lambat tidak menghambat kamera. Pola "frame terbaru di memori, kirim ke klien yang minta" bisa ditiru di FastAPI tanpa dependency baru.
**Yang harus ditolak:** GPL-3.0 (menular ke layanan yang didistribusikan), dan input hanya V4L2 — kamera SPPG adalah RTSP/ONVIF, bukan USB.
**Kalau proyek hanya sanggup T1:** ya, `/snapshot` adalah bentuk persis T1. Ambil idenya, jangan kodenya.

#### cvsandbox/cam2web — T1 — ★ 204 — GPL-2.0 — push 2024-03 — `STALE`

**Alur data:** kamera (V4L2/directshow) → C++ proses → MJPEG stream **atau** URL JPEG per frame → browser

**Transport:** MJPEG + JPEG tunggal per URL
**Sumber kamera:** V4L2 / DirectShow (Windows)
**Latency diklaim:** `tidak terverifikasi`
**Bandwidth per penonton:** `tidak terverifikasi`
**Butuh TURN/STUN?** Tidak
**Auth:** HTTP **digest** authentication, dengan peran terpisah "view" vs "ubah setting" (dari README)
**Jalan tanpa GPU?** Ya
**Baris kode inti:** `src/core/XWebServer.cpp` → `MangooseWebRequest` / `MangooseWebResponse`, `Send`, `SendChunk`

**Yang bisa diambil:** satu URL yang mengembalikan **satu JPEG** sudah cukup jadi T1; tidak perlu protokol stream. Auth digest + pemisahan peran view/setting adalah pola minimal untuk "siapa boleh melihat dapur".
**Yang harus ditolak:** GPL-2.0, C++ + mongoose, STALE 2,5 tahun, dan input bukan RTSP.
**Kalau proyek hanya sanggup T1:** ya — ini justru contoh paling dekat dengan T1 yang dibutuhkan.

#### niqdev/ipcam-view — T1 — ★ 436 — MIT — push 2026-10

**Alur data:** kamera IP → MJPEG-HTTP → klien Android (parse boundary multipart) → SurfaceView

**Transport:** MJPEG over HTTP, dibaca manual sebagai multipart `image/jpeg`
**Sumber kamera:** RTSP/HTTP IP camera (yang mengekspos MJPEG), atau snapshot
**Latency diklaim:** `tidak terverifikasi`
**Bandwidth per penonton:** `tidak terverifikasi` (ada `showFps()` untuk mengukur di perangkat)
**Butuh TURN/STUN?** Tidak
**Auth:** dari URL stream (Basic/Digest di URL) — tidak ada lapisan auth sendiri
**Jalan tanpa GPU?** Ya
**Baris kode inti:** `mjpeg-view/src/main/java/com/github/niqdev/mjpeg/MjpegInputStream.kt` (parse boundary), `MjpegView.kt`, `IpCamSnapshotActivity.kt` (jalur snapshot)

**Yang bisa diambil:** bukti bahwa `<img>` tidak bisa membaca MJPEG tanpa parser multipart khusus — di Android repo ini menulis parser-nya sendiri; di browser hal yang sama harus dilakukan `mjpeg-streamer` sisi server + `<img src>`. Ini yang membuat MJPEG tetap "T2 murah" (tanpa JS parser).
**Yang harus ditolak:** library klien Android; proyek ini merender di browser, bukan aplikasi native.
**Kalau proyek hanya sanggup T1:** ya — kelas `IpCamSnapshotActivity` menunjukkan jalur snapshot terpisah yang tidak butuh parser stream sama sekali.

#### agsh/onvif — T1 — ★ 796 — MIT — push 2026-11

**Alur data:** kamera ONVIF → SOAP `GetSnapshotUri` → URL JPEG → HTTP GET (Digest) → file/gambar

**Transport:** SOAP ONVIF (WS-Security) + HTTP GET JPEG
**Sumber kamera:** RTSP/ONVIF IP camera (CCTV SPPG)
**Latency diklaim:** `tidak terverifikasi`
**Bandwidth per penonton:** `tidak terverifikasi` (satu JPEG per permintaan)
**Butuh TURN/STUN?** Tidak
**Auth:** WS-Security (SOAP) + HTTP Digest untuk unduh JPEG — ditunjukkan di `innerDocs/auth.md`
**Jalan tanpa GPU?** Ya
**Baris kode inti:** `examples/media.snapshot.ts` → `headersToRaw()` + satu `fetch` GET; komentar sumber: *"ONVIF only returns a snapshot URL; downloading the image is plain HTTP"*, *"no built-in `fetchSnapshot`"*

**Yang bisa diambil:** inilah kunci T1 untuk CCTV — **tidak perlu RTSP sama sekali**. ONVIF memberi URL snapshot, lalu satu `httpx.get()` mengambil JPEG. Tanpa ffmpeg, tanpa transcoder, tanpa port 554.
**Yang harus ditolak:** TypeScript/Node (proyek ini Python) dan WS-Security SOAP di Python tidak ada padanan siap pakai — kalau kamera tidak punya URL snapshot HTTP, jalur ini buntu.
**Kalau proyek hanya sanggup T1:** ya — ini satu-satunya jalur T1 yang benar-benar menyentuh CCTV RTSP/ONVIF.

#### DigitallyRefined/android-ip-camera — T1 — ★ 554 — MIT — push 2026-11

**Alur data:** kamera HP (CameraX/Camera1) → encoder MJPEG atau H.264 → server HTTP di dalam HP → browser/RTSP client

**Transport:** MJPEG-HTTP, RTSP (H.264+AAC), ONVIF snapshot, TLS
**Sumber kamera:** kamera HP Android (bukan RTSP)
**Latency diklaim:** `tidak terverifikasi`
**Bandwidth per penonton:** `tidak terverifikasi`
**Butuh TURN/STUN?** Tidak
**Auth:** login + TLS (`rtsps://`, sertifikat otomatis) — dari README
**Jalan tanpa GPU?** Ya (encode di perangkat, tanpa model ML)
**Baris kode inti:** `app/src/main/kotlin/…/helpers/MjpegStreamingEncoder.kt`, `helpers/AndroidRtspHost.kt`, `StreamingService.kt`

**Yang bisa diambil:** bukti bahwa HP kru bisa **menjadi** kamera jaringan (MJPEG+RTSP) tanpa server tambahan; masuk akal bila dapur tidak punya CCTV dan satu HP bisa dipasang tetap.
**Yang harus ditolak:** ini aplikasi Android, bukan komponen FastAPI; memasang HP permanen sebagai CCTV menambah perangkat yang harus dirawat.
**Kalau proyek hanya sanggup T1:** ya — HP yang sama bisa mem-POST JPEG tiap N detik; aplikasi ini hanya membuktikan kameranya bisa, bukan bahwa streamnya perlu.

### T2 — Stream HTTP

#### ccrisan/streameye — T2 — ★ 281 — GPL-3.0 — push 2022-06 — `STALE`

**Alur data:** `ffmpeg … -f mjpeg -` (pipe stdin) → streameye → MJPEG ke banyak klien HTTP

**Transport:** MJPEG over HTTP, banyak klien simultan
**Sumber kamera:** apa pun yang bisa ditulis ffmpeg ke stdout (V4L2, file, **termasuk `rtsp://`**)
**Latency diklaim:** `tidak terverifikasi`
**Bandwidth per penonton:** `tidak terverifikasi`
**Butuh TURN/STUN?** Tidak
**Auth:** tidak ada (README tidak menyebut) → `tidak terverifikasi`
**Jalan tanpa GPU?** Ya; `-c copy` melewatkan re-encode bila kamera sudah MJPEG
**Baris kode inti:** `streameye.c` → `init_server()`, `wait_for_client()`; frame dibaca dari stdin dan disiarkan ke semua `client_t`

**Yang bisa diambil:** model "satu proses ffmpeg, banyak penonton" — ffmpeg menarik `rtsp://`, streameye menyiarkan. Di FastAPI padanannya: satu task ffmpeg → `asyncio.Queue` frame terbaru → `StreamingResponse(multipart/x-mixed-replace)`.
**Yang harus ditolak:** GPL-3.0, C, STALE 4 tahun, tanpa auth.
**Kalau proyek hanya sanggup T1:** sebagian — pola "satu penarik, banyak pembaca" tetap berlaku, tapi nilainya hilang karena T1 tidak menyiarkan.

#### harlanc/xiu — T2 — ★ 2.344 — MIT — push 2026-10

**Alur data:** RTSP/RTMP masuk → xiu (Rust) → HLS / HTTP-FLV / HTTP-TS / WebRTC keluar → browser

**Transport:** RTSP→HTTP-FLV/HLS/HTTP-TS/WebRTC (README: *"Support protocol conversion from RTSP to RTMP/HLS/HTTP-FLV"*)
**Sumber kamera:** RTSP, RTMP, file
**Latency diklaim:** `tidak terverifikasi`
**Bandwidth per penonton:** `tidak terverifikasi`
**Butuh TURN/STUN?** Tidak untuk HLS/HTTP-FLV/HTTP-TS; ya bila memakai keluaran WebRTC
**Auth:** `tidak terverifikasi` (README menyebut "secure", tanpa detail di cuplikan)
**Jalan tanpa GPU?** Ya
**Baris kode inti:** `protocol/rtmp/src/remuxer/rtsp2rtmp.rs` (RTSP→RTMP), `protocol/hls/src/flv2hls.rs` + `protocol/hls/src/server.rs` (HLS)

**Yang bisa diambil:** bukti bahwa RTSP→HLS/FLV adalah **remux**, bukan transcode — murah CPU. Kalau nanti butuh T2, ini alasan memilih HLS/FLV daripada MJPEG (bitrate jauh lebih kecil).
**Yang harus ditolak:** binary Rust terpisah yang harus di-deploy dan dioperasikan; menambah satu service + port di samping FastAPI.
**Kalau proyek hanya sanggup T1:** tidak — seluruh nilainya ada di konversi protokol, yang tidak dipakai T1.

#### video-dev/hls.js — T2 — ★ 17.068 — `NO-LICENSE` (`spdx_id: NOASSERTION`) — push 2026-11

**Alur data:** server HLS (`.m3u8` + `.ts`) → hls.js (MSE) → `<video>` di browser

**Transport:** HLS via Media Source Extensions
**Sumber kamera:** tidak ada (murni pemutar)
**Latency diklaim:** `tidak terverifikasi` di README (HLS pada dasarnya segmentasi; angka latency bergantung konfigurasi LL-HLS server)
**Bandwidth per penonton:** `tidak terverifikasi`
**Butuh TURN/STUN?** Tidak
**Auth:** tidak ada (urusan server: signed URL / cookie)
**Jalan tanpa GPU?** Ya, tapi butuh dukungan MSE di browser Android lama
**Baris kode inti:** `src/config.ts` → `mergeConfig()` (parameter buffer/latency), inti pemutaran di `src/controller/*`

**Yang bisa diambil:** satu-satunya cara `<video>` memutar HLS di Chrome Android tanpa native support adalah library ini; ia juga mengekspos `liveSyncDurationCount` untuk menekan latency.
**Yang harus ditolak:** `spdx_id` GitHub = `NOASSERTION` → tagger menandainya `NO-LICENSE`; wajib cek file `LICENSE` sebelum dipakai. Menambah bundel JS ke halaman yang sekarang tanpa build step.
**Kalau proyek hanya sanggup T1:** tidak terpakai; T1 memakai `<img>` + JPEG.

#### illuspas/Node-Media-Server — T2 — ★ 6.243 — Apache-2.0 — push 2026-10

**Alur data:** RTMP/RTSP masuk → Node → HTTP-FLV / HLS / WebSocket-FLV → browser

**Transport:** RTMP, HTTP-FLV, WebSocket-FLV, HLS
**Sumber kamera:** RTMP push (HP), RTSP
**Latency diklaim:** `tidak terverifikasi`
**Bandwidth per penonton:** `tidak terverifikasi`
**Butuh TURN/STUN?** Tidak
**Auth:** `tidak terverifikasi`
**Jalan tanpa GPU?** Ya
**Baris kode inti:** `src/node_media_server.js` (entri), `src/core/rtmp/*` (handshake/pesan RTMP)

**Yang bisa diambil:** pola "HP push RTMP → server remux ke FLV" adalah jalur termurah membuat HP jadi kamera live (encoder HP sudah H.264, server hanya membungkus ulang).
**Yang harus ditolak:** runtime Node terpisah; proyek ini satu proses FastAPI. Dan T2 tetap 19× kuota T1 (lihat §3.1).
**Kalau proyek hanya sanggup T1:** tidak.

### T3 — Real-time penuh

#### peers/peerjs — T3 — ★ 13.524 — MIT — push 2026-02

**Alur data:** kamera HP (`getUserMedia`) → PeerJS → WebRTC P2P → browser penonton; sinyal lewat server PeerJS

**Transport:** WebRTC (DTLS/SRTP), signaling WebSocket
**Sumber kamera:** kamera HP / `MediaStream` apa pun
**Latency diklaim:** `tidak terverifikasi` (tidak ada angka di README)
**Bandwidth per penonton:** `tidak terverifikasi`
**Butuh TURN/STUN?** **Ya.** README: konfigurasi `iceServers` diserahkan ke pemakai; tanpa TURN, panggilan gagal pada NAT simetris/CGNAT operator seluler Indonesia.
**Auth:** PeerJS `key`/`id` (bukan otorisasi pengguna); TURN butuh kredensial sendiri
**Jalan tanpa GPU?** Ya
**Baris kode inti:** `lib/dataconnection/StreamConnection/StreamConnection.ts` (jalur media), `lib/peer.ts` (entry `Peer`), server signaling di `lib/server/`

**Yang bisa diambil:** API `peer.call(id, stream)` adalah jalur terpendek HP→browser bila T3 dipilih; server signaling-nya kecil dan bisa di-host bersama FastAPI.
**Yang harus ditolak:** menambah TURN (biaya + operasi) dan dua arah WebRTC; untuk "pengawas melihat dapur", P2P tidak memberi keuntungan dibanding satu frame tiap 15 detik.
**Kalau proyek hanya sanggup T1:** tidak terpakai.

#### Streamedian/html5_rtsp_player — T3 — ★ 2.733 — Apache-2.0 — push 2024-01 — `STALE`

**Alur data:** kamera RTSP → **proxy WebSocket** (rtsp-socket-proxy) → RTSP client di JS → canvas/RTP

**Transport:** RTSP di atas WebSocket, didekode di browser
**Sumber kamera:** RTSP/ONVIF
**Latency diklaim:** README menyebut transcoding server konvensional "may suffer from big latency" — angka: `tidak terverifikasi`
**Bandwidth per penonton:** `tidak terverifikasi`
**Butuh TURN/STUN?** Tidak (WebSocket), tapi butuh **proxy RTSP** terpisah
**Auth:** `tidak terverifikasi`
**Jalan tanpa GPU?** Ya, tapi dekode H.264 di JS di Android kelas bawah = CPU-bound
**Baris kode inti:** `src/client/rtsp/stream.js` → `sendSetup()`, `start()`, `sendKeepalive()` (sesi RTSP dari browser)

**Yang bisa diambil:** bukti konkret bahwa browser **tidak bisa** membuka RTSP langsung — repo ini harus menulis klien RTSP penuh di JS plus proxy, hanya untuk menghindari transcoding.
**Yang harus ditolak:** STALE sejak 2024-01, butuh proxy terpisah, dan dekode di JS membebani HP murah. Menjawab pertanyaan yang tidak ditanyakan (menonton stream mentah tanpa server).
**Kalau proyek hanya sanggup T1:** tidak.

#### mrlt8/docker-wyze-bridge — T3 — ★ 3.291 — AGPL-3.0 — push 2026-11

**Alur data:** kamera (Wyze) → bridge Python → mediamtx → WebRTC / RTSP / RTMP / LL-HLS → klien

**Transport:** WebRTC, RTSP, RTMP, HLS/LL-HLS (semua lewat mediamtx)
**Sumber kamera:** kamera Wyze (vendor-specific); pola bridge-nya umum
**Latency diklaim:** `tidak terverifikasi` (menyebut "LL-HLS" tanpa angka)
**Bandwidth per penonton:** `tidak terverifikasi`
**Butuh TURN/STUN?** Ya untuk WebRTC (mediamtx butuh ICE; README memakai `WB_AUTH` untuk auth, bukan TURN)
**Auth:** `WB_AUTH` (login dasar) di depan UI/stream
**Jalan tanpa GPU?** Ya
**Baris kode inti:** `app/wyzebridge/stream.py` → `class StreamManager` (`start`, `health_check`, `rtsp_snapshots`), `app/wyzebridge/mtx_server.py` → `class MtxInterface` (tulis config mediamtx), `app/static/webrtc.js`

**Yang bisa diambil:** pola paling jujur untuk T3: **jangan tulis WebRTC sendiri** — serahkan ke mediamtx, bridge hanya menulis config dan mengelola proses (`MtxInterface.set/add`). Juga: `SNAPSHOT_INT` menunjukkan snapshot berkala dijalankan **di samping** stream, bukan sebagai pengganti.
**Yang harus ditolak:** AGPL-3.0, dan arsitekturnya = 2 container + 4 protokol keluar untuk kebutuhan "melihat dapur".
**Kalau proyek hanya sanggup T1:** ya, sebagian — pola snapshot berkala + retensi (`SNAPSHOT_KEEP`) bisa ditiru tanpa mediamtx.

### Privasi

#### ORB-HD/deface — T2 (post-processing file; bukan streaming) — ★ 1.644 — MIT — push 2024-10 — `STALE`

**Alur data:** video/frame/kamera → OpenCV/ONNX deteksi wajah (CenterFace) → blur → video keluar

**Transport:** bukan transport; CLI file/kamera
**Sumber kamera:** file video, atau kamera lokal (`--preview`)
**Latency diklaim:** `tidak terverifikasi`
**Bandwidth per penonton:** tidak berlaku
**Butuh TURN/STUN?** Tidak
**Auth:** tidak ada
**Jalan tanpa GPU?** **Ya** — backend default `opencv` (CPU), `onnxrt` opsional; README: `--backend {auto,onnxrt,opencv}`
**Baris kode inti:** `deface/deface.py` (CLI + loop frame), `deface/centerface.py` + `deface/centerface.onnx` (detektor, model ikut repo)

**Yang bisa diambil:** model ONNX ikut di dalam repo (tanpa unduh tambahan) dan jalan di CPU — satu-satunya kandidat privasi yang bisa dipakai offline di server tanpa GPU.
**Yang harus ditolak:** STALE 2 tahun, CLI bukan library, dan menjalankannya berarti **inferensi lokal** (lihat §3.3 — butuh keputusan eksplisit, bukan diam-diam).
**Kalau proyek hanya sanggup T1:** ya, dan justru paling relevan: T1 menerima JPEG, jadi blur bisa dijalankan sekali per frame sebelum disimpan/retensi.

#### mrousavy/FaceBlurApp — T2 (on-device realtime) — ★ 179 — `NO-LICENSE` — push 2025-07

**Alur data:** kamera HP → VisionCamera Frame Processor → MLKit face detect → Skia blur → preview/rekaman

**Transport:** frame processor native (bukan jaringan)
**Sumber kamera:** kamera HP
**Latency diklaim:** README: *"runs on both iOS and Android at 60-120 FPS"*, aplikasi dibangun dalam 25 menit
**Bandwidth per penonton:** tidak berlaku
**Butuh TURN/STUN?** Tidak
**Auth:** tidak ada
**Jalan tanpa GPU?** Tidak — README: *"MLKit models are built with native code and use GPU-acceleration"*
**Baris kode inti:** `app/App.tsx`

**Yang bisa diambil:** bukti bahwa blur wajah realtime hanya layak **di perangkat** (memakai GPU HP), bukan di server — jadi blur di server untuk T1 berarti biaya CPU per frame.
**Yang harus ditolak:** `NO-LICENSE` (tidak ada izin pakai), React Native, dan butuh GPU.
**Kalau proyek hanya sanggup T1:** tidak — T1 mengirim frame ke server; blur di klien berarti frame tidak bisa dipakai untuk QC.

### Antrean offline

#### tus/tus-resumable-upload-protocol — T1 — ★ 1.745 — MIT — push 2026-10

**Alur data:** klien (browser/aplikasi) → HTTP `PATCH` chunk ber-offset → server menyimpan bagian yang sudah diterima

**Transport:** HTTP/1.1 resumable (bukan streaming video)
**Sumber kamera:** tidak ada (protokol)
**Latency diklaim:** tidak berlaku
**Bandwidth per penonton:** tidak berlaku; overhead per chunk = 1 header
**Butuh TURN/STUN?** Tidak
**Auth:** diserahkan ke aplikasi (`Authorization` header)
**Jalan tanpa GPU?** Ya
**Baris kode inti:** spec `protocol.md` (repo hanya 8 file: spec + contoh)

**Yang bisa diambil:** satu-satunya bagian yang benar-benar dibutuhkan untuk 3G: **offset**. Klien mengirim `Upload-Offset`, server menjawab berapa byte yang sudah diterima — retry tidak mengulang frame yang sudah masuk.
**Yang harus ditolak:** protokolnya butuh endpoint `POST`/`HEAD`/`PATCH`/`DELETE` sendiri; `POST /v1/qc/photos` yang sekarang tidak punya konsep offset.
**Kalau proyek hanya sanggup T1:** ya, tapi hanya bila frame diantrekan > 1 per sesi. Untuk 1 frame/15 dtk, idempotency key sederhana sudah cukup.

#### UrbanVue/linked_camera — T1 — ★ 54 — GPL-3.0 — push 2026-08

**Alur data:** kamera HP → file di storage → antrean persisten (`SharedPreferences` URI) → upload ke Nextcloud saat jaringan kembali

**Transport:** HTTP upload ke Nextcloud (WebDAV)
**Sumber kamera:** kamera HP Android
**Latency diklaim:** `tidak terverifikasi`
**Bandwidth per penonton:** tidak berlaku; README menyebut bitrate video 100 kbps–200 Mbps (bukan untuk foto)
**Butuh TURN/STUN?** Tidak
**Auth:** token Nextcloud di URL/preferensi
**Jalan tanpa GPU?** Ya
**Baris kode inti:** `app/src/main/java/com/linkedcamera/app/NextcloudUploadService.java` → `IntentService` dengan `PREF_UPLOAD_QUEUE`, `ACTION_PROCESS_QUEUE`, `startUpload()`

**Yang bisa diambil:** nama yang tepat untuk pola yang dibutuhkan: antrean URI persisten + `IntentService` yang memproses ulang saat jaringan kembali; foto tetap ada setelah aplikasi ditutup.
**Yang harus ditolak:** GPL-3.0, Android native, backend Nextcloud (bukan FastAPI).
**Kalau proyek hanya sanggup T1:** ya — ini pola antrean T1 di sisi klien, apa pun servernya.

#### 23/resumable.js — T1 — ★ 4.725 — MIT — push 2024-02 — `STALE`

**Alur data:** `File` di browser → potong chunk → `POST` multipart per chunk → `GET testTarget` untuk cek chunk yang sudah ada

**Transport:** HTTP multipart chunked
**Sumber kamera:** tidak ada (menerima `File`/`Blob`, termasuk hasil `canvas.toBlob()`)
**Latency diklaim:** tidak berlaku
**Bandwidth per penonton:** tidak berlaku
**Butuh TURN/STUN?** Tidak
**Auth:** `headers`/`query` diserahkan pemakai (contoh di README: `upload_token`)
**Jalan tanpa GPU?** Ya
**Baris kode inti:** `resumable.js` → `Resumable.prototype.uploadNextChunk`, `ResumableChunk.send`, `testTarget`

**Yang bisa diambil:** pola `testTarget` (tanya server "chunk ini sudah ada?") lebih murah daripada protokol offset penuh — satu `HEAD`/`GET` per frame, cocok untuk FastAPI satu endpoint.
**Yang harus ditolak:** STALE 2,5 tahun, dan pendekatannya chunk-per-frame tidak terpakai untuk JPEG 50 KB (satu frame = satu request).
**Kalau proyek hanya sanggup T1:** ya, untuk sisi browser: blob dari canvas → `POST` dengan idempotency key, retry bila gagal.

---

## §3 Lima jawaban wajib

### 3.1 Rekomendasi tingkat

**Rekomendasi: T1.** Bukan karena T2/T3 mustahil, tapi karena angka kuotanya.

| Pertanyaan | Jawaban |
|---|---|
| **Latency yang benar-benar dibutuhkan** | **≤ 10 detik**, bukan < 1 detik. Kru memantau apakah proses masak berjalan (bukan mengemudikan alat); keputusan yang diambil adalah "revisi menu / pengalihan sisa / tindak lanjut insiden" — siklus keputusan berjam-jam, jadi staleness 5–15 dtk tidak mengubah keputusan. Angka < 1 dtk hanya dibutuhkan bila ada operator mengendalikan sesuatu secara remote — tidak ada di alur ini. |
| **Bandwidth per penonton di T1** | 1 frame / 20 dtk, JPEG 640×480 q70: **median 51 933 B, maks 72 334 B** (terukur, 4 foto fixture — `docs/research/data/live-frame-sizes.json`). Dengan maks: 72 334 × 3 frame/menit = 217 KB/menit = **≈ 29 kbps**; **13,0 MB/jam**; **≈ 78 MB per 6 jam masak**. Foto SPPG lapangan belum diukur (`Q-F11-1/2`). |
| **Kamera di demo** | **1** (HP kru, `getUserMedia` → `canvas.toBlob` → `POST`). Kamera kedua (RTSP tiruan dari file lewat ffmpeg) hanya bila waktu memungkinkan; demo harus tetap jalan dengan 1. |
| **Yang hilang kalau turun satu tingkat** (T2→T1) | Kehilangan **gerak**: tak bisa membedakan "sedang diaduk" vs "diam di wadah", tak bisa melihat uap/gelembung sebagai tanda proses, tak bisa menangkap insiden yang berlangsung antar-frame. Yang tetap didapat: warna, porsi, kebersihan, posisi ompreng — semua yang dinilai QC. |
| **Yang didapat kalau naik satu tingkat** (T1→T2) | Persepsi gerak 1–5 dtk, dan **pengurangan kuota** bila memakai HLS/FLV, bukan MJPEG: HLS 480p 500 kbps = 225 MB/jam vs MJPEG 640×480 5 fps = 900 MB/jam. |

**Aritmetika kuota (6 jam masak/hari):**

| Tingkat | Konfigurasi | Per jam | Per hari (6 jam) |
|---|---|---|---|
| T1 | JPEG 72 334 B @ 1/20 dtk (L2, terukur) | 13,0 MB | **78 MB** |
| T1 | JPEG 72 334 B @ 1/5 dtk | 52 MB | 312 MB |
| T1 | JPEG 129 874 B @ 1/5 dtk (L4, terukur) | 93,5 MB | 561 MB |
| T2 | MJPEG 320×240, 15 KB @ 5 fps | 270 MB | 1,6 GB |
| T2 | MJPEG 640×480, 50 KB @ 5 fps | 900 MB | 5,4 GB |
| T2 | HLS 480p @ 500 kbps | 225 MB | 1,35 GB |
| T3 | WebRTC 480p @ 500 kbps (+ relay TURN ≈ 2× egress server) | 225 MB (+225 MB server) | 1,35 GB (+1,35 GB) |

Rasio: T1(1/15 dtk) vs T2-HLS = **19×**; vs MJPEG-640 = **75×**.

### 3.2 Bagaimana kamera masuk ke sistem

**CCTV RTSP di dapur SPPG — siapa menarik stream?**

| Pilihan | Siapa menarik | Butuh apa | Verdict |
|---|---|---|---|
| ONVIF snapshot | **Server** (`httpx.get` ke URL JPEG) | kamera mengekspos snapshot HTTP | **dipilih untuk T1** — bukti pola: `agsh/onvif` (`examples/media.snapshot.ts`: *"ONVIF only returns a snapshot URL; downloading the image is plain HTTP"*) |
| ffmpeg 1 frame | **Server** (`ffmpeg -i rtsp:// -frames:v 1`) | binary `ffmpeg` di host, port 554 | cadangan bila tidak ada URL snapshot; menambah dependency runtime (bukan paket Python) |
| RTSP di browser | browser | proxy + klien RTSP di JS | **ditolak** — lihat di bawah |

**Browser tidak bisa membuka RTSP langsung.** Repo yang mencoba menyelesaikannya dan harganya:

| Repo | Cara | Harga |
|---|---|---|
| `Streamedian/html5_rtsp_player` | klien RTSP penuh di JS + proxy WebSocket→RTSP, dekode di browser | proxy terpisah + CPU HP untuk dekode; STALE 2024-01 |
| `mrlt8/docker-wyze-bridge` | mediamtx sebagai bridge RTSP→WebRTC/LL-HLS | 2 container, 4 protokol keluar, butuh ICE/TURN untuk WebRTC |
| `harlanc/xiu` | remux RTSP→HLS/HTTP-FLV di server | 1 service Rust tambahan; tetapi remux ≠ transcode (murah CPU) |

Kesimpulan: **tidak ada** repo yang membuat browser membuka RTSP dengan biaya rendah. Yang termurah adalah tidak membuka RTSP sama sekali — ambil JPEG.

**Kamera HP kru — siapa yang mengirim frame?**

`getUserMedia({video:{width:640,height:480}}) → <video> → canvas.drawImage() → canvas.toBlob('image/jpeg', 0.7) → POST /v1/qc/photos`.

Repo mana yang menunjukkan pola itu? **Tidak ada di 142 kandidat.** `mrousavy/FaceBlurApp` memakai VisionCamera *frame processor* native (bukan `canvas.toBlob`), `UrbanVue/linked_camera` memakai CameraX + `IntentService` + WebDAV. Yang paling dekat adalah `23/resumable.js` bagian "terima `Blob`, POST per chunk" — itu sisi transport, bukan sisi kamera. Jadi pola `getUserMedia`→`toBlob`→POST harus ditulis sendiri (~30 baris) dan tidak bisa dikutip dari repo.

### 3.3 Analisis frame dan P1

Streaming boleh tidak lewat Vultr. **Analisis frame adalah inferensi → wajib Vultr.**

| Repo | Mencampur streaming + inferensi lokal? | Status |
|---|---|---|
| `open-edge-platform/dlstreamer` | ya — pipeline GStreamer + OpenVINO (YOLO) di CPU/GPU/NPU Intel | **P1-KONFLIK** — jangan dipakai |
| `gowvp/owl` (dibuang §1) | ya — "本地 YOLO 检测" | **P1-KONFLIK** |
| `ORB-HD/deface` | ya — CenterFace ONNX di CPU/GPU untuk blur wajah | **abu-abu**: bukan penilaian QC pangan, tapi tetap inferensi lokal → butuh keputusan tertulis, bukan pemakaian diam-diam |
| `mrousavy/FaceBlurApp` | ya — MLKit di GPU HP | sama di atas; ditolak karena `NO-LICENSE` |
| `NikolasEnt/PersonMask_TFLite` | ya — segmentasi orang TFLite | ditolak: `NO-LICENSE`, 2020, C++ |
| `pikvm/ustreamer`, `ccrisan/streameye`, `harlanc/xiu`, `illuspas/Node-Media-Server`, `peers/peerjs`, `Streamedian/html5_rtsp_player`, `mrlt8/docker-wyze-bridge`, `niqdev/ipcam-view`, `agsh/onvif`, `cvsandbox/cam2web`, `DigitallyRefined/android-ip-camera` | **tidak** — hanya mengangkut/mengubah kontainer frame | aman |

Implikasi T1: satu JPEG masuk → `m1.precheck()` (Pillow, lokal, bukan inferensi) → `vultr_vision` (wajib Vultr) → `AiResult`. Tidak ada model lokal di jalur ini.

### 3.4 Privasi

| Kebutuhan | Repo yang menanganinya | Verdict |
|---|---|---|
| Face blur | `ORB-HD/deface` (MIT, CPU, model ONNX ikut repo), `facebookresearch/EgoBlur` (Apache-2.0, terbaik dengan CUDA), `mrousavy/FaceBlurApp` (NO-LICENSE, GPU) | hanya `deface` yang layak tanpa GPU; STALE 2024-10 |
| Privacy mask (zona tertutup di frame) | **tidak ada** di 142 kandidat | temuan, bukan kegagalan — bisa diganti aturan framing kamera |
| Retensi rekaman otomatis | `mrlt8/docker-wyze-bridge` — `SNAPSHOT_KEEP=72h` menghapus snapshot lama otomatis | pola bisa ditiru untuk retensi 30 hari |
| Akses berbasis peran ke stream | `cvsandbox/cam2web` — HTTP digest + peran view vs ubah-setting; `DigitallyRefined/android-ip-camera` — login + TLS | tidak ada RBAC sungguhan (per-user/per-peran) di kandidat mana pun |

Catatan P4: repo repo stream di atas **tidak** menghormati "tanpa wajah siswa" — blur harus jadi langkah eksplisit, dan kamera tidak boleh mengarah ke area siswa (aturan framing, bukan filter).

### 3.5 Yang tidak ditemukan

| Dicari | Hasil | Kesimpulan |
|---|---|---|
| Repo yang jalan di Android < USD 200 tanpa GPU | `pikvm/ustreamer`, `cvsandbox/cam2web`, `ccrisan/streameye`, `harlanc/xiu` (semuanya server C/C++/Rust); klien: `niqdev/ipcam-view` (Java) | **tidak ada repo Python/FastAPI** yang memenuhi ini; yang jalan di HP hanyalah klien native. T1 di browser (`<img>` + JPEG) tetap yang paling ringan |
| Repo dengan ingest RTSP tanpa TURN server | `harlanc/xiu` (RTSP→HLS/HTTP-FLV), `ccrisan/streameye` (ffmpeg→MJPEG) | **ada**, tapi keduanya T2 dengan remux server; T3 (`peers/peerjs`, `mrlt8/docker-wyze-bridge`) tetap butuh ICE/TURN |
| Repo dengan antrean frame saat offline | `UrbanVue/linked_camera` (antrean URI persisten + proses ulang), `tus/tus-resumable-upload-protocol` (offset), `23/resumable.js` (chunk) | **ada polanya**, tapi semuanya untuk file/foto — tidak ada yang mengantre **frame stream**. Untuk T1 ini cukup (frame = foto) |
| Pola `getUserMedia` → `canvas.toBlob` → POST | tidak ada | harus ditulis sendiri; `mrousavy/FaceBlurApp` dan `linked_camera` memakai API native, bukan canvas |
| Pengganti T2 yang tidak menambah service | tidak ada | semua jalur T2 = satu proses/server tambahan di samping FastAPI |
| Repo dengan privacy mask (zona tertutup) | tidak ada | aturan framing kamera, bukan perangkat lunak |

---

## Rancangan T1 (tanpa dependency baru)

```mermaid
flowchart LR
  subgraph Kamera
    C1["CCTV SPPG<br/>ONVIF snapshot URL"]
    C2["HP kru<br/>getUserMedia"]
  end
  subgraph Klien
    B["<img> / canvas di browser<br/>1 frame / 20 dtk"]
    Q["IndexedDB<br/>antrean blob + idempotency key"]
  end
  subgraph Server["FastAPI (1 proses)"]
    E1["GET /v1/qc/live/{camera_id}.jpg<br/>(TAMBAHAN, opsional)"]
    E2["POST /v1/qc/photos<br/>(SUDAH ADA)"]
  end
  V["Vultr Serverless Inference<br/>analisis frame = inferensi (P1)"]
  DB["SQLite: record_id + bukti<br/>retensi 30 hari"]

  C1 -->|"httpx.get JPEG (Digest)"| E1
  C2 -->|"canvas.toBlob 72 KB maks"| B
  B -->|"retry saat offline"| Q
  Q -->|"POST + Idempotency-Key"| E2
  E1 -->|"frame yang sama"| E2
  E2 --> V --> DB
```

**Apakah `POST /v1/qc/photos` cukup?** Untuk **kru** ya — HP kru mengirim JPEG persis seperti foto biasa. Yang belum ada hanya dua hal:

1. **Penyedot CCTV** (`GET /v1/qc/live/{camera_id}.jpg`): browser tidak bisa mengambil JPEG dari kamera di LAN dengan Digest auth tanpa CORS, dan kredensial kamera tidak boleh ada di browser. Endpoint ini mem-proxy satu frame: server mengambil JPEG dari URL snapshot ONVIF, lalu mengembalikan `image/jpeg` dengan `Cache-Control: no-store`. Tanpa endpoint ini, T1 hanya bekerja untuk kamera HP.
2. **Idempotency key** pada `POST /v1/qc/photos` supaya retry 3G tidak membuat dua record untuk frame yang sama.

Tidak perlu: WebSocket, HLS, MJPEG, TURN, ffmpeg (bila kamera punya URL snapshot), Redis, queue service.

**Ukuran frame untuk 3G.** 640×480 q70 terukur **maks 72 334 B** → pada uplink 3G 128 kbps (16 KB/s) ≈ **4,5 dtk** per frame, jadi interval 20 dtk memakai 22% uplink. Pada 384 kbps ≈ 1,5 dtk. Itu sebabnya 1 frame/20 dtk aman di 3G dan MJPEG tidak: MJPEG 5 fps butuh 250 KB/s = **2 Mbps uplink berkelanjutan**, yang tidak ada di 3G dan sering tidak ada di 4G dapur. Turunkan ke 480×320 q60 (**maks 33 773 B**) bila sinyal buruk.

**Antrean offline.** `localStorage` tidak bisa menyimpan `Blob` dan dibatasi 5 MB; pakai **IndexedDB** (`idb` tidak perlu — API native cukup): simpan `{id: uuid, blob, camera_id, captured_at, attempts}`; flush saat `online`, hapus hanya setelah server menjawab 2xx dengan `record_id` yang sama. Retensi lokal: hapus entri > 30 hari agar tidak melanggar P4 di perangkat.

---

## T1 adaptif — satu kebijakan, enam anak tangga

"Terbaik" **bukan** tingkat tertinggi. Terbaik = anak tangga termahal yang **masih lolos anggaran jaringan saat itu**, dan turun sendiri ketika jaringan memburuk. Naik ke T2/T3 "supaya paling bagus" justru menaikkan kuota 19–75× (§3.1) tanpa menambah informasi yang dipakai keputusan.

```mermaid
stateDiagram-v2
  [*] --> Ukur
  Ukur: Ukur uplink (1 frame percobaan)
  Ukur --> L4: > 800 kbps
  Ukur --> L3: 256–800 kbps
  Ukur --> L2: 128–256 kbps
  Ukur --> L1: 64–128 kbps
  Ukur --> L0: < 64 kbps / offline
  L4 --> L3: 2 frame gagal / > 80% anggaran
  L3 --> L2: 2 frame gagal
  L2 --> L1: 2 frame gagal
  L1 --> L0: 2 frame gagal / offline
  L0 --> L1: online lagi (flush antrean)
  L1 --> L2: 3 frame sukses < 50% anggaran
  L2 --> L3: 3 frame sukses < 50% anggaran
  L3 --> L4: 3 frame sukses < 50% anggaran
```

| Rung | Uplink terukur | Interval | Resolusi | q JPEG | ≈ KB/frame | Duty cycle | Kuota/jam | Frame/jam |
|---|---|---|---|---|---|---|---|---|
| **L4** | ≥ 800 kbps | 5 dtk | 960×640 | 60 | 129 874 | 87% | 93,5 MB | 720 |
| **L3** | 256–800 kbps | 10 dtk | 640×480 | 75 | 80 326 | 84% | 28,9 MB | 360 |
| **L2** | 128–256 kbps | 20 dtk | 640×480 | 70 | 72 334 | 75% | 13,0 MB | 180 |
| **L1** | 64–128 kbps | 20 dtk | 480×360 | 60 | 33 773 | 70% | 6,1 MB | 180 |
| **L0a** | 32–64 kbps | 20 dtk | 320×240 | 55 | 13 815 | 58% | 2,5 MB | 180 |
| **L0b** | < 32 kbps / offline | — | 320×240 | 55 | 13 815 | — | 0 (antre) | — |

Angka KB/frame adalah **maksimum terukur** (4 foto fixture, 20 kasus) — bukan perkiraan:
`scripts/measure_live_frame_sizes.py`. "Duty" = porsi anggaran `0,30 × uplink × interval` yang
terpakai; semua 58–87%, cukup ruang untuk variasi antar-frame dan trafik lain.

**Cara mengukur, tanpa endpoint baru.** `navigator.connection.effectiveType`/`downlink` hanya dipakai sebagai tebakan awal (Chrome Android mengisi ini; Firefox tidak). Kebenarannya dari **waktu unggah frame pertama** ke `POST /v1/qc/photos` yang sudah ada: `uplink_KBps = ukuran_frame_KB / detik_unggah`. Ukur ulang tiap 10 frame, bukan tiap frame (mengukur = mengunggah).

**Histeresis** (agar tidak berayun di sinyal naik-turun): turun satu rung **segera** setelah 2 kegagalan/timeout berturut; naik satu rung hanya setelah **3 sukses** dengan pemakaian < 50% anggaran. Jangan pernah melompat dua rung.

**Yang tidak bisa disesuaikan di server.** Server hanya menerima apa yang sudah diunggah — mengecilkan frame setelah diterima tidak mengurangi kuota. Karena itu adaptasi **wajib** di klien (`canvas.toBlob` dengan `width`/`quality` per rung). Server hanya menolak frame > 300 KB di jalur live (bukan di `POST /v1/qc/photos` biasa, yang `MAX_UPLOAD_MB=8`).

**Satu-satunya T2 yang gratis.** Bila kamera CCTV **sudah** menyajikan MJPEG/HTTP-FLV sendiri (`Content-Type: multipart/x-mixed-replace`), `<img src="/v1/qc/live/{id}.mjpeg">` tidak menambah proses apa pun di server — hanya proksi. Boleh sebagai tombol "lihat langsung" **dibatasi 60 detik**: 900 MB/jam × 1/60 = **15 MB per burst**, dan hanya di rung ≥ L3. Di bawah itu, tombolnya tidak ditampilkan (bukan disembunyikan lalu gagal).

**Batas kualitas yang tidak boleh dilanggar:** frame T1 adalah **pemantauan**, bukan bukti QC. Keputusan menu/sisa tetap dari foto ompreng yang diambil sengaja (F01). Pada L1/L0a, resolusi 480×360/320×240 **tidak cukup** untuk menilai sisa per kuadran — di rung itu sistem hanya boleh menampilkan "dapur terlihat aktif", dan menandai frame sebagai `monitoring_only` di `AiResult.evidence`.

---

## Pemeriksaan kegagalan (self-check)

| Kriteria gagal | Status |
|---|---|
| Ada `owner/repo` bukan dari respons API | tidak — 17 repo, semuanya ada di `live-streaming-candidates.json` dan diverifikasi ulang via `/repos/...` |
| Latency/bandwidth terisi tanpa sumber | tidak — semua angka per repo ditandai `tidak terverifikasi` kecuali yang dikutip (mis. `h264_bitrate = 5000` dari `stream.c`); angka §3.1 memakai **ukuran frame terukur** (`data/live-frame-sizes.json`, 20 kasus) |
| Semua repo dinilai T3 | tidak — 5 T1, 4 T2 (+2 privasi, 3 antrean), 3 T3 |
| Tidak ada repo yang dibuang | tidak — 125 dari 142 dibuang, alasannya di §1 |
| "Yang tidak ditemukan" kosong | tidak — 6 baris di §3.5 |
| MODE A/B berhenti tanpa §3 | tidak — §3 lengkap |

**Batas yang harus dinyatakan:** latency T1/T2/T3 di dokumen ini adalah **turunan aritmetika dan pernyataan repo**, bukan pengukuran di jaringan sekolah. Ukuran frame **sudah** diukur (4 foto fixture, 20 kasus, `docs/research/data/live-frame-sizes.json`), tetapi belum pada foto SPPG lapangan, dan belum ada pengukuran uplink sama sekali (belum ada deploy, belum ada Dockerfile) → `Q-F11-1`.
