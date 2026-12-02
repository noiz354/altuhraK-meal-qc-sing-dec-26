# 01 — Audit UI/UX Meal QC · Dapur

Ukuran: 412×915 CSS px (DPR 2, mobile, touch). Backend `ENV=LOCAL` nyata.
Skor Lighthouse mobile: **a11y 98 · best-practices 96 · SEO 82 · agentic-browsing 50**
(44 audit lulus, 6 gagal). Bukti: `bukti/lighthouse/report.html`.

---

## 1. Peta layar yang diaudit

```mermaid
flowchart TD
  L[Layar kunci<br/>PIN / passkey] --> U[Unggah]
  L --> A[APD]
  L --> N[Nota]
  L --> K[Kamera]
  L --> M[Monitor]
  L --> V[Klip]
  L --> S[Suhu]
  L --> Z[Zona]
  L --> T[Tanya SOP]
  L --> B[Lacak]
  L --> X[Labs]

  style U fill:#34D399,color:#041411
  style M fill:#34D399,color:#041411
  style X fill:#F87171,color:#041411
```

11 tujuan dalam **satu nav grid 3 kolom** (bukan tab bar), semuanya terlihat sekaligus
di atas setiap layar.

---

## 2. Temuan kritis (P0)

### P0-1 · Navigasi 11 tombol 3 kolom menempati 22% layar

- Elemen: `<nav aria-label="Navigasi dapur">` → 3 grup (`Utama`/`Pantau`/`Info`) ×
  4–5 tombol `.btn` `min-height:64px`.
- Terukur dari tangkapan layar: blok nav **≈200 px** dari 915 px = **22% viewport**,
  dan itu terjadi di **semua 11 layar** (sticky di atas).
- Isi nav mencampur 6 label Inggris (`Upload, PPE, Receipts, Camera, Monitor, Klip`)
  dan 5 Indonesia (`Suhu, Zona, Tanya SOP, Track, Labs`).
- "Labs" (eksperimen berlabel *simulasi*) mendapat slot yang sama besar dengan
  "Unggah" (tugas harian wajib).
- **Dampak**: tugas utama (unggah bukti) bersaing dengan 10 tujuan lain; ibu jari harus
  menjangkau 3 kolom di area atas layar yang tidak nyaman untuk satu tangan.

### P0-2 · Layar unggah 2.541 px CSS (2,8 layar) sebelum "Kirim bukti"

Urutan blok pada tab `unggah` (semua wajib dilewati, tanpa progres):

1. `QuarterStepper` Q1–Q4 (4 tombol)
2. `CameraCapture` — "Buka kamera" + placeholder 200 px
3. `HumanEstimateInput` — 3 radio + catatan + "Simpan estimasi"
4. Tombol `.shot` "Ambil foto ompreng" (jalur foto **ketiga**)
5. `fieldset.quarters` — radio Q1–Q4 **duplikat** dari langkah 1
6. Tombol rekam suara
7. Catatan + suhu
8. Baru: **Kirim bukti**

Terukur: `document.body` tinggi **5.082 px @DPR2 = 2.541 CSS px** → 2,8× tinggi viewport.
**Dua kontrol berbeda untuk satu state** (`kuartal`), **tiga jalur ambil foto**
(`CameraCapture`, `.shot`, `<input id="photo-file" hidden>`).

### P0-3 · Error teknis mentah tampil ke kru dapur

| Layar | Teks yang muncul ke pengguna | Seharusnya |
|---|---|---|
| Tanya SOP | `invalid_api_key` (di bubble AI) | "Tanya SOP belum aktif — hubungi admin." |
| Suhu | `Gagal: invalid_signature` | "Kirim suhu hanya bisa dari sensor, bukan dari HP." |
| Zona → lokasi | `Gagal: kind_tidak_dikenal` | "Daftar sekolah belum tersedia." |
| Kamera | `Gagal: camera_not_found` | "Kamera cctv1 belum terdaftar. Tambah dulu." |
| Zona | `{"batch_id":null,"zones":{"terima":{"tone":"none","evidence":[]…` | 6 kartu zona berstatus |
| Zona → AKG | `{"items":[{"jk":"semua","usia_min":1,…` | tabel AKG per kelompok usia |
| Klip | `Klip terkirim: ` (ID kosong, **sukses palsu**) | "Klip gagal diunggah (server error 500)." |

7 dari 11 layar menampilkan string internal atau JSON mentah.

### P0-4 · "Offline" dipakai untuk tiga keadaan berbeda

