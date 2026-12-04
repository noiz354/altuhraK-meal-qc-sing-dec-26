# Prompt untuk coding agent — alur CCTV Meal QC

Status: **Draf siap pakai** · Pemilik: Norman · Terkait: `frontend/owner/src/CctvPage.tsx` · `frontend/dapur/` · `kitchen-qc/app/api.py`

## 1. Tujuan

Berikan prompt ini apa adanya ke coding agent pelaksana. Tujuannya: agent yang lebih lemah mengimplementasikan alur **discover kamera → join → stream jalan → gallery kebuka → VLM per segmen** tanpa menebak arsitektur, tanpa membuat jalur stream baru, dan tanpa mengklaim selesai tanpa bukti.

---

## COPY MULAI DARI SINI (paste utuh ke coding agent)

Kamu bekerja di repo `/home/norman2/ai-builder-cup-26-hackathon` (Meal QC / MBG-SPPG). Baca dulu `AGENTS.md` di root — semua aturannya mengikat (test verbose, work log wajib, status fitur hanya naik lewat `docs/05-TRACEABILITY.md`).

### Target pengalaman (satu-satunya yang benar)

```mermaid
flowchart LR
    A[Dapur publish WHIP ke MediaMTX] --> B[WHEP/HLS tersedia + frame tersimpan]
    B --> C[Owner: discover kamera]
    C --> D[Owner klik 1 kamera = JOIN]
    D --> E[Live preview: WHEP → HLS → Snapshot]
    E --> F[Gallery frame kamera itu]
    F --> G[Segmen 10 dtk tutup → 1 frame wakil → VLM advisory per segmen]
```

Aturan momen:
1. **Discover dulu, tanpa ketik ID.** Owner tidak boleh mengetik `cctv` manual. Halaman awal CCTV = daftar dari `GET /v1/cameras/discover`.
2. **Join = satu klik.** Klik baris kamera langsung masuk ruang tonton kamera itu. Tidak ada langkah pilih mode dulu.
3. **Dua jalur tonton saja:** WebRTC/WHEP = live utama (latency rendah) → HLS = cadangan HTTP dari publisher yang sama. MJPEG DIBUANG dari target ini (lihat larangan): jangan membangun, memperbaiki, atau menguji MJPEG sama sekali.
4. **LIVE PREVIEW ADALAH SYARAT LULUS NOMOR SATU** (lihat bagian PERSYARATAN WAJIB — LIVE PREVIEW). Bila owner sudah join dan dapur sudah mengirim frame, gambar bergerak HARUS tampil. Halaman yang hanya menampilkan daftar/gallery/tombol tanpa gambar bergerak = GAGAL, berapa pun banyak fitur lain yang selesai.
5. **Gallery terikat kamera yang sedang di-join**, bukan gallery global campuran. Gallery adalah frame per frame (untuk dilihat manusia).
6. **VLM berjalan per SEGMEN WAKTU, bukan per frame** (lihat Langkah 5). Satu segmen = jendela 10 detik; dari segmen itu diambil maksimal 1 frame wakil untuk dianalisa. Hasilnya selalu advisory (`AiResult`: confidence + evidence + model + prompt_version), tidak pernah vonis, dan selalu menempel pada segmennya — bukan pada tiap frame.

### Kontrak data yang SUDAH ADA — pakai, jangan buat ulang

