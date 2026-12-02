# 01 — Audit UI/UX Meal QC · Sekolah

Ukuran: **412×915 CSS px** (DPR 2, mobile, touch), Chrome DevTools MCP.
Backend nyata: `ENV=LOCAL` + PostgreSQL 5433, database khusus audit
`mealqc_sekolah_audit` (28 batch, 4 sekolah, 4 sinyal dari `scripts/seed_demo.py`).
Frontend: `frontend/sekolah` (React 19 + Vite + Tailwind v4), port 5180 (worktree).
Tanggal: 2026-12-02. Semua angka di bawah hasil pengukuran, bukan perkiraan.

Lighthouse mobile: **a11y 98 · best-practices 96 · SEO 82 · agentic-browsing 49**
(43 audit lulus, 7 gagal). Bukti: `bukti/lighthouse/report.html`.

---

## 0. Peta layar yang diaudit

```mermaid
flowchart TD
  B[Beranda] --> T[Terima kiriman]
  B --> H[Hitung sisa]
  B --> F[Foto QC]
  B --> G[Harga bahan]
  B --> R[Riwayat]
  B --> L[Lainnya]

  L --> T
  L --> H
  L --> S[Siswa]
  L --> P[Pantangan]
  L --> D[Detail kiriman]
  L --> A[Alert siswa]
  L --> V[Verifikasi sekolah]
  L --> Q[Pindai QR]
  L --> W[Pesan suara]
  L --> O[Tanya SOP]
  L --> X[Tentang]

  style B fill:#34D399,color:#041411
  style L fill:#FBBF24,color:#1F1300
```

15 layar. 4 tab bawah (Beranda · Foto · Harga · Riwayat) + 1 tab "Lainnya" berisi
**10 tombol tanpa pengelompokan**. Tiga layar (Terima, Hitung, Foto) punya **dua pintu
masuk**: tombol di Beranda **dan** entri di Lainnya.

---

## 1. Struktur chrome: 195 px sebelum konten

Terukur (`getBoundingClientRect`):

| Blok | Tinggi |
|---|---|
| `.statusbar` (jam + EN/ID) | **56 px** |
| `.app-head` (judul + chip sinkron) | **73 px** |
| `.bottomnav` (5 tab) | **65 px** |
| **Total chrome** | **194 px = 21,2 % viewport** |
| `bodyTop` (konten mulai) | **195 px** |

Di 915 px tinggi layar, seperlima habis sebelum satu baris konten muncul. `.statusbar`
56 px hanya untuk jam 15:20 + toggle bahasa — jam tidak dibutuhkan (HP sudah punya).

---

## 2. Temuan kritis (P0)

### P0-1 · Layar putih total: `listSchools` / `getSchool` tidak diimpor

`frontend/sekolah/src/App.tsx:10` mengimpor 16 fungsi dari `./api.js`, tetapi
`listSchools` (`api.js:39`) dan `getSchool` (`api.js:47`) **tidak ada di daftar impor**
padahal dipakai di `App.tsx:317` (`getSchool`) dan `App.tsx:331` (`listSchools`).

Bukti runtime (console):

```
msgid=13 [error] Uncaught (in promise) ReferenceError: listSchools is not defined
msgid=17 [error] Uncaught ReferenceError: getSchool is not defined
msgid=18 [warn] An error occurred in the <App> component.
```

Bukti visual: `bukti/02-beranda-terkunci.png` — **seluruh layar hitam**, tidak ada
header, tidak ada nav, tidak ada konten.

Dampak: dua jalur utama mati total.
1. Mengetik nama sekolah di Beranda → `ReferenceError` → React unmount seluruh `<App>`.
2. Membuka aplikasi dengan sekolah sudah terkunci (localStorage) → `getSchool` di
   `useEffect` → layar putih. **Guru yang membuka link kedua kalinya melihat layar kosong.**

### P0-2 · Chip "✓ Tersinkron" membuka layar kosong

`.app-head button` (`App.tsx:485`) memanggil `setTab("antrean")`. Tab `antrean`
**tidak ada** di `MAIN_TABS` maupun `MORE_TABS` (`App.tsx:467-468`), dan
`useEffect` `App.tsx:473` hanya memindahkan `"sekolah"`/`"antrean"` saat mount —
bukan setelah klik.