`useConnectivity` probe `GET /v1/health` tiap **2.000 ms** (`reconnectDelayMs: 2000`).
Probe gagal → `OfflinePill` merah **"Offline · 0 foto menunggu"** yang `position:fixed`
menutupi konten (terlihat menimpa teks di `bukti/01-unggah.png`).

Padahal penyebab gagal bisa: (a) HP benar-benar offline, (b) server mati, (c) gateway
vision belum dikonfigurasi (`502 vision_gagal:UnsupportedProtocol`). Ketiganya
dilaporkan sebagai "Tidak tersambung. Bukti disimpan di HP…" — **kru akan menunggu
sinyal yang tidak pernah datang**.

Ditambah: `useConnectivity` dipanggil **dua kali** (`App.tsx:300` dan
`OfflinePill.tsx:7`) → 2 probe × tiap 2 dtk = **±60 request/menit** hanya untuk health.

---

## 3. Temuan per layar

### 3.1 Layar kunci (`bukti/01-unggah.png`)

| # | Temuan | Severity |
|---|---|---|
| K-1 | Dua identitas bertumpuk: badge `D2` (28 px) + heading `Kitchen 02` | Sedang |
| K-2 | 11 field tanpa `id`/`name` (log Chrome: *"A form field element should have an id or name attribute (count: 11)"*) | Sedang |
| K-3 | `input type=password` di luar `<form>` (log Chrome) — password manager tidak bisa mengisi | Sedang |
| K-4 | Input PIN tanpa `autocomplete="current-password"`; WCAG 2.2 *Accessible Authentication* minta alternatif non-kognitif — **sudah ada** (passkey), tapi tombolnya ditaruh di atas tanpa penjelasan kapan dipakai | Ringan |
| K-5 | Pesan `PIN 4 angka. Coba lagi, tidak akan terkunci.` muncul setelah salah, **bukan** sebagai hint sebelum mengetik | Ringan |

### 3.2 Unggah (`bukti/01-unggah.png`, `12-unggah-setelah-foto.png`)

| # | Temuan | Severity |
|---|---|---|
| U-1 | P0-2 di atas: 8 blok sebelum tombol kirim, 2,8 layar | **Kritis** |
| U-2 | Kuartal dipilih dua kali (`QuarterStepper` + `fieldset.quarters`) | Tinggi |
| U-3 | Tiga jalur foto; label berbeda untuk hal sama ("Buka kamera" / "Ambil foto ompreng" / input tersembunyi) | Tinggi |
| U-4 | `HumanEstimateInput` menulis ke backend (`POST /v1/inspections/d01-Q2/estimate` → **201**) tapi hasilnya tidak pernah ditampilkan kembali; status hanya teks `Estimasi tersimpan. Sekarang foto dinilai AI.` lalu hilang saat re-render | Tinggi |
| U-5 | Teks `Tidak ada saran AI — laporan tetap bisa dikirim manual.` adalah **kondisi kosong permanen** (verdict tidak pernah datang karena 502) — bukan empty state yang menjelaskan sebab | Tinggi |
| U-6 | "Simulated data MBG-2026-11-27-A · SDN 05" hardcoded di JSX, bukan dari API | Sedang |
| U-7 | Dua penghitung antrean berbeda: chip `Antrean 0` (state `queueCount`) dan pill `0 foto menunggu` (`usePhotoOutbox.pendingCount`) | Sedang |
| U-8 | `queueCount` tidak dibaca dari Dexie saat mount (hanya saat `visibilitychange`) → setelah reload selalu `0` meski antrean berisi | Sedang |
| U-9 | Tombol `.shot` (kotak 160 px) isinya teks dua baris dengan `<br/>`; saat ada foto, `<img>` tanpa rasio tetap → tinggi melompat (CLS) | Sedang |
| U-10 | EN/ID switch 40×32 px — **di bawah 44×44 minimum** | Tinggi |
| U-11 | Setelah switch ke EN, sebagian teks tetap Indonesia (`Simpan estimasi`, `Kirim bukti`, `Sesi aktif` berubah tapi `Unggah bukti` tidak konsisten) | Tinggi |
| U-12 | `<html lang="en">` padahal konten utama bahasa Indonesia → pembaca layar salah melafalkan | Tinggi |

### 3.3 APD (`bukti/02-apd.png`)