| Kebutuhan | Endpoint (sudah ada di `kitchen-qc/app/api.py`) | Catatan kunci |
|---|---|---|
| Daftar kamera + status | `GET /v1/cameras/discover` | Balik `{items, live, total}`; item berisi `id, status (live/usang/belum), frame_id, captured_at, hls_url, webrtc_url, join_url` |
| URL publish/tonton 1 kamera | `GET /v1/cameras/{camera_id}/publish` | Balik `whip_url, hls_url, whep_url, mjpeg_url`. Backend hanya BAGI URL, tidak proxy media. Field `mjpeg_url` ADA di respons tapi DILARANG dipakai (lihat larangan MJPEG) |
| Snapshot terbaru | `GET /v1/qc/live/{camera_id}.jpg` | Dari `live_frames`; 404 `unknown_camera` bila belum ada frame — itu JAWABAN JUJUR, bukan bug |
| Daftar frame (gallery) | `GET /v1/qc/live/frames?camera_id=...` | Balik `{items:[{id, camera_id, captured_at...}], next}` |
| Gambar 1 frame gallery | `GET /v1/qc/live/frames/{frame_id}.jpg` | Butuh header auth (lihat larangan di bawah) |
| Segmen + VLM video | `POST /v1/qc/videos/{video_id}/segments`, `POST /v1/qc/videos/{video_id}/analyze` | Segmen default 10 dtk (`segmen_detik`, terpotong 5–60). Analyze menganalisa snapshot per segmen (maks 12 target); tanpa snapshot → status `tanpa_snapshot`; tanpa provider vision → 502 jujur |
| Tiket auth browser | `POST /v1/sse/tickets` | Tiket sekali pakai 60 dtk untuk hal yang tidak bisa set header |

Auth semua endpoint: header `X-Api-Key`. Kunci dev: baca dari env/konfigurasi proyek yang sudah ada, jangan hardcode kunci baru, jangan commit `.env`.

### PERSYARATAN WAJIB — LIVE PREVIEW (tidak bisa ditawar)

Ini adalah inti tugas. Semua langkah lain adalah pendukung.

**Definisi “live preview tampil” (semua harus benar bersamaan):**
1. Terlihat oleh mata: elemen `<video>` di halaman tonton owner menampilkan gambar dapur yang sebenarnya (bukan placeholder, bukan ikon, bukan gambar contoh), minimal selebar area tonton utama — bukan thumbnail gallery kecil.
2. Bergerak tanpa reload: ini video sungguhan (WHEP atau HLS dari MediaMTX), jadi gerakannya kontinu — bukan pergantian gambar diam. Buktikan: gerakan di depan kamera dapur terlihat di owner dalam ≤ 2 detik.
3. Indikator jujur: di dekat gambar ada label teks mode yang sedang aktif (`WebRTC` / `HLS`) + status koneksi. Bila kedua jalur video gagal, tampilkan snapshot terakhir dengan label persis “Snapshot · diperbarui HH:MM:SS” — snapshot terdegradasi ini BUKAN live dan tidak dihitung sebagai live preview yang lulus.
4. Tidak membekukan aplikasi: selama preview tampil, `GET /v1/health` tetap terjawab (buktikan berdampingan). Preview yang membuat API lain timeout = TIDAK LULUS.
5. Berhenti saat ditinggalkan: kembali ke daftar kamera menghentikan stream; membuka halaman lain tidak meninggalkan stream yang terus mengunduh di belakang.

**Yang dinyatakan GAGAL (langsung, tanpa negosiasi):**
- Setelah join, owner hanya melihat teks “Memuat…”, placeholder, gallery, atau snapshot diam — padahal dapur sedang publish. (Pengecualian satu-satunya: dapur memang belum publish; keadaan itu harus terbukti dari status MediaMTX/discover, bukan dari klaim.)
- Gambar tampil tapi beku/tidak pernah bergerak walau ada gerakan di depan kamera.
- Untuk “memperbaiki” kegagalan di atas, agent mengganti gambar dengan data contoh/simulasi tanpa label simulasi, atau diam-diam mengganti video dengan putaran MJPEG/snapshot lalu menyebutnya “live”.

