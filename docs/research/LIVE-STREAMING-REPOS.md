# Live Streaming Dapur — Repo, Kuota, dan Rekomendasi

Tanggal: 2026-11-27 · Sumber data: `docs/research/data/live-streaming-candidates.json` (142 kandidat dari GitHub Search API) · Prompt: `docs/research/prompts/PROMPT-LIVE-STREAMING-KITCHEN.md`

## 0. Verdict

**Jangan bangun live streaming penuh.** Bukan karena sulit, tapi karena **kuota data**.

| Skenario | Kuota/bulan | Terhadap paket 5 GB |
|---|---|---|
| T3 WebRTC 720p | **139,5 GB** | 28× |
| T2 HLS 480p | 44,6 GB | 8,9× |
| T1 snapshot tiap 2 dtk | 13,4 GB | 2,7× |
| T1 snapshot tiap 30 dtk | 0,89 GB | aman |
| T1 on-demand 20 mnt/hari | 0,36 GB | aman |
| **Pembanding: 1 foto QC per batch** (fitur yang sudah ada) | **0,13 GB** | aman |

Hitungan: 640×480, 60 KB/frame, 5 jam masak/hari, 26 hari/bulan.

**Temuan utama: T1 pada 2 detik bukan T1 yang murah.** Itu T3 dengan transport lebih sederhana. Kalau "live" berarti "melihat dapur sekarang", **on-demand 5 detik selama 20 menit** menjawabnya dengan 0,36 GB — dan itu **tidak butuh satu repo pun**.

## 1. Kualitas data — baca sebelum percaya daftar

142 kandidat, tapi hasilnya tidak merata:

| Tingkat | Kandidat | Berguna | Catatan |
|---|---|---|---|
| T1 | 35 | **~6** | 6 jelas noise (`UIEffectSnapshot` = screenshot Unity, `cameradar` = alat hack CCTV, `Comp_Sci_Sem_2` = repo lelucon) |
| T2 | 27 | **~8** | yang terbaik justru media server, bukan "live streaming app" |
| T3 | 12 | **~5** | didominasi WebRTC generik |
| PRIV | 43 | **~4** | banyak alat anonimisasi database, bukan video |
| OFFL | 25 | **~3** | didominasi plugin upload jQuery jadul |

**Yang belum diverifikasi:** kolom `baris kode inti` di bawah **kosong untuk semua repo** — saya hanya membaca metadata API, tidak membuka kode. Jangan menganggapnya sudah ditinjau.

## 2. Repo per tingkat

### T2 — Stream HTTP (paling relevan untuk proyek ini)

