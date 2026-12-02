# ADR-0005 — Live monitor T1 adaptif (snapshot polling), bukan T2/T3

Status: **Proposed** · Tanggal 2026-11-27 · P1 + P4 + F11

## Konteks

Kitchen Owner butuh melihat "dapur sedang apa" tanpa hadir. `docs/archive/USER-JOURNEY-AND-UX.md:56`
mencatat live streaming berbiaya *"sangat tinggi — butuh ingest RTSP"* dan mengeluarkannya dari
demo. Riset 142 kandidat repo (`docs/research/LIVE-STREAMING.md`) mengukur tiga tingkat:

| Tingkat | Transport | Kuota/6 jam | Latency | Tambahan infrastruktur |
|---|---|---|---|---|
| T1 | JPEG via HTTP | 70 MB | 5–20 dtk | tidak ada |
| T2 | MJPEG / HLS / HTTP-FLV | 1,35–5,4 GB | 1–5 dtk | 1 service media |
| T3 | WebRTC / RTSP ingest | 1,35 GB + relay | < 1 dtk | signaling + TURN + encoder |

Kebutuhan nyata: keputusan Owner adalah revisi menu, pengalihan sisa, atau tindak lanjut
insiden — siklus jam, bukan detik. Tidak ada aktuator yang dikendalikan dari jarak jauh.

## Keputusan

**T1 adaptif**, dengan kebijakan tangga yang dilayani server:

- 6 rung (`L4`…`L0a` + `L0b` antre), dipilih dari `bytes_max = 0.30 × uplink_Bps × interval_s`,
  dengan histeresis (turun setelah 2 gagal, naik setelah 3 sukses, maksimum 1 langkah).
- Transport: `POST /v1/qc/photos` (sudah ada) untuk HP kru; `GET /v1/qc/live/{id}.jpg` untuk
  kamera CCTV lewat **URL snapshot ONVIF** — tanpa RTSP, tanpa ffmpeg, tanpa transcoder.
- Burst T2 hanya bila kamera **sendiri** menyajikan MJPEG, dibatasi 60 detik (15 MB) dan hanya
  pada rung `L3`/`L4`.
- Analisis frame = `mode=qc` (provider terdaftar, P1, ADR-0010). `mode=monitoring` **tidak** memanggil model.

## Konsekuensi

- Tidak ada dependency baru di Python (Pillow + httpx sudah dipakai). Tidak ada WebSocket,
  HLS, TURN, atau proses media di samping FastAPI.
- Kuota per penonton turun 19–75× dibanding T2; frame tetap terlihat setiap 5–20 dtk.
- Kehilangan gerak (tidak bisa membedakan "diaduk" vs "diam"); ini diterima karena QC
  porsi/higiene diambil dari foto sengaja (F01), bukan dari frame.
- Frame `monitoring` **tidak pernah** menjadi verdict (`gate=monitoring_only`), sehingga tidak
  melanggar A1–A2 (evidence/confidence) dan tidak bisa diklaim sebagai bukti QC.
- Kualitas bergantung pada `Q-F11-1` (uplink nyata) dan `Q-F11-2` (ukuran JPEG nyata). Bila
  frame nyata jauh lebih besar, L4 turun sendiri; tidak ada kode yang perlu diubah.
- Kamera HP tidak bisa memantau kontinu dari tab browser (timer di-throttle). Pemantauan
  kontinu adalah jalur CCTV; ini alasan proksi snapshot ada.
- Bila CCTV tidak punya URL snapshot HTTP, jalan keluar adalah ffmpeg (dependency runtime) atau
  kamera HP saja — dicatat sebagai `Q-F11-3`, bukan diputuskan diam-diam.

## Alternatif yang ditolak

| Alternatif | Alasan ditolak |
|---|---|
| T3 WebRTC (PeerJS / mediasoup) | butuh TURN + signaling; latency < 1 dtk tidak dibutuhkan; reliabilitas turun di 3G |
| T2 HLS/HTTP-FLV (`xiu`, `Node-Media-Server`) | 1 service + port tambahan; 19× kuota T1 tanpa manfaat keputusan |
| MJPEG penuh (`streameye`, `ustreamer`) | 75× kuota T1; di 3G butuh 2 Mbps uplink berkelanjutan |
| RTSP di browser (`Streamedian`) | butuh proxy RTSP + dekode di HP; proyek STALE sejak 2024-01 |
| Inferensi lokal (dlstreamer / YOLO edge) | diizinkan 2026-12-02 (revisi baris ini) |
| Face blur server (deface) | inferensi lokal + biometrik (P4); diganti mask persegi + aturan framing |
| Menunggu kamera IP mahal / encoder | di luar anggaran SPPG; bukan blocker karena T1 tidak membutuhkannya |

## Rujukan

- Bukti 17 repo + 6 baris "tidak ditemukan": `docs/research/LIVE-STREAMING.md`
- AC + FR: `docs/specs/F11-live-kitchen-monitor.md`
- Kontrak: `docs/specs/F11-API-CONTRACT.md` · Algoritma klien: `docs/specs/F11-CLIENT-ADAPTATION.md`
- Privasi: `docs/specs/F11-DATA-PRIVACY.md` · Uji: `docs/specs/F11-TEST-PLAN.md`