| # | Temuan | Severity |
|---|---|---|
| A-1 | Checkbox 13×13 px (log terukur) untuk 3 item APD — target sentuh jauh di bawah 44 px | Tinggi |
| A-2 | Label "Penutup kepala / Masker / Kebersihan tangan" dipetakan dari key objek (`kepala/mask/ceram`) via ternary bertingkat — `ceram` = "Kebersihan tangan" tidak konsisten dengan namanya | Ringan |
| A-3 | "Ambil 5 foto berkala" tanpa progres (5 frame × 800 ms) — tidak ada indikator selama ±4 dtk | Sedang |
| A-4 | Halaman kosong setelah tombol; tidak ada riwayat foto APD | Sedang |

### 3.4 Nota (`bukti/03-nota.png`, `bukti/14-nota-hasil.png`)

| # | Temuan | Severity |
|---|---|---|
| N-1 | Endpoint jalan (`POST /v1/invoices` → **201**), tapi hasil untuk nota asli 16 KB: `Estimated total Rp0` + `The receipt could not be read` → gateway vision belum ada. UI tidak membedakan "nota tidak terbaca" vs "layanan belum aktif" | Tinggi |
| N-2 | Kotak foto nota kosong setinggi 160 px tanpa ikon kamera (bandingkan tab Unggah yang punya ikon) | Ringan |
| N-3 | `<input type=file>` tersembunyi dipanggil dari tombol — benar, tapi tidak ada umpan balik saat file terlalu besar/ditolak | Sedang |
| N-4 | Hasil `rows` dirender `<ul>` tanpa header kolom (item · qty · harga bercampur satu baris) | Sedang |

### 3.5 Kamera (`bukti/04-kamera.png`)

| # | Temuan | Severity |
|---|---|---|
| C-1 | 5 tombol aksi setara tanpa hierarki: `Muat kamera`, `Tambah kamera`, `Alert per kamera`, `Catat alert`, `Muat alert live` | Tinggi |
| C-2 | Dua field teks (`cctv1`, `zona-a`) **berfungsi ganda**: dipakai untuk tambah kamera *dan* untuk ID saat lihat alert — pengguna tidak tahu field mana milik alur mana | Tinggi |
| C-3 | "Alert per kamera" → `GET /v1/cameras/cctv1/alerts` **404**; "Catat alert" dengan ID default → **404** `camera_not_found`. Setelah ID diganti `cctv-demo` → berhasil (`Alert kamera tercatat.`) — jadi kegagalan default bukan bug backend, tapi **default ID yang tidak pernah ada** | Tinggi |
| C-4 | Daftar kamera dirender `<p class="hint">` per baris, bukan kartu/daftar berstatus | Sedang |
| C-5 | `camAlertOut` (JSON 400 karakter) dirender `.mono` — tidak terbaca | Tinggi |

### 3.6 Monitor (`bukti/05-live.png`)

| # | Temuan | Severity |
|---|---|---|
| M-1 | Data nyata masuk: `GET /v1/qc/live/policy` 200 + `GET /v1/qc/live/frames` 200, 10 frame tampil (`cctv · 9 KB · 14.22`) | — (bagus) |
| M-2 | Daftar frame hanya `<li class="hint">` berisi `cctv · 9 KB · 14.22` ×10 — tidak ada thumbnail, tidak ada kamera berbeda | Tinggi |
| M-3 | `ErrorState` "Monitoring is not enabled yet / Contact the admin…" **tetap tampil** berdampingan dengan 10 frame yang berhasil dimuat (lihat `bukti/05-live.png`). Kondisi error tidak saling eksklusif dengan kondisi sukses | **Kritis** |
| M-4 | `Loading monitor settings...` tidak pernah selesai di screenshot pertama — teks loading tanpa skeleton | Sedang |
| M-5 | Dua blok "Siaran live" + "Kitchen cameras" + "Show cameras" — tiga kontrol berbeda untuk satu niat (melihat kamera) | Tinggi |
| M-6 | Bahasa: judul `Kitchen monitor`, hint Indonesia, `Monitoring is not enabled yet` Inggris — dalam satu layar | Tinggi |

### 3.7 Klip (`bukti/06-video.png`)

