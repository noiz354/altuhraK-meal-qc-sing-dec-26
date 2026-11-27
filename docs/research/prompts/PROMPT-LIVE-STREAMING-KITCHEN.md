# PROMPT — Live Streaming Dapur: Wajib Jelaskan Repo GitHub

Tempel seluruh isi file ini ke agent riset. Prompt ini **mendeteksi sendiri** apakah agent punya akses HTTP, dan hanya menjanjikan hasil yang benar-benar bisa diverifikasi di mode tersebut.

---

## LANGKAH 0 — DETEKSI MODE (wajib, sebelum apa pun)

Jawab jujur, lalu nyatakan modenya di **baris pertama** balasanmu.

| Kemampuan | Cara cek | Kalau tidak ada |
|---|---|---|
| HTTP keluar | Bisa memanggil `https://api.github.com/rate_limit` dan menerima JSON? | tidak bisa verifikasi repo |
| Tulis filesystem | Bisa membuat file di direktori kerja? | tidak bisa simpan artefak |
| Eksekusi shell | Bisa menjalankan `python3`? | tidak bisa pakai skrip fetcher |

- **MODE A** — HTTP + shell + tulis file → kerjakan §1, §2, §3.
- **MODE B** — HTTP saja → kerjakan §1, tampilkan hasil di chat.
- **MODE C** — tanpa HTTP (chatbot tanpa sandbox) → **kerjakan §4 saja. Jangan hasilkan daftar `owner/repo`.**

> Di MODE C, menulis `owner/repo` dari ingatan adalah pelanggaran. Model bahasa tidak bisa membedakan repo yang ada dari yang tidak. **Tapi berhenti tanpa memberi apa pun juga salah** — §4 punya pekerjaan nyata yang tidak butuh HTTP.

## ATURAN MUTLAK (berlaku di semua mode)

1. **Dilarang menulis `owner/repo` yang bukan berasal dari respons API.**
2. **Dilarang menulis "repo bagus", "berguna", "populer".** Setiap baris menjawab: transport apa, latency berapa, bandwidth berapa, sumber kamera apa.
3. **Kalau tidak tahu, tulis `tidak terverifikasi`.** Kolom kosong lebih jujur daripada angka karangan.
4. **Wajib menyebut yang tidak ditemukan.**

## KONTEKS PROYEK (jangan diubah)

| Hal | Nilai |
|---|---|
| Pengguna | Kru dapur + Kitchen Owner, sekolah negeri Indonesia |
| Perangkat | Android < USD 200, RAM 2–4 GB, jaringan 3G/4G tidak stabil |
| Kamera yang mungkin ada | CCTV RTSP/ONVIF di dapur SPPG, kamera HP kru |
| Kamera yang **tidak** ada | kamera IP mahal, encoder hardware, TURN server |
| Backend | FastAPI, 1 endpoint `POST /v1/qc/photos`, 74 test, tanpa WebSocket |
| Inferensi | **wajib** Vultr Serverless Inference (P1). Streaming bukan inferensi, tapi **analisis frame adalah** |
| Privasi (P4) | tanpa wajah siswa, tanpa CCTV di area sekolah, retensi foto 30 hari |
| Deploy | belum ada Dockerfile, belum ada domain publik |

**Fakta yang harus dihormati:** `docs/archive/USER-JOURNEY-AND-UX.md:56` mencatat live streaming berbiaya *"sangat tinggi — butuh ingest RTSP"* dan sengaja dikeluarkan dari demo. Tugasmu bukan mengulang penolakan itu, tapi menunjukkan **tingkat mana** yang benar-benar butuh RTSP.

## TIGA TINGKAT — nilai setiap repo terhadap ketiganya