**Gerbang uji live preview (jalankan persis, catat hasilnya):**
1. Backend jalan di `:8017`, MediaMTX jalan. Dapur publish WHIP untuk kamera `cctv` (UI siaran atau publisher setara) sampai path `cctv` berstatus siap di MediaMTX.
2. Owner: buka halaman CCTV → kamera `cctv` dari discover → klik (join). Preview `<video>` harus menampilkan dapur (mode `WebRTC`, atau `HLS` bila WHEP gagal dengan alasan tercatat).
3. Tanpa menyentuh halaman owner, buat gerakan jelas di depan kamera dapur (tangan melambai / berpindah posisi). Gerakan harus terlihat di owner dalam ≤ 2 detik.
4. Sambil preview tampil, jalankan `curl -s --max-time 10 http://127.0.0.1:8017/v1/health` — harus menjawab `{"status":"ok",...}`.
5. Kembali ke daftar kamera. Pastikan tidak ada lagi stream aktif (panel Network browser: tidak ada request WHEP/HLS yang terus berjalan).
- Tulis hasil 5 poin ini dengan nilai eksak: mode yang aktif (WebRTC/HLS), gerakan terlihat ya/tidak + latensinya (detik), respons health, dan keadaan Network setelah keluar. Satu poin gagal = tugas BELUM SELESAI; laporkan poin mana + pesan error persisnya (termasuk error WebRTC/ICE dari console browser).

### Larangan keras (pelanggaran = pekerjaan ditolak)

1. **JANGAN menyentuh MJPEG sama sekali.** Endpoint `GET /v1/qc/live/{camera_id}.mjpeg`, field `mjpeg_url`, dan kode MJPEG di frontend di luar cakupan tugas ini: jangan dibangun, jangan diperbaiki, jangan dipakai sebagai fallback, jangan diuji. Alasan keputusan owner: stream sintetis dari `live_frames` itu menimbulkan bug blob 60 detik + beban worker, dan tidak menambah sumber video baru bila dapur sudah publish WHIP ke MediaMTX. Bila menemukan kode MJPEG yang menghalangi, laporkan — jangan perbaiki diam-diam.
2. **JANGAN** menaruh URL `<video src>`/`<img src>` polos ke endpoint yang butuh `X-Api-Key` tanpa mekanisme auth. Elemen media tidak bisa kirim header custom → pasti 401 untuk snapshot/gallery. Pilih SATU pola konsisten untuk gambar diam (snapshot/gallery): (a) fetch dengan header lalu object URL, atau (b) URL bertiket dari mekanisme yang sudah ada. Jangan campur dua pola dalam satu halaman. (Video WHEP/HLS dari MediaMTX tidak lewat pola ini — browser bicara langsung ke MediaMTX.)
3. **JANGAN** menambah framework backend kedua, queue kedua, DB kedua, atau memanggil vendor AI langsung dari frontend/`app/` di luar adapter registry (`kitchen-qc/app/adapters/`). Semua inferensi lewat registry provider kompatibel-OpenAI.
4. **JANGAN** membuat endpoint stream baru bila endpoint di tabel di atas sudah bisa dipakai. Perbaiki pemakaian, bukan tambah jalur.
5. **JANGAN** menganggap snapshot 404 / `frames: []` sebagai bug untuk “diperbaiki” dengan data palsu. Itu keadaan jujur “belum ada siaran”. UI harus menampilkan keadaan kosong yang benar, bukan gambar contoh.
6. **JANGAN** menampilkan data simulasi tanpa label simulasi di UI.
7. **JANGAN** menjalankan VLM per frame (satu panggilan vision untuk tiap frame gallery). Itu boros biaya dan lambat: gallery bisa berisi puluhan frame, VLM hanya boleh dipanggil per segmen waktu (Langkah 5). Klik frame di gallery hanya menampilkan frame itu besar-besar — analisis tetap per segmen.
8. **JANGAN** mengklaim “selesai/berhasil/live” tanpa bukti perintah + hasil eksak (lihat Bukti wajib).

### Urutan kerja (kerjakan berurutan, jangan lompat)

**Langkah 0 — Peta dulu (tanpa ubah kode).**
Tulis di work log: file mana yang sekarang mengurus discover, join, WHEP/HLS, gallery, VLM di `frontend/owner`, `frontend/dapur`, `frontend/shared/packages/cctv/`, dan backend. Sebutkan nama fungsi persisnya (contoh pola yang sudah ada: `loadCams`, `joinCam`, `playWhep`, `LiveTile`, `LiveGallery`, `SegmentGallery`). Bila menemukan DUA viewer yang tumpang tindih (`LiveTile` vs `CameraTile`), catat — jangan langsung hapus; putuskan di Langkah 3 mana yang jadi viewer utama dan tulis alasannya. Kode MJPEG yang kamu temukan cukup dicatat sebagai “di luar cakupan” — jangan diapa-apakan.