Bukti terukur setelah klik: `h1: null`, `textLen: 577` (hanya blok pemilih kiriman),
`activeNav: ["btn on","btn","btn","btn","btn"]` (Beranda tetap menyala).
Screenshot: `bukti/17-chip-sinkron-layar-kosong.png`.

Dampak: satu-satunya jalan ke antrean offline adalah chip ini, dan chip ini mati.
Status "Tersinkron" juga **berbohong**: nilai default-nya teks statis, bukan hasil sync.

### P0-3 · SSE realtime tidak pernah tersambung, retry tanpa akhir

`useBatchEvents(batchId, undefined, …)` (`App.tsx:95`) mengirim `apiKey` `undefined`,
sehingga `useBatchEvents.ts:14` mengirim header `X-Api-Key: ""` → **401 setiap kali**.

Bukti jaringan (satu sesi uji, `reqid` berurutan):
`1233, 1237, 1238, 1239, 1240, 1243, 1246, 1250, 1255, 1260` — semuanya
`POST /v1/sse/tickets [401]`. Jarak antar-percobaan membesar = loop backoff 2→10 dtk
yang tidak pernah berhenti. Console mencatat **135× 401** dalam satu sesi.

Dampak: badge "Sopir sudah tiba" (`App.tsx:622`) dan pembaruan status realtime
**tidak akan pernah muncul**; aplikasi juga membuang kuota data guru terus-menerus.

---

## 3. Temuan tinggi (P1)

### P1-1 · Bahasa campur dalam satu layar

Chrome berbahasa Inggris (`School link`, `Home`, `Delivery`, `Choose a delivery`,
`Receive delivery`, `Count leftovers`, `Not received`, `Data is queued first, safe with
a poor signal.`) sementara isi berbahasa Indonesia (`Sekolah saya`, `Cari nama sekolah`,
`Pilih bahan, lalu nilai harga — tanpa mengetik ID`, `Isi sisa per kuadran…`).

Penyebabnya dua kamus: `src/lang.js` menerjemahkan sebagian teks, `src/i18n.js`
menerjemahkan sisanya lewat MutationObserver; teks yang tidak ada di kedua kamus lolos
apa adanya. Contoh nyata satu layar (Verifikasi):
`Verify a new school | Empat foto wajib ada. Sekolah: SDN 05. | Photo: bangunan | …`

Dampak: guru membaca dua bahasa sekaligus; istilah operasional (`ompreng`, `sisa Q1-Q4`,
`pantangan`) tidak pernah diterjemahkan sehingga versi EN justru lebih sulit dipahami.

### P1-2 · Pesan error teknis mentah tampil ke guru

| Layar | Teks yang tampil | Seharusnya |
|---|---|---|
| Tanya SOP | `Gagal: corpus_unavailable` (`bukti/15b-tanya-sop-jawab.png`) | "Jawaban SOP belum tersedia — hubungi dapur." |
| Detail kiriman | dump JSON mentah 500 karakter (`bukti/10b-detail-json.png`) | tabel field |
| Verifikasi | `Incomplete: bangunan, depan, kantin, operator` | "Foto belum lengkap: bangunan, depan sekolah, kantin, operator MBG" |

`App.tsx:289` menulis `JSON.stringify(result).slice(0, 500)` langsung ke `<p className="mono">`.

### P1-3 · Gelembung chat putih dengan teks putih (tak terbaca)

`App.tsx:855` memakai warna hardcoded `background: "#f1f5f9"` untuk pesan AI, tetapi
`color: "inherit"` — dan `color` warisan body adalah `--fg` (hampir putih).
Hasil: **teks putih di atas putih**, kontras ≈ 1:1. Terlihat di
`bukti/15b-tanya-sop-jawab.png`: dua gelembung putih kosong.

### P1-4 · Pemilih kiriman diulang di hampir setiap layar

Blok `<label className="field"><span>Kiriman</span><select …>` yang sama muncul di
`App.tsx:609` (generik untuk semua tab kecuali 7), `App.tsx:527` (Beranda),
`App.tsx:674` (Foto), `App.tsx:880` (Detail) — **4 salinan kode**, tampil di
Terima, Hitung, Harga, Pindai, Suara, Tanya SOP, Tentang, dan Lainnya.