| Tingkat | Definisi | Biaya wajar | Latency |
|---|---|---|---|
| **T1 — Snapshot polling** | Klien minta frame tiap N detik lewat HTTP biasa. Tanpa koneksi persisten. | < 1 hari | 10–60 dtk |
| **T2 — Stream HTTP** | MJPEG / HLS / HTTP-FLV. `<img>` atau `<video>` biasa. | 2–5 hari | 1–5 dtk |
| **T3 — Real-time penuh** | WebRTC atau RTSP ingest + transcoding. Butuh signaling, TURN, encoder. | > 2 minggu | < 1 dtk |

**Jangan menilai "murah" tanpa menghitung kuota.** Sudah dihitung untuk proyek ini (640×480, 60 KB/frame, 5 jam/hari, 26 hari/bulan):

| Skenario | Kuota |
|---|---|
| T1 tiap 2 dtk | **13,4 GB/bulan** — 3× paket data biasa |
| T1 tiap 30 dtk | 0,89 GB/bulan |
| T1 tiap 60 dtk | 0,45 GB/bulan |
| T1 on-demand 20 mnt/hari, tiap 5 dtk | 0,36 GB/bulan |
| T2 HLS 480p | 44,6 GB/bulan |
| T3 WebRTC 720p | **139,5 GB/bulan** |
| Pembanding: 1 foto QC per batch (fitur yang sudah ada) | 0,13 GB/bulan |

Artinya **T1 pada 2 detik bukan T1 yang murah** — itu T3 dengan transport lebih sederhana. T1 yang benar adalah **on-demand atau interval ≥ 30 detik**.

Setiap rekomendasi wajib menyertakan kuota bulanan hasil hitungan, bukan label "rendah/sedang/tinggi".

Setiap repo hanya boleh masuk **satu** tingkat. Wajib sebutkan apakah ia masih berguna kalau proyek hanya sanggup T1.

---

## §1 — PENCARIAN (MODE A & B)

### 1.1 Pakai skrip, jangan panggil API manual

Repo ini sudah punya `scripts/scout_live_streaming.py`. Jalankan:

```bash
export GITHUB_TOKEN="$(gh auth token)"   # opsional, 3x lebih cepat
python3 scripts/scout_live_streaming.py
```

Skrip itu sudah menangani rate limit, retry `Retry-After`/`X-RateLimit-Reset`, dedup lintas tingkat, filter relevansi, dan tag `ARCHIVED`/`STALE`/`NO-LICENSE`. Keluaran: `docs/research/data/live-streaming-candidates.json`.

Kalau skrip tidak ada, lihat §5.

### 1.2 Aturan query — yang paling sering salah

**Jangan** pakai query multi-kata biasa. Terukur di proyek ini: `school meal program` mengembalikan `SwedbankAB/Swedbank` (bank Swedia).

| Bentuk | Contoh | Kenapa |
|---|---|---|
| `in:name,description` | `mjpeg in:name,description` | metadata, bukan README |
| `topic:` | `topic:webrtc` | topik dikurasi manusia |
| `topic:` + bintang | `topic:webrtc stars:>300` | presisi + kualitas |
| Satu token kuat | `onvif in:name,description` | hindari frasa panjang |

### 1.3 Filter relevansi wajib

Buang repo yang `name` + `description` + `topics` tidak memuat kata kunci tingkatnya. **`topic:X` saja tidak cukup** — hasilnya sudah pasti memuat X, jadi filter berbasis topik bersifat sirkular. Terukur: filter topik-lolos-semua meloloskan 30/30 noise (`pip-audit`, `teleport`, `awesome-earth`) di tiga dari empat cluster.

### 1.4 Target realistis

Laporkan angka nyata. Jangan menambal tingkat yang tipis dengan repo tidak relevan.

---

## §2 — PENILAIAN (MODE A & B, setelah §1)

Baca JSON hasil §1. **Dilarang menambah repo di luar file itu.**

Setiap repo mendapat blok ini. Blok tidak lengkap = repo dibuang.