**Langkah 1 — Discover (owner).**
- Halaman CCTV owner saat dibuka menampilkan daftar dari `GET /v1/cameras/discover` (tombol muat ulang boleh, tapi daftar tidak boleh kosong hanya karena user belum mengetik apa pun).
- Tiap baris: nama/id kamera, zona, badge status teks (`Live` / `Usang` / `Belum` — teks, bukan hanya warna), dan waktu frame terakhir bila ada.
- Keadaan kosong yang jujur: bila `total = 0` tampilkan pesan “Belum ada kamera” + petunjuk mulai siaran dari dapur. Bila `status = belum` (belum pernah ada frame) tetap boleh di-klik, tapi halaman tontonnya harus berkata jujur belum ada frame.
- **Bukti wajib:** `curl` discover terhadap backend lokal yang sedang jalan + tangkapan daftar ter-render (atau test). Tulis status HTTP + jumlah item eksaknya.

**Langkah 2 — Join (owner).**
- Satu klik baris kamera → masuk ruang tonton. Simpan `camera_id` terpilih sebagai satu-satunya sumber kebenaran untuk stream, gallery, dan VLM di halaman itu. Ganti kamera = kembali ke daftar, jangan menumpuk state kamera lama.
- Saat join, ambil URL dari `GET /v1/cameras/{camera_id}/publish`. Utamakan `hls_url`/`whep_url` dari respons itu; fallback hitung lokal hanya bila respons gagal — dan catat di log browser mana yang dipakai.
- **Bukti wajib:** `curl` publish untuk kamera yang di-join (tampilkan `whip_url`, `hls_url`, `whep_url` persis seperti dibalas server; abaikan `mjpeg_url`) + log browser berisi kamera yang dipilih.

**Langkah 3 — Stream video (pilih SATU viewer utama).**
- Urutan putar: WHEP/WebRTC dari MediaMTX dulu (URL dari publish: `whep_url`) → bila gagal/tidak ada, HLS (`hls_url`, file `index.m3u8`) → bila keduanya gagal, snapshot terakhir + label “Snapshot · diperbarui HH:MM:SS” (keadaan terdegradasi yang jujur, BUKAN live). MJPEG tidak ada dalam urutan ini.
- Publisher WHEP/HLS membaca sumber yang sama di MediaMTX: pastikan path kamera (`cctv`) benar-benar berstatus siap/publish sebelum menyalahkan player. Cek status path MediaMTX lebih dulu bila video hitam.
- Bila WHEP gagal, catat error persisnya dari browser (ICE/DTLS/SDP) di log sebelum jatuh ke HLS — jangan diam-diam fallback tanpa catatan.
- Tutup/kembali dari halaman tonton WAJIB menghentikan stream (putuskan peer connection / hentikan player; tidak ada stream yatim di belakang).
- **Bukti wajib:** (a) mode yang akhirnya aktif (`WebRTC` atau `HLS`) + URL persis yang dipakai; (b) saat video jalan, `GET /v1/health` tetap menjawab cepat — tampilkan dua hasil berdampingan; (c) **gerbang uji live preview dari bagian PERSYARATAN WAJIB dijalankan utuh dan dicatat 5 poin hasilnya** — tanpa itu Langkah 3 dinyatakan belum dikerjakan.