| Repo | ★ | Lisensi | Kenapa relevan | Batas |
|---|---|---|---|---|
| [`pikvm/ustreamer`](https://github.com/pikvm/ustreamer) | 2046 | MIT | MJPEG-HTTP streamer ringan, ditulis untuk perangkat lemah (PiKVM). Pola: kamera → MJPEG → `<img>` di browser. **Tidak butuh JS di klien.** | C, butuh build; fokus kamera USB/V4L2, bukan RTSP |
| [`ZLMediaKit/ZLMediaKit`](https://github.com/ZLMediaKit/ZLMediaKit) | 17740 | MIT | Media server C++ yang menerima RTSP **dan** mengeluarkan HTTP-FLV/HLS/WebRTC. Satu server menjembatani kamera CCTV ke browser. | Berat (C++), butuh build + config; berlebihan untuk 1–2 kamera demo |
| [`EasyDarwin/EasyDarwin`](https://github.com/EasyDarwin/EasyDarwin) | 6840 | MIT | RTSP server/relay Go. Lebih ringan dari ZLMediaKit. | Proyek relatif sepi; perlu cek kompatibilitas ONVIF |
| [`mpromonet/webrtc-streamer`](https://github.com/mpromonet/webrtc-streamer) | 3590 | MIT | **Menjembatani RTSP → WebRTC** — ini yang menjawab "browser tidak bisa RTSP". | Masuk T3 secara biaya walau dipakai untuk T2 |
| [`winshining/nginx-http-flv-module`](https://github.com/winshining/nginx-http-flv-module) | 2927 | BSD-2 | HTTP-FLV lewat nginx. Latency lebih rendah dari HLS. | Butuh nginx kustom; FLV butuh pemutar khusus |

### T3 — Real-time penuh

| Repo | ★ | Lisensi | Kenapa relevan | Batas |
|---|---|---|---|---|
| [`pion/webrtc`](https://github.com/pion/webrtc) | 16931 | MIT | WebRTC murni Go, tanpa browser. Cocok kalau server harus menerima/meneruskan stream. | Butuh signaling + TURN; 139 GB/bulan di 720p |
| [`versatica/mediasoup`](https://github.com/versatica/mediasoup) | 7427 | ISC | SFU (Selective Forwarding Unit) — banyak penonton, satu sumber. | Node.js + C++; setup berat |
| [`Streamedian/html5_rtsp_player`](https://github.com/Streamedian/html5_rtsp_player) | 2733 | MIT | Memutar RTSP di browser **lewat proxy WebSocket**. Ini bukti konkret bahwa RTSP langsung ke browser tidak mungkin. | Butuh proxy terpisah; lisensi komersial untuk produksi |
| [`Kurento/kurento-media-server`](https://github.com/Kurento/kurento-media-server) | 3049 | Apache-2.0 | **ARCHIVED** — konten pindah ke monorepo. | Jangan dipakai untuk proyek baru |

### PRIV — Privasi (relevan untuk P4)

| Repo | ★ | Lisensi | Kenapa relevan | Batas |
|---|---|---|---|---|
| [`ORB-HD/deface`](https://github.com/ORB-HD/deface) | 1644 | MIT | Anonimisasi wajah pada video dengan deteksi wajah. Langsung menjawab "tanpa wajah siswa". | Butuh CPU; menambah latency |
| [`data-privacy-stack/presidio`](https://github.com/data-privacy-stack/presidio) | 12080 | MIT | Deteksi + redaksi PII (teks). Berguna untuk transkrip, bukan video. | Bukan alat video |

### OFFL — Antrean offline

| Repo | ★ | Lisensi | Kenapa relevan | Batas |
|---|---|---|---|---|
| [`tus/tus-resumable-upload-protocol`](https://github.com/tus/tus-resumable-upload-protocol) | 1745 | MIT | Protokol upload resumable. Berguna kalau frame/klipe besar harus dikirim ulang setelah putus. | Protokol, bukan library; menambah kompleksitas server |
| [`23/resumable.js`](https://github.com/23/resumable.js) | 4725 | MIT | Implementasi klien tus di browser. | jQuery-era; `fetch` + IndexedDB cukup untuk kebutuhan F04 |

### T1 — Snapshot polling: **tidak butuh repo**

Ini kesimpulan yang paling penting dan paling tidak nyaman.

T1 = `setInterval` + `fetch` + `<img src=blob>`. Tidak ada library yang membuatnya lebih baik. Enam repo T1 yang tersisa hanya relevan kalau kamera CCTV perlu diakses lewat ONVIF:

| Repo | ★ | Untuk apa |
|---|---|---|
| [`use-go/onvif`](https://github.com/use-go/onvif) | 504 | Klien ONVIF Go — mengambil snapshot dari kamera CCTV |
| [`agsh/onvif`](https://github.com/agsh/onvif) | 796 | Klien ONVIF Node.js |
| [`cvsandbox/cam2web`](https://github.com/cvsandbox/cam2web) | 204 | Kamera → web MJPEG sederhana |

## 3. Bagaimana kamera masuk ke sistem

Ini pertanyaan yang paling sering dilewati, dan jawabannya menentukan tingkat.

| Sumber kamera | Jalur | Tingkat | Catatan |
|---|---|---|---|
| HP kru | `getUserMedia` → `canvas.toBlob()` → `POST /v1/qc/photos` | **T1** | **Sudah bisa hari ini**, tanpa dependency |
| CCTV RTSP → browser | **Tidak mungkin langsung.** Harus: RTSP → (server/relay) → HTTP-FLV/HLS/WebRTC | T2/T3 | `ZLMediaKit` atau `webrtc-streamer` melakukan ini |
| CCTV RTSP → server → snapshot | Server menarik 1 frame, kirim sebagai JPEG | **T1** | Paling murah; butuh `onvif` atau `ffmpeg` di server |
| CCTV ONVIF → snapshot | ONVIF `GetSnapshotUri` → HTTP GET | **T1** | `use-go/onvif`, tanpa streaming sama sekali |

## 4. Analisis frame dan P1

Streaming boleh tidak lewat Vultr. **Analisis frame adalah inferensi dan wajib Vultr.**

| Pola | Contoh repo | Status |
|---|---|---|
| Hanya mengangkut frame (aman) | `ustreamer`, `ZLMediaKit`, `EasyDarwin` | **aman** — tidak ada inferensi |
| Mencampur streaming + model lokal | tidak ditemukan di 142 kandidat | — |
| Anonimisasi wajah di edge | `ORB-HD/deface` | **P1-KONFLIK** kalau dipakai untuk analisis; **aman** kalau hanya blur sebelum disimpan |

## 5. Rekomendasi

### Untuk demo 3 menit

**T1 on-demand, 0 dependency baru.** Alur:

1. Kru membuka layar "Pantau Dapur".
2. Browser ambil frame tiap 5 detik selama layar terbuka (`getUserMedia` atau `POST` ke endpoint snapshot CCTV).
3. Frame ditampilkan di `<img>`; tidak disimpan kecuali kru menekan "Rekam bukti".
4. Kuota: **0,36 GB/bulan** pada 20 menit/hari.

**Kenapa bukan T2/T3:** 44,6 GB dan 139,5 GB per bulan. Satu sekolah dengan paket 5 GB akan kehabisan kuota dalam 3 hari. Itu bukan bug teknis — itu kegagalan produk.

### Kalau nanti benar-benar butuh T2

`pikvm/ustreamer` untuk MJPEG (ringan, cocok perangkat lemah) atau `ZLMediaKit` kalau kamera CCTV harus dijembatani. Keduanya menambah **satu layanan server** yang harus dijalankan dan dijaga.

### Yang harus ditolak

| Repo | Alasan |
|---|---|
| `Kurento/kurento-media-server` | ARCHIVED, konten pindah |
| `Streamedian/html5_rtsp_player` | Butuh proxy; lisensi komersial untuk produksi |
| Semua plugin upload jQuery (`jQuery-File-Upload`, `fine-uploader`) | Era jQuery, `fetch` + IndexedDB cukup |
| `cameradar`, `yi-hack-*`, `pwneye` | Alat eksploitasi CCTV, bukan untuk membangun fitur |

## 6. Yang TIDAK ditemukan

| Dicari | Hasil | Kesimpulan |
|---|---|---|
| Repo streaming yang jalan di Android < USD 200 tanpa GPU | **tidak ada** — semua T2/T3 berjalan di server | Beban ada di server, bukan HP. HP hanya menampilkan. |
| Repo dengan ingest RTSP tanpa TURN server | **tidak ada** untuk WebRTC; ada untuk MJPEG/FLV | T2 tidak butuh TURN; T3 butuh |
| Repo dengan antrean frame saat offline | **tidak ada** yang khusus video; hanya protokol upload resumable (tus) | Antrean harus dirancang sendiri dengan IndexedDB |
| Repo dengan retensi otomatis + akses berbasis peran ke stream | **tidak ada** | Harus dibangun sendiri |
| Repo yang menangani wajah siswa secara khusus (bukan wajah umum) | **tidak ada** | `deface` generik; konteks P4 tetap tanggung jawab proyek |

## 7. OPEN-QUESTION

1. Apakah kamera di dapur SPPG benar-benar RTSP/ONVIF, atau HP kru? Jawaban ini menentukan T1 vs T2. **Belum ada data.**
2. Berapa paket data yang dipakai sekolah per bulan? Angka 5 GB adalah asumsi pasar, bukan data lapangan.
3. Apakah "live" yang diminta berarti **pengawasan berkelanjutan** atau **inspeksi sesekali**? Inspeksi sesekali = T1 on-demand.
4. Apakah rekaman perlu disimpan, atau hanya dilihat? Kalau disimpan, retensi 30 hari (P4) berlaku dan storage harus dihitung.

## 8. Batas dokumen ini

- Metadata (bintang, lisensi, tanggal) **terverifikasi dari GitHub API**.
- **Isi kode belum dibuka.** Kolom "baris kode inti" sengaja kosong.
- Hitungan kuota memakai asumsi yang ditulis eksplisit (§0); kalau asumsi berubah, angkanya berubah.
- Tidak ada repo yang direkomendasikan untuk dipakai tanpa dibaca lebih dulu.