Isi tiap `<option>`: `SCH-05 · 2026-12-02 · Counted, ready for pickup · #IKIRIM` —
**57 karakter**, terpotong oleh lebar select 378 px (terukur). Tidak ada cara
membedakan dua kiriman di tanggal yang sama selain 6 karakter terakhir ID.

### P1-5 · "Lainnya": 10 tombol identik tanpa hierarki

`bukti/16-lainnya.png`: 10 kartu abu-abu tinggi 74 px, teks sama besar, tanpa ikon,
tanpa keterangan. Tugas harian (Terima, Hitung) bercampur dengan tugas sekali seumur
sekolah (Verifikasi sekolah) dan fitur eksperimental (Tanya SOP, Pesan suara).

---

## 4. Temuan sedang (P2)

| # | Temuan | Bukti |
|---|---|---|
| P2-1 | Target sentuh < 44 px: toggle EN/ID **40×32**, "Daftar wajah" **95×24**, checkbox **13×13**, 4 checkbox Verifikasi < 44 px | `getBoundingClientRect` di layar Siswa & Verifikasi |
| P2-2 | Tidak ada `<main>` landmark → `landmark-one-main` gagal (a11y 98) | Lighthouse |
| P2-3 | Tidak ada `<meta name="description">`; `robots.txt` tidak valid | Lighthouse SEO 82 |
| P2-4 | CLS 0.068 — blok `msg`/`offline` disisipkan di atas konten tanpa ruang | Lighthouse agentic 49 |
| P2-5 | 12 field tanpa `id`/`name` (`A form field element should have an id or name attribute (count: 12)`) | Console issue |
| P2-6 | `select` kiriman tidak berlabel programatis di tab generik (label membungkus, tetapi teks opsi 57 karakter membuat nama aksesibel tak terbaca) | snapshot a11y |
| P2-7 | Jam `.statusbar` 56 px + toggle bahasa 2 tombol = 21 % chrome tanpa nilai tugas | pengukuran §1 |
| P2-8 | Empty state menyamar jadi error: "Tidak ketemu di katalog. Hubungi dapur untuk menambah bahan." muncul saat katalog memang kosong, bukan saat pencarian gagal | `bukti/05-harga.png` |
| P2-9 | Ikon nav memakai emoji (⌂ 📷 💰 🕘 ⋯) — render beda tiap merek HP, tidak punya state aktif | `bukti/01-beranda-terkunci.png` |

---

## 5. Yang sudah baik (jangan dirombak)

| Hal | Bukti |
|---|---|
| State machine kiriman jujur: `Dikirim → Diterima → Dihitung → Dibalikkan`, chip selalu teks + warna | `bukti/07c-hitung-tersimpan.png` |
| Ringkasan sebelum simpan (bottom sheet) untuk sisa Q1–Q4 | `bukti/07b-hitung-review.png` |
| Antrean offline ditulis lebih dulu, lalu dikirim; 409 tidak diantre ulang | `App.tsx:161-167` |
| Pesan hasil selalu menyebut angka (`Received 298 trays. The shortfall of 2 was reported to the owner.`) | uji Terima 298/300 |
| Observasi ≠ kesimpulan ditulis di UI ("bukan vonis selera") | `App.tsx:656` |
| Privasi: kode siswa, bukan nama; izin ortu wajib untuk wajah | `App.tsx:587,603` |
| Palet OKLCH gelap-hijau konsisten; kontras lolos (a11y 98) | `index.css:1-24` |

---

## 6. Rekomendasi berurutan

1. **Perbaiki 3 P0** (impor, chip mati, apiKey SSE) — tanpa ini audit UI tidak berarti.
2. **Satu bahasa per layar**: pilih ID sebagai bahasa utama, EN hanya untuk label
   teknis yang memang diinginkan owner; hapus teks yang lolos dari kamus.
3. **Chrome 194 → ≤ 132 px**: hapus `.statusbar`, gabungkan judul + status jadi satu baris.
4. **Satu pemilih kiriman** (context bar) alih-alih 4 salinan.
5. **Lainnya dikelompokkan** 3 grup berikon + keterangan.
6. **Humanisasi error** + tabel field untuk Detail kiriman.
7. A11y: `<main>`, `meta description`, checkbox ≥ 44 px, `id`/`name` pada 12 field.

Arah desain lengkap: `03-REDESIGN-MODERN.md`.