**Langkah 4 — Gallery (terikat kamera ter-join).**
- Gallery memanggil `GET /v1/qc/live/frames?camera_id=<kamera ter-join>` dan me-refresh berkala selama halaman tonton terbuka.
- Gambar tiap frame dimuat dengan auth yang benar (pola sama seperti Langkah 3, konsisten). Gambar yang gagal dimuat menampilkan placeholder jujur per frame, bukan membekukan seluruh gallery.
- Keadaan kosong jujur: `items: []` → pesan “Belum ada frame untuk kamera ini” — BUKAN error.
- **Bukti wajib:** setelah dapur mengirim ≥1 frame: `curl` frames menampilkan ≥1 item untuk kamera itu + gallery ter-render menampilkan frame yang sama (samakan `id` frame-nya).

**Langkah 5 — VLM per segmen waktu (advisory, realistis).**
VLM **tidak** dipanggil per frame. Polanya segmen-waktu, sama seperti yang sudah disediakan backend:
- Rekaman/siaran dipotong jadi segmen 10 detik (`POST /v1/qc/videos/{video_id}/segments` dengan `segmen_detik: 10`; backend membatasi 5–60 dtk).
- Saat segmen tertutup, ambil **maksimal 1 frame wakil** dari segmen itu (frame pertama yang valid di segmen tersebut) sebagai snapshot segmen. Satu segmen = maksimal satu panggilan vision.
- Analisa dijalankan per segmen lewat `POST /v1/qc/videos/{video_id}/analyze` (boleh batch beberapa segmen sekaligus; backend menganalisa snapshot tiap segmen, maks 12 target). Jangan memanggil analyze untuk segmen yang sudah punya hasil — hasil lama dipakai ulang.
- Hasil tampil menempel pada **segmennya** di gallery segmen (`SegmentGallery`): rentang waktu segmen + verdict + confidence + evidence + nama model. Tanpa evidence → status “perlu ditinjau manusia” (`needs_review`), bukan verdict tegas. Peringatan P4 wajib diingat: frame/segmen adalah observasi, bukan bukti gizi/keracunan/pelanggaran — label di UI harus “advisory”.
- Tanpa snapshot untuk segmen itu → status `tanpa_snapshot` (jujur, bukan error). Tanpa provider vision terdaftar → pesan jujur dari server (502), bukan hasil karangan.
- **Bukti wajib:** untuk 1 rekaman nyata: daftar segmen yang terbentuk (jumlah + `segmen_detik`), lalu hasil analyze untuk ≥1 segmen berisi `confidence`, `evidence`, `model` (tampilkan terpotong aman, tanpa secret) — atau bukti `tanpa_snapshot`/502 jujur bila memang belum ada snapshot/provider. Tulis juga jumlah panggilan vision yang terjadi (harus ≤ jumlah segmen, bukan ≤ jumlah frame).

**Langkah 6 — Sisi dapur (pengirim).**
- Dapur adalah sumbernya: siaran WHIP lewat `useLiveBroadcast` + `publishWhip` harus benar-benar publish ke MediaMTX pada path `camera_id` yang sama dengan yang owner join (itu yang membuat WHEP/HLS owner punya sumber). Mode kirim frame JPEG (`live_frames`) tetap berguna untuk snapshot/gallery/segmen, tapi BUKAN pengganti publish video.
- **Bukti wajib:** mulai siaran dari dapur, lalu buktikan: (a) path kamera berstatus siap di MediaMTX (atau publish-info + percobaan WHEP owner berhasil), (b) snapshot membuktikan frame ikut tersimpan: `GET /v1/qc/live/frames?camera_id=...` berisi ≥1 frame dan `GET /v1/qc/live/{camera_id}.jpg` menjawab 200 dengan ukuran byte > 0. Sebelum siaran dimulai, snapshot yang 404 adalah BENAR — jangan “diperbaiki”.

### Terlarang selama pengerjaan

- Diam-diam mengganti target: jangan menambah halaman CCTV baru di peran lain (sekolah/sopir/admin/medis) — target hanya owner (penonton) + dapur (pengirim).
- Refactor besar-besaran file lain. Sentuh sekecil mungkin: halaman CCTV owner, tile/gallery bersama, hook siaran dapur, dan backend hanya bila kontrak di atas benar-benar kurang.
- Menghapus viewer lama (`LiveTile`/`CameraTile`) tanpa mencatat keputusan + test yang mengunci pilihanmu di work log.
- Menjalankan test dengan `-q`/`tail -3` untuk menyembunyikan kegagalan. Perintah test ke manusia WAJIB verbose.