| # | Temuan | Severity |
|---|---|---|
| V-1 | **Upload klip 100% gagal**: `POST /v1/qc/videos` → **500** `AttributeError: module 'app.config' has no attribute 'ALLOWED_VIDEO_EXTS'` (`api.py:3739`) | **Kritis** |
| V-2 | UI melaporkan **sukses palsu**: `Klip terkirim: ` (ID kosong) — `api.js` memetakan 500→`{offline:true}`, `App.tsx` membaca `result` yang undefined | **Kritis** |
| V-3 | `<input type=file>` native `Choose File No file chosen` — tidak bisa dipakai tangan basah (melanggar janji "tanpa mengetik" di layar Unggah) | Tinggi |
| V-4 | Empat tombol aksi (`Lihat hasil kepatuhan`, `Lihat digest`, `Klasifikasi piring`) berbagi satu kotak output `.mono`; `Klasifikasi piring` memakai file klip sebagai input foto | Tinggi |
| V-5 | Hasil digest/plate = JSON string 400 karakter di `.mono` | Tinggi |

### 3.8 Suhu (`bukti/07-suhu.png`)

| # | Temuan | Severity |
|---|---|---|
| S-1 | **Tidak bisa dipakai dari UI**: `POST /v1/webhooks/coldchain` → **401** `invalid_signature` (endpoint didesain untuk webhook sensor ber-HMAC, bukan form manusia) | **Kritis** |
| S-2 | Field "Waktu (ISO, kosong = sekarang)" — kru dapur diminta mengetik `2026-12-02T07:02:36.21Z` | Tinggi |
| S-3 | Form kosong bisa dikirim; validasi baru muncul sebagai `Gagal: invalid_signature` (bukan "isi batch dulu") | Tinggi |
| S-4 | Tidak ada daftar batch untuk dipilih; `Batch ID` harus diketik manual | Tinggi |

### 3.9 Zona (`bukti/08-zona.png`, `13-zona-terisi.png`)

| # | Temuan | Severity |
|---|---|---|
| Z-1 | `GET /v1/qc/zones` → **200** tapi dirender JSON mentah 400 karakter terpotong di `.mono` | **Kritis** (UX) |
| Z-2 | `GET /v1/nutrition/akg` → **200**, JSON mentah; data AKG lengkap per usia (1–3, 4–6, …) terbuang | **Kritis** (UX) |
| Z-3 | `GET /v1/locations/sekolah` → **422** `kind_tidak_dikenal` — backend hanya menerima `sppg|school` (`api.py:2848`), frontend mengirim `sekolah` (`api.js:81`) | **Kritis** |
| Z-4 | Semua zona `tone:"none"`, `gate:"simulasi"` — UI tidak menjelaskan bahwa zona belum punya data | Tinggi |
| Z-5 | Tiga tombol berurutan tanpa hubungan visual antar hasil (hasil Zona tetap tampil saat AKG dimuat) | Sedang |

### 3.10 Tanya SOP (`bukti/09-tanya.png`)

| # | Temuan | Severity |
|---|---|---|
| T-1 | **Selalu 401**: `<SoraChat />` dirender tanpa prop `apiKey` (`App.tsx:653`) → `POST /v1/copilot/ask` tanpa `X-Api-Key` | **Kritis** |
| T-2 | Jawaban gagal = kode mentah `invalid_api_key` di bubble AI | **Kritis** |
| T-3 | `<p class="hint">Offline: pertanyaan tidak diantre — jaringan dibutuhkan untuk RAG.</p>` **selalu tampil** (statis di `SoraChat.tsx:55`), bahkan saat online dan saat gagal 401 — menyesatkan | Tinggi |
| T-4 | Composer: `<textarea>` 22 px lebar efektif (terukur) + tombol "Kirim" — textarea tidak melebar | Tinggi |
| T-5 | Tidak ada riwayat/quick prompt; pertanyaan contoh hanya di placeholder | Sedang |

### 3.11 Lacak (`bukti/10-lacak.png`)

| # | Temuan | Severity |
|---|---|---|
| B-1 | Tombol utama "Lacak batch" **berpindah ke tab Monitor** (`onTrack={() => setTab("live")}`), bukan melacak batch | **Kritis** |
| B-2 | Timeline 4 langkah (06.30 Dimasak … 09.15 Dinilai) **hardcoded di JSX**, bukan dari API | Tinggi |
| B-3 | "Salin ID" tanpa umpan balik "tersalin" | Sedang |
| B-4 | Batch ID `MBG-2026-1201-0042` (12 Jan) berbeda dari batch di layar Unggah `MBG-2026-11-27-A` — dua sumber data | Sedang |

### 3.12 Labs (`bukti/11-labs.png`)