```markdown
### owner/repo — <T1|T2|T3> — ★ <n> — <lisensi> — push <YYYY-MM>

**Alur data:** <kamera> → <protokol> → <server> → <klien>

**Transport:** <RTSP | WebRTC | HLS | MJPEG | HTTP-FLV | WebSocket frame | lain>
**Sumber kamera:** <USB | HP | RTSP/ONVIF | file | sintetis>
**Latency diklaim:** <angka + satuan, atau `tidak terverifikasi`>
**Bandwidth per penonton:** <angka, atau `tidak terverifikasi`>
**Butuh TURN/STUN?** <ya/tidak + alasan>
**Auth:** <cara repo mengamankan stream>
**Jalan tanpa GPU?** <ya/tidak>
**Baris kode inti:** <file + fungsi yang benar-benar melakukan streaming>

**Yang bisa diambil:** <1–3 kalimat, pola konkret untuk FastAPI>
**Yang harus ditolak:** <alasan teknis konkret, bukan "terlalu kompleks">
**Kalau proyek hanya sanggup T1:** <masih berguna? untuk apa?>
```

## §3 — LIMA JAWABAN WAJIB (MODE A & B)

### 3.1 Rekomendasi tingkat, dengan angka

| Pertanyaan | Jawaban wajib |
|---|---|
| Latency yang benar-benar dibutuhkan kru dapur? | angka detik + alasan |
| Bandwidth per penonton di tingkat itu? | kbps |
| Berapa kamera disimulasikan di demo? | angka |
| Apa yang **hilang** kalau turun satu tingkat? | dampak konkret |
| Apa yang **didapat** kalau naik satu tingkat? | manfaat konkret |

### 3.2 Bagaimana kamera masuk ke sistem

- Kamera CCTV RTSP: siapa menarik stream — server (diteruskan) atau browser (langsung)?
- Browser **tidak bisa** membuka RTSP langsung. Repo mana yang menyelesaikannya, dan bagaimana (gateway? transcoder? WebRTC bridge?).
- Kamera HP kru: apa yang mengirim frame — `getUserMedia` + `canvas.toBlob()` + POST? Repo mana yang menunjukkan pola itu?

### 3.3 Analisis frame dan P1

Streaming boleh tidak lewat Vultr. **Analisis frame adalah inferensi dan wajib Vultr.**

Sebutkan repo yang mencampur streaming dengan inferensi lokal (YOLO/ONNX di edge) → tandai `P1-KONFLIK`. Repo yang hanya mengangkut frame → aman.

### 3.4 Privasi

Sebutkan repo yang menangani: face blur / privacy mask, retensi rekaman otomatis, akses berbasis peran ke stream. Kalau tidak ada, **tulis tidak ada**. Itu temuan, bukan kegagalan.

### 3.5 Yang tidak ditemukan

Minimal 3 baris:

| Dicari | Hasil | Kesimpulan |
|---|---|---|
| Repo yang jalan di Android < USD 200 tanpa GPU | ... | ... |
| Repo dengan ingest RTSP tanpa TURN server | ... | ... |
| Repo dengan antrean frame saat offline | ... | ... |

---

## §4 — MODE C (chatbot tanpa sandbox): kerjakan ini, jangan berhenti

Kamu tidak bisa memverifikasi link. **Jangan berpura-pura bisa. Jangan juga berhenti tanpa hasil.** Kerjakan lima hal ini — semuanya bernilai tanpa satu pun repo.

### 4.1 Nyatakan batasnya di baris pertama

Contoh: *"Saya tidak punya akses HTTP, jadi saya tidak akan menulis daftar `owner/repo`. Berikut keputusan teknis yang bisa saya berikan tanpa mengarang."*

### 4.2 Keputusan tingkat — ini yang paling berharga

Tanpa repo pun, kamu bisa memutuskan T1/T2/T3 untuk proyek ini. Jawab dengan angka:

| Pertanyaan | Jawab dari konteks yang diberikan |
|---|---|
| Latency yang dibutuhkan? | Kru dapur mengawasi proses masak, bukan mengemudikan drone. Butuh < 1 detik? |
| Bandwidth per penonton di 3G? | Hitung: resolusi × fps × bitrate. Tunjukkan aritmetikanya. |
| Berapa jam streaming per hari? | Jam masak SPPG. Hitung kuota harian. |
| Kalau T1: berapa frame/menit yang wajar? | dan berapa kuota terpakai per jam |
| Apa yang hilang di T1? | sebutkan konkret |

### 4.3 Rancangan T1 tanpa dependency baru

T1 bisa dibangun dengan `POST /v1/qc/photos` yang sudah ada. Tulis rancangannya:

- endpoint apa yang perlu ditambah (kalau ada) dan mengapa `POST /v1/qc/photos` tidak cukup
- bagaimana frame diambil dari kamera HP (`getUserMedia` → `canvas.toBlob` → POST)
- bagaimana kalau kamera CCTV RTSP: apa yang harus ada di antara kamera dan browser
- berapa ukuran frame yang wajar untuk 3G (hitung, jangan tebak)
- bagaimana frame masuk antrean offline (IndexedDB, bukan `localStorage`)

### 4.4 Query pencarian + skrip fetcher

Untuk tiap tingkat, berikan 3 query bentuk presisi (§1.2) + kata kunci alternatif EN/ID + 2–3 kriteria penilaian konkret.

Lalu sertakan skrip dari §5 supaya pengguna menjalankannya sendiri.

### 4.5 Protokol tempel-balik

Setelah pengguna menempel `live-streaming-candidates.json`, kamu **boleh** mengerjakan §2 dan §3 — hanya untuk repo di JSON itu. Sebutkan jumlah baris JSON yang kamu terima supaya bisa diaudit.

---

## §5 — Skrip fetcher (untuk MODE C, atau kalau `scripts/` belum ada)

Simpan sebagai `scripts/scout_live_streaming.py`. Standard library saja.

Enam hal yang wajib ada:

1. `GET /search/repositories` dengan `sort=stars`, **bukan** `GET /repos/{owner}/{repo}` (60 req/jam, habis sebelum daftar selesai).
2. Sleep 2,2 dtk (token) / 6,5 dtk (tanpa token).
3. Retry HTTP 403/429 memakai `Retry-After`, fallback `X-RateLimit-Reset`.
4. Dedup lintas tingkat berdasarkan `full_name`.
5. Filter relevansi: buang yang `name`+`description`+`topics` tidak memuat kata kunci tingkatnya, **dan** tolak yang hanya cocok di `topics`.
6. Tag otomatis `ARCHIVED` / `STALE` (>730 hari) / `NO-LICENSE` (`spdx_id` null atau `NOASSERTION`).

Versi acuan ada di `scripts/scout_live_streaming.py` di repo ini.

## YANG MEMBUAT JAWABAN INI GAGAL

Sebutkan sendiri kalau salah satu terjadi:

- Ada `owner/repo` yang tidak berasal dari respons API
- Ada latency/bandwidth terisi tanpa sumber
- Semua repo dinilai T3 padahal proyek tidak punya TURN server
- Tidak ada repo yang dibuang
- Bagian "yang tidak ditemukan" kosong
- **MODE C berhenti tanpa mengerjakan §4**

---

## Catatan untuk pemilik proyek (bukan bagian prompt)

- Prompt versi sebelumnya memerintahkan agent **berhenti** kalau tidak ada HTTP. Agent mematuhinya, dan hasilnya nol. §4 memperbaikinya: MODE C sekarang wajib menghasilkan keputusan tingkat + rancangan T1, yang tidak butuh satu repo pun.
- T1 bisa dibangun **hari ini** dengan `POST /v1/qc/photos`. Kalau kebutuhan aslinya "pengawas bisa melihat dapur sedang apa", T1 menjawabnya tanpa dependency baru.
- T3 menambah minimal: signaling server, TURN server, encoder. Untuk demo 3 menit, itu risiko yang tidak sebanding.
- Kalau mau hemat waktu: jalankan prompt ini hanya untuk **T1 dan T2**.