### Perintah verifikasi (salin persis, simpan ke file)

Jalankan dari root repo. Backend lokal: port `8017`, DB lokal `127.0.0.1:5433` (bukan Docker).

```bash
cd /home/norman2/ai-builder-cup-26-hackathon
LOG=/tmp/opencode/cctv-alur-test.log

env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest \
  kitchen-qc/tests/test_cctv_discover.py \
  kitchen-qc/tests/test_owner_lihat_siaran.py \
  kitchen-qc/tests/test_snapshot_frame_hp.py \
  kitchen-qc/tests/test_camera_audit.py \
  -vv --tb=long -p no:cacheprovider 2>&1 | tee "$LOG" | tail -40

echo "exit=${PIPESTATUS[0]}"
echo "tersimpan: $LOG"
cat "$LOG"
```

Dan pemeriksaan manual berurutan (backend harus sudah jalan di `:8017`):

```bash
{
echo "=== health (harus cepat, bahkan saat MJPEG dibuka) ==="
curl -s --max-time 10 http://127.0.0.1:8017/v1/health; echo
echo "=== discover ==="
curl -s --max-time 15 -H "X-Api-Key: dev-admin-token" http://127.0.0.1:8017/v1/cameras/discover | head -c 400; echo
echo "=== publish (abaikan field mjpeg_url) ==="
curl -s --max-time 15 -H "X-Api-Key: dev-admin-token" http://127.0.0.1:8017/v1/cameras/cctv/publish; echo
echo "=== snapshot (404 jujur bila belum ada frame) ==="
curl -s --max-time 20 -H "X-Api-Key: dev-admin-token" http://127.0.0.1:8017/v1/qc/live/cctv.jpg -o /tmp/opencode/cctv-bukti.jpg -w "snap=%{http_code} %{size_download}B\n"
echo "=== frames ==="
curl -s --max-time 15 -H "X-Api-Key: dev-admin-token" "http://127.0.0.1:8017/v1/qc/live/frames?camera_id=cctv&limit=3" | head -c 400; echo
} 2>&1 | tee /tmp/opencode/cctv-alur-manual.log
cat /tmp/opencode/cctv-alur-manual.log
```

### Definisi selesai (semua harus tercentang dengan bukti)

- [ ] Discover: daftar kamera muncul tanpa ketik ID; status teks benar; keadaan kosong jujur.
- [ ] Join: 1 klik → ruang tonton; `camera_id` tunggal menggerakkan stream + gallery + VLM.
- [ ] **LIVE PREVIEW (paling utama): gerbang uji 5 poin lulus — video tampil setelah join (WebRTC/HLS), gerakan di dapur terlihat ≤ 2 dtk, label mode jujur, health tetap menjawab saat preview jalan, stream berhenti saat keluar halaman. Snapshot diam TIDAK dihitung lulus. Satu poin gagal = belum selesai.**
- [ ] Stream: WHEP dicoba pertama, HLS cadangan dari publisher yang sama; snapshot terdegradasi berlabel jujur; stream berhenti saat keluar halaman. MJPEG tidak dibangun/diperbaiki/dipakai.
- [ ] Gallery: frame kamera ter-join tampil; refresh berkala; kosong = pesan jujur.
- [ ] VLM: per segmen 10 dtk (maks 1 panggilan vision per segmen); hasil advisory menempel di segmennya; jumlah panggilan ≤ jumlah segmen (bukan frame); `tanpa_snapshot`/502 ditampilkan jujur.
- [ ] Test verbose di atas hijau (atau kegagalannya ditulis apa adanya + alasannya).
- [ ] Work log ditulis mengikuti bagian “Dokumentasi wajib” di bawah.

### Dokumentasi wajib (dari AGENTS.md — bukan opsional)