| # | Temuan | Severity |
|---|---|---|
| L-1 | "Tampilkan Labs" = satu klik tambahan sebelum konten; di nav Labs sudah jadi tujuan sendiri | Sedang |
| L-2 | 5 blok eksperimen (3D, klip 3 dtk, cup, CCTV, klip→VLM) masing-masing punya tombol sendiri tanpa urutan | Sedang |
| L-3 | Label `Tutup.dispose()` — nama method kode bocor ke UI | Tinggi |
| L-4 | Tombol "Rekam klip 3 dtk" tapi hint menyebut `MAX_CLIP_MS 30000` — dua durasi berbeda di satu kartu | Tinggi |
| L-5 | Blok Labs memakai `document.body` sebagai target mount 3D (`mountKitchen3d(document.body)`) | Sedang |

---

## 4. Temuan lintas layar

| # | Temuan | Bukti |
|---|---|---|
| X-1 | **Tidak ada `<main>` landmark** | Lighthouse `landmark-one-main` gagal; `document.querySelectorAll('main').length = 0` di 11 layar |
| X-2 | **`<html lang="en">`** padahal UI Indonesia | Lighthouse menandai `html lang="en"`; teks `Sesi aktif`, `Kirim bukti` |
| X-3 | Tidak ada `meta description` | Lighthouse `meta-description` gagal |
| X-4 | `robots.txt` tidak valid (21 error) — karena dev server SPA mengembalikan `index.html` untuk semua path | Lighthouse `robots-txt` gagal |
| X-5 | Footer marketing ("Team altuhraK · Google Cloud AI Builder Cup 2026 · Built on the Google Cloud ecosystem · Indonesia") tampil di **setiap** layar operasional | 11/11 screenshot |
| X-6 | **Dua sumber token warna**: `src/index.css` (`:root --primary oklch(0.79 0.155 162)`) dan `src/design-tokens.css` (`@theme` + `--bg-surface` dll). Layar memakai campuran `.btn/.card/.chip` (index.css) dan utility Tailwind (komponen) | `index.css:1-25` vs `design-tokens.css:6-30` |
| X-7 | Semua `.btn` `min-height:64px` — termasuk tombol sekunder; 24 `<button>` di layar Unggah | `index.css:52` |
| X-8 | Tidak ada skeleton/loading state; hanya teks (`Menilai foto…`, `Loading monitor settings...`) | 4 layar |
| X-9 | **Deep link dibuang**: buka `?tab=video` → setelah PIN, mendarat di `Unggah` dan URL ditimpa `?tab=unggah` | Terukur: `{"h1":"Upload evidence","url":"?tab=unggah"}` |
| X-10 | `history.replaceState` (bukan `pushState`) → tombol **back** tidak kembali ke tab sebelumnya, keluar dari aplikasi. Komentar `App.tsx:317` menjanjikan sebaliknya | `App.tsx:318-322` |
| X-11 | Reload selalu mengunci layar (state `locked` awal `true`, sesi tidak dipersist) — 10 menit TTL tidak relevan karena reload pun mengunci | Terukur 3× |
| X-12 | Kontras lolos (a11y 98), target sentuh: hanya EN/ID (40×32) & checkbox APD (13×13) di bawah 44 px | `evaluate_script` ukur `getBoundingClientRect` |
| X-13 | Tidak ada horizontal scroll di 11 layar (`scrollWidth == clientWidth == 412`) | Terukur |

---

## 5. Yang sudah baik (jangan dirusak saat redesign)

1. **Token warna OKLCH + status semantik** (`--status-ok/warn/alert`) sudah benar dan
   dipakai konsisten; kontras lolos WCAG AA.
2. **Kejujuran domain** tertulis di UI: "Foto bukan bukti gizi, keracunan, atau
   kecurangan", "Hasil AI hanya saran", "Perlu verifikasi". Ini nilai produk (P4) —
   pertahankan.
3. **Pola optimistic + antrean** (`usePhotoOutbox`, status `pending→uploading→synced→failed`)
   sudah benar arsitekturnya; `POST /v1/photos/upload` idempoten via `client_id` (201).
4. **Lazy-load modul berat** sudah nyata (three.js, hls) — tidak ada `<script>` top-level.
5. **`role="status"`/`aria-live`** dipakai di banyak tempat; label form via `<label>`
   sebagian besar benar.
6. **Passkey + PIN** sebagai dua jalur masuk — sesuai WCAG 2.2 *Accessible Authentication*.
7. **Pemisahan "Frame = hemat kuota / Siaran = WebRTC"** dijelaskan dengan kalimat
   manusia, bukan istilah teknis.