1. Buat/perbarui work log `docs/work/YYYY-MM-DD-<slug>.md` dari `docs/work/_TEMPLATE.md`. Isi §8 wajib: tabel `Fitur | Test (file::test persis) | Dampak bila rusak`. Setiap hal yang dilewati dicatat di §5/§6 work log — kalimat “saya lewati” di chat tanpa baris di file = klaim selesai tidak sah.
2. Bila perilaku/status fitur berubah: perbarui spec fitur terkait + `docs/05-TRACEABILITY.md`. Jangan menaikkan status tanpa test.
3. Akhiri dengan menjalankan verifikasi dokumen proyek dan mencatat hasil eksaknya di work log.

### Cara melapor ke manusia

Laporkan per langkah (0–6): SELESAI / GAGAL / DILEWATI + bukti eksaknya (status HTTP, jumlah item, nama test, isi file log). **Laporan pertama yang wajib ada adalah hasil gerbang uji live preview (5 poin)** — laporan tanpa itu dianggap belum melaporkan apa pun. Dilarang menulis “sudah jalan”, “harusnya bisa”, “kurang lebih live” tanpa angka. Bila macet > 2 percobaan pada langkah yang sama: berhenti, tulis langkah + pesan error persis + apa yang sudah dicoba, lalu minta arahan — jangan menebak jalur baru.

## COPY SELESAI DI SINI

---

## 2. Perubahan dokumen ini

| File | Perubahan |
|---|---|
| `docs/work/2026-12-02-prompt-coding-agent-cctv-alur.md` | Baru: prompt paste-siap di atas |

## 3. Bukti

- Kontrak endpoint di prompt diverifikasi dari kode berjalan: `kitchen-qc/app/api.py` — `discover_cameras` (baris 1872), `camera_publish_info` (1925), `list_live_frames` (2334), `get_live_frame` (2441), `create_video_segments`/`analyze_video_vlm` (3841/3874). Endpoint MJPEG `get_live_mjpeg` (3078) sengaja TIDAK dipakai lagi di prompt (keputusan buang MJPEG).
- Perintah test di prompt memakai test yang relevan dengan alur WHEP/HLS (`test_cctv_discover.py`, `test_owner_lihat_siaran.py`, `test_snapshot_frame_hp.py`, `test_camera_audit.py`) dengan format verbose wajib proyek (`-vv --tb=long -p no:cacheprovider`, simpan ke `/tmp/opencode/cctv-alur-test.log`). Test MJPEG (`test_stream_nyata.py`) dikeluarkan dari daftar sejak MJPEG dibuang.

## 4. Keputusan

- **Prompt berbentuk kontrak + larangan + bukti, bukan daftar fitur.** Alasan: agent lemah gagal bukan karena kurang fitur, tapi karena menebak (MJPEG-blob, `<img>` tanpa auth, data palsu untuk menutupi 404). Maka yang dikunci: urutan momen, kontrak yang sudah ada, dan bukti per langkah.
- **404 snapshot / `frames: []` dinyatakan BENAR di dalam prompt.** Alasan: kegagalan sesi ini berawal dari memperlakukan keadaan “belum ada siaran” sebagai bug.
- **Tidak ada instruksi membuat endpoint baru.** Alasan: keenam kebutuhan alur sudah punya endpoint; yang rusak adalah pemakaian di frontend.
- **Periode VLM = segmen 10 detik, bukan per frame** (revisi 2026-12-02 atas arahan owner). Alasan: per frame tidak realistis (biaya panggilan vision per frame + latency); pola industri dan backend yang ada (`segments`/`analyze` di `api.py:3841/3874`) memang per segmen: 1 snapshot wakil → 1 panggilan → hasil menempel di segmen. Gallery per frame tetap untuk manusia; analisis tidak ikut per frame.
- **Live preview dinaikkan jadi syarat lulus eksplisit** (revisi 2026-12-02 atas arahan owner: “live preview wajib tampil”). Alasan: target menonton owner tidak boleh tersirat dari Langkah 3 — agent lemah bisa menyelesaikan discover/gallery/VLM lalu melaporkan selesai tanpa satu gambar pun bergerak. Kini ada definisi 5 unsur (terlihat, bergerak ≤2 dtk, label jujur, health tidak macet, berhenti saat keluar), daftar gagal-langsung, dan gerbang uji yang hasilnya wajib dilaporkan pertama.
- **MJPEG dibuang dari target** (keputusan owner 2026-12-02). Alasan: WHEP sudah didukung MediaMTX sebagai live utama dan HLS tersedia dari publisher yang sama; stream MJPEG sintetis backend dari `live_frames` hanya menambah bug (blob 60 dtk, worker tertahan) tanpa sumber video baru. Prompt kini: dilarang membangun/memperbaiki/memakai/menguji MJPEG; field `mjpeg_url` di respons publish diabaikan; endpoint backend `.mjpeg` tidak disentuh (menghapusnya = tugas terpisah). Syarat lulus kini hanya WHEP → HLS, dengan snapshot sebagai degradasi jujur yang tidak dihitung live.
- **Tambah `src` saat siaran dimulai** (2026-12-02, atas arahan owner). Alasan: `<video>` tanpa sumber tidak bisa di-play — tombol ▶ tidak merespons sama sekali, dan `autoPlay` tanpa `src` tidak memulai apa-apa. `HlsPlayer` shared kini memanggil `play()` eksplisit saat HLS terpasang (dipakai dapur + owner); owner mengisi `video.src = whep_url` di awal `playWhepNow()` sebelum negosiasi, plus `play()` eksplisit sebelum/sesudah `playWhep()` (autoplay muted bisa diblokir diam-diam). Server tidak berubah; tidak ada framework baru.

## 5. Open question

- `Q-CCTV-PROMPT-1` — Mekanisme auth gambar untuk `<img>` (fetch-stream progresif vs URL bertiket) belum diputuskan di prompt; prompt mewajibkan SATU pola konsisten + bukti, tapi pilihan finalnya keputusan implementasi agent + review owner. Dampak: pilihan yang salah mengulangi 401 atau stream diam 60 detik.

## 6. Yang dilewati

- Prompt ini tidak mengeksekusi implementasinya — sesuai permintaan (“buatkan penjelasan untuk coding agent”, no code di sesi ini selain dokumen). Implementasi + test hijau adalah pekerjaan penerima prompt.
- Verifikasi penuh `python3 scripts/verify_docs.py` belum dijalankan untuk dokumen ini saja; dicatat agar tidak diklaim PASS.

## 7. Next step

- [ ] Berikan prompt (bagian COPY) ke coding agent pelaksana.
- [ ] Terima laporan per langkah 0–6 + dua file log, baru nilai.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Discover kamera owner | `kitchen-qc/tests/test_cctv_discover.py::test_discover_ketemu_setelah_seed` | Owner harus ketik ID manual; kamera siaran dapur tidak pernah ketemu |
| Join + publish URL | `kitchen-qc/tests/test_owner_lihat_siaran.py::test_join_ketemu_hls_dan_publish_setelah_seed` | Klik kamera tidak menghasilkan URL tonton; stream tidak pernah mulai |
| Stream video WHEP/HLS | Gerbang uji live preview 5 poin di prompt (manual, dicatat di work log penerima) | Owner join tapi video hitam/beku; tidak ada jalur live yang lulus |
| Snapshot dari frame HP | `kitchen-qc/tests/test_snapshot_frame_hp.py` (nama test di dalam file) | Tile owner menampilkan 404/placeholder padahal dapur sudah siaran |
| Audit kamera | `kitchen-qc/tests/test_camera_audit.py` (nama test di dalam file) | Aksi kamera tidak terlacak; tidak bisa dibuktikan siapa mengubah apa |
| Dokumen prompt ini | Pemeriksaan manual: prompt menyebut kontrak dari `api.py:1872/1925/2334/2441/3841` dan tidak lagi mensyaratkan MJPEG | Agent penerima menebak endpoint yang tidak ada; alur target tidak tercapai |
