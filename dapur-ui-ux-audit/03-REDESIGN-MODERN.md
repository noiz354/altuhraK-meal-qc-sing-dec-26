# 03 — Arah redesign: **Swiss-dense dark ops**

Prinsip: **bukan ganti tema, tapi ganti struktur.** Identitas gelap-hijau (OKLCH mint di
atas kanvas `#051613`) sudah khas dan kontrasnya lolos; yang salah adalah **navigasi,
urutan tugas, dan bahasa**. Redesign mempertahankan token warna, mengganti IA.

Arah visual terpilih (2026-12-02): **Swiss-dense dark ops** — lihat §0A.

## 0. Dasar keputusan desain (dari skill `ui-ux-pro-max`)

Saya jalankan `--design-system "kitchen operations staff mobile app offline task capture"`
dan **menolak hasilnya**: yang keluar Claymorphism + pola *Hero-Centric* + palet terracotta
`#9A3412`. Itu untuk produk konsumen/edukasi, bukan alat operasional dapur yang dipakai
satu tangan sambil berdiri. Sesuai aturan skill itu sendiri ("verify fit for the product
and platform before applying"), hasilnya tidak dipakai.

Yang **dipakai** (terverifikasi, cocok):

| Sumber | Rekomendasi | Keputusan |
|---|---|---|
| `styles.csv` → `data-dense-dashboard` | grid rapat, padding 8–12 px, KPI card, font 12–14 px, dark mode didukung | **Dipakai** untuk layar Monitor/Zona/Lacak |
| `typography.csv` → *Dashboard Data* (mono+sans) | angka di mono, label di sans | **Sudah setara**: Plus Jakarta Sans + JetBrains Mono. Tidak tambah font baru |
| `ux-guidelines.csv` → *Focusable Error Summary* | ringkasan error di atas form, fokus dipindah, tiap item menaut ke field | **Dipakai** untuk form Suhu/Nota/Kamera |
| `ux-guidelines.csv` → *Accessible Authentication* | jangan hanya uji kognitif; sediakan passkey | **Sudah ada** — pertahankan, perbaiki presentasi |
| `ux-guidelines.csv` → *Compact Label Overflow* | chip `nowrap` + label shrinkable, jangan wrap 2 baris | **Dipakai** untuk chip kuartal/status |
| `ux-guidelines.csv` → *Sticky Navigation* | nav tetap tidak boleh menutupi konten; beri padding kompensasi | **Wajib** — sekarang nav 200 px mendorong konten |

Ditolak juga: tambah GSAP/animasi scroll (`--motion 3` → scroll reveal). Aplikasi ini
dipakai 8 detik per tugas; animasi scroll tidak membawa informasi.

## 0A. Arah terpilih: **Swiss-dense dark ops**

Keputusan pemilik, 2026-12-02. Gabungan dua gaya dari `styles.csv` yang keduanya
mendukung dark mode: `minimalism-and-swiss-style` (hierarki via ukuran & ruang) +
`data-dense-dashboard` (kerapatan untuk layar data). Palet tidak berubah.

**Swiss** — hierarki dari tipografi dan ruang, bukan dari kartu bertumpuk:

| Aturan | Nilai |
|---|---|
| Skala tipe | 28 / 20 / 16 / 14 / 13 (h1/h2/body/label/hint). Tanpa 12 px untuk teks informatif |
| Bobot | 600 untuk judul, 500 untuk label, 400 untuk isi. Tidak ada 700+ |
| Grid | 4 px base; kolom 12; gutter 12 px; margin layar 16 px |
| Garis | 1 px `--border` sebagai pemisah, **bukan** kartu di dalam kartu |
| Radius | kartu 16, input 12, chip 999. Tidak ada 20/24 |
| Elevasi | 0 shadow. Status dibedakan warna + ikon + teks, tidak pernah shadow |
| Ikon | lucide 20 px, stroke 1.5, selalu dengan label teks |

**Dense** — informasi per layar naik, tinggi layar turun:

| Aturan | Nilai |
|---|---|
| Padding kartu | 12 px (sekarang 16–28) |
| Jarak antar blok | 12 px (sekarang 16–24) |
| Baris daftar | 44 px (sekarang 64) |
| Angka & ID | `tabular-nums` di mono, rata kanan |
| Target sentuh | tetap **≥ 44 px** — kerapatan tidak boleh mengecilkan tombol |

**Dilarang** (warisan Claymorphism): soft 3D, double shadow, border 3–4 px, font
rounded, warna pastel.

**Efek terukur yang diharapkan**: nav 200 → 64 px, layar Unggah 2.541 → ≤ 1.400 px CSS,
blok per layar Monitor 4 → 2.

---

## 1. Arsitektur informasi baru

11 tujuan → **4 tab + 1 lembar "Lainnya"**. Yang dipakai tiap hari naik, yang
insidental turun.

```mermaid
flowchart LR
  subgraph LAMA["Sekarang: grid 3 kolom, 11 tombol, 200 px"]
    direction TB
    l1[Utama: Unggah · PPE · Receipts]
    l2[Pantau: Camera · Monitor · Klip]
    l3[Info: Suhu · Zona · Tanya SOP · Track · Labs]
  end
  subgraph BARU["Usulan: bottom tab 5 slot, 64 px"]
    direction LR
    t1[1 · Hari ini]
    t2[2 · Unggah]
    t3[3 · Pantau]
    t4[4 · Catat]
    t5[5 · Lainnya]
  end
  l1 --> t2
  l2 --> t3
  l3 --> t5
  l1 -.->|Nota| t4
  l2 -.->|Klip| t4
  l3 -.->|Suhu| t4
  l3 -.->|Zona| t5
  l3 -.->|Tanya SOP| t5
  l3 -.->|Lacak| t5
  l3 -.->|Labs| t5
```

| Slot | Isi | Alasan |
|---|---|---|
| **Hari ini** | kartu tugas: batch aktif, kuartal yang belum difoto, antrean, insiden terbuka | Kru membuka aplikasi untuk tahu "apa yang harus kukerjakan sekarang", bukan untuk melihat menu |
| **Unggah** | alur bukti (foto + estimasi + suara + kirim) | Tugas paling sering, harus 1 tap dari home |
| **Pantau** | Monitor + Kamera digabung | Dua layar yang sama-sama "melihat kamera" |
| **Catat** | Nota + Suhu + Klip (semua "masukkan data lain") | Semua berbentuk form; pola sama |
| **Lainnya** | Zona, Tanya SOP, Lacak, Labs, Kunci layar, bahasa, info | Bukan tugas harian |

Peta tujuan lama → baru: `Unggah→Unggah`, `APD→Hari ini` (checklist pagi),
`Nota→Catat`, `Camera→Pantau`, `Monitor→Pantau`, `Klip→Catat`,
`Suhu→Catat`, `Zona→Lainnya`, `Tanya SOP→Lainnya`, `Track→Lainnya`, `Labs→Lainnya`.

**Laba ruang**: nav 200 px → **64 px** (+ safe-area). Konten dapat 136 px lebih tinggi
di setiap layar = 15% viewport 915 px.

---

## 2. Layar "Hari ini" (baru)

Satu kartu besar + daftar tugas. Tidak ada form di layar ini.

```
┌─────────────────────────────┐
│ Dapur 02 · Selasa 2 Des     │  header 56 px, tanpa footer marketing
│ ● Tersambung · Antrean 0    │
├─────────────────────────────┤
│ ┌─────────────────────────┐ │
│ │ Batch MBG-2026-1202-0042│ │  kartu utama, border kiri status
│ │ SDN 05 · 09.15 disajikan│ │
│ │                         │ │
│ │ Sisa terbesar: Q4 Malam │ │
│ │ [  Foto Q4 sekarang  ]  │ │  ← CTA 56 px, satu-satunya tombol besar
│ └─────────────────────────┘ │
│                             │
│ Tugas hari ini        2/4   │
│ ✓ Q1 Pagi  · foto 06.40     │
│ ✓ Q2 Siang · foto 10.12     │
│ ✓ Q3 Sore  · foto 14.02     │
│ ○ Q4 Malam · belum ada foto │  ← tap = langsung ke Unggah Q4
│                             │
│ Perlu perhatian             │
│ ⚠ Suhu cold-chain belum     │
│   terkirim hari ini         │
│ ⚠ 1 klip gagal diunggah     │
└─────────────────────────────┘
```

Yang hilang dari versi sekarang: chip "Data simulasi" hardcoded, footer 4 baris,
`QuarterStepper` ganda, dua penghitung antrean.

---

## 3. Layar Unggah — dari 8 blok jadi 3

```mermaid
flowchart TD
  S[Layar Unggah] --> Q[Chip kuartal Q1 Q2 Q3 Q4<br/>satu kontrol saja]
  Q --> C[Kartu kamera besar<br/>tap = sheet kamera]
  C -->|sheet| SH[Ambil foto · Pilih file · Batal]
  SH --> R[Kartu hasil: thumbnail +<br/>verdict + Perlu verifikasi]
  R --> E[Estimasi sisa: 3 tombol besar<br/>Sedikit · Sedang · Banyak]
  E --> N[Opsional, collapsed:<br/>catatan · suara · suhu]
  N --> CTA[Sticky bawah: Kirim bukti]
```

Aturan konkret:

1. **Satu kontrol kuartal.** Buang `fieldset.quarters` (radio) atau `QuarterStepper`.
   Pilih chip horizontal `nowrap`, 44 px, dengan status (`done`/`active`/`pending`).
2. **Satu jalur foto.** `CameraCapture` + `<input type=file>` disembunyikan di dalam
   satu tombol "Ambil foto" yang membuka *bottom sheet* (Kamera / Galeri / Batal).
   Hapus tombol `.shot` kedua.
3. **Urutan: bukti dulu, cerita kemudian.** Estimasi manusia boleh setelah foto;
   catatan/suara/suhu masuk `<details>` "Tambah keterangan (opsional)" — jangan
   memakan 900 px sebelum tombol kirim.
4. **CTA sticky** di bawah (`position:sticky; bottom:calc(64px + env(safe-area-inset-bottom))`),
   selalu terlihat; label berubah sesuai keadaan: `Kirim bukti` → `Mengirim…` →
   `Tersimpan · menunggu sinyal` → `Terkirim ✓`.
5. **Verdict = kartu**, bukan paragraf: badge status (`Aman`/`Perlu perhatian`/
   `Perlu foto ulang`), confidence sebagai meter, evidence sebagai chips, dan selalu
   satu baris `Model · versi prompt` di kaki kartu (sudah ada, pertahankan).
6. **Satu penghitung antrean**, di header saja, dari satu sumber (`usePhotoOutbox`),
   dibaca dari Dexie saat mount.

Target terukur: tinggi layar Unggah **≤ 1.400 px CSS** (sekarang 2.541), tombol kirim
terlihat tanpa scroll.

---

## 4. Sistem token — satu sumber

Sekarang ada dua `:root` (`index.css` dan `design-tokens.css`). Gabung: **hanya
`design-tokens.css`** yang mendefinisikan nilai; `index.css` hanya komposisi.

```css
/* design-tokens.css — satu-satunya tempat nilai */
@import "tailwindcss";

@theme {
  /* surface */
  --color-canvas:  oklch(0.16 0.032 172);
  --color-surface: oklch(0.21 0.038 172);
  --color-raised:  oklch(0.27 0.045 172);
  /* status (dipakai lewat bg-status-ok/12, text-status-ok) */
  --color-status-ok:    oklch(0.79 0.155 162);
  --color-status-warn:  oklch(0.83 0.165 84);
  --color-status-alert: oklch(0.71 0.185 22);
  --color-status-info:  oklch(0.81 0.135 205);
  /* radius & ruang: skala 4 */
  --radius-card: 16px;
  --radius-pill: 999px;
  --space-1: 4px; --space-2: 8px; --space-3: 12px;
  --space-4: 16px; --space-6: 24px; --space-8: 32px;
  /* target sentuh */
  --tap-min: 44px;
  --tap-primary: 56px;
}
```

Aturan pemakaian:

| Hal | Nilai | Alasan |
|---|---|---|
| Target sentuh minimum | **44×44** | EN/ID sekarang 40×32, checkbox APD 13×13 |
| Tombol utama | **56 px** tinggi, full width | sekarang 64 px untuk *semua* tombol |
| Tombol sekunder/ikon | 44 px | |
| Jarak antar target | ≥ 8 px | |
| Teks minimum | 14 px (hint 13 px) | `hint` sekarang 12–13 px di latar 21% |
| Radius | kartu 16, chip 999, input 12 | sekarang campur 8/12/20/24 |
| Durasi transisi | 150–250 ms `ease-out`, matikan bila `prefers-reduced-motion` | |
| Angka & ID | `font-variant-numeric: tabular-nums` (kelas `tnum` sudah ada) | |

---

## 5. Bahasa: satu bahasa per layar

Masalah terukur: nav mencampur `Upload/PPE/Receipts/Camera/Monitor/Klip` dengan
`Suhu/Zona/Tanya SOP/Track/Labs`; `<html lang="en">`; satu layar Monitor memuat
`Kitchen monitor` + hint Indonesia + `Monitoring is not enabled yet`.

Aturan:

1. `<html lang="id">` default; `document.documentElement.lang` diubah saat switch bahasa.
2. Semua string UI lewat `i18n.js` — tidak ada literal di JSX (sekarang ±60 literal
   Indonesia dan ±25 Inggris bercampur).
3. Nama navigasi bahasa Indonesia: `Hari ini · Unggah · Pantau · Catat · Lainnya`.
4. Istilah teknis yang tetap asing hanya bila kru memakainya: `batch`, `ompreng`,
   `AKG`, `APD`, `cold-chain`.

---

## 6. Lapisan bahasa error (yang paling terasa modern)

Tambahkan satu modul `src/lib/pesan.ts` yang memetakan kode → kalimat + aksi.
**Tidak ada kode internal yang boleh sampai ke layar.**

```ts
// src/lib/pesan.ts — kode internal → kalimat dapur
export const pesan: Record<string, { teks: string; aksi?: string }> = {
  invalid_api_key:    { teks: "Tanya SOP belum aktif di perangkat ini.", aksi: "Hubungi admin dapur" },
  invalid_signature:  { teks: "Suhu hanya bisa dikirim dari sensor, bukan dari HP.", aksi: "Lihat panduan" },
  kind_tidak_dikenal: { teks: "Daftar sekolah belum tersedia.", aksi: "Coba lagi nanti" },
  camera_not_found:   { teks: "Kamera ini belum terdaftar.", aksi: "Tambah kamera dulu" },
  vision_gagal:       { teks: "Penilaian foto belum tersedia — layanan AI belum aktif.", aksi: "Kirim tanpa penilaian" },
  db_unavailable:     { teks: "Data sementara tidak bisa disimpan.", aksi: "Coba lagi" },
  file_too_large:     { teks: "Foto terlalu besar (maks 8 MB).", aksi: "Foto ulang" },
  quarter_invalid:    { teks: "Kuartal tidak dikenal.", aksi: "Pilih Q1–Q4" },
};
```

Dan tiga keadaan jaringan harus **berbeda kata** (sekarang semuanya "Tidak tersambung"):

```mermaid
stateDiagram-v2
  [*] --> Tersambung
  Tersambung --> Offline: navigator.onLine = false
  Tersambung --> ServerBermasalah: probe /v1/health gagal 3x tapi onLine
  Tersambung --> BelumDikonfigurasi: respons 502/503 dengan detail konfigurasi
  Offline --> Tersambung: event online
  ServerBermasalah --> Tersambung: probe pulih
  BelumDikonfigurasi --> Tersambung: admin selesai set
  note right of Offline
    "Tidak ada sinyal. 3 bukti menunggu —
    akan terkirim sendiri."
  end note
  note right of ServerBermasalah
    "Server dapur tidak menjawab.
    Bukti aman di HP."
  end note
  note right of BelumDikonfigurasi
    "Penilaian AI belum aktif.
    Bukti tetap tersimpan."
  end note
```

Bonus teknis: `useConnectivity` dipanggil sekali di `App` lalu di-*context*, bukan dua
kali (sekarang 2 probe × 2 dtk = ±60 req/menit). Interval 2 dtk → 15 dtk saat online,
2 dtk hanya saat offline.

---

## 7. Humanisasi data mentah

| Sekarang | Menjadi |
|---|---|
| `{"batch_id":null,"zones":{"terima":{"tone":"none"…` | 6 kartu zona (Terima · Simpan · Prep · Masak · Plating · Kirim) dengan badge `Belum ada data` + waktu terakhir |
| `{"items":[{"jk":"semua","usia_min":1,"zat":{"energi":1350…` | Tabel AKG: kolom `Kelompok usia` × baris `Energi/Protein/Lemak/KH` dengan `tnum`, scroll horizontal, header sticky |
| `cctv · 9 KB · 14.22` ×10 | Daftar frame: thumbnail 64×64, nama kamera, waktu relatif (`2 mnt lalu`), ukuran di kaki kartu |
| `Klip terkirim: ` | Kartu klip: thumbnail + durasi + status (`Menunggu analisis`/`Gagal — coba lagi`) |
| `Tutup.dispose()` | `Tutup tampilan 3D` |

Aturan: **JSON tidak pernah dirender.** Kalau belum ada desainnya, tampilkan
`EmptyState` dengan sebab + aksi.

---

## 8. Aksesibilitas — 8 perbaikan wajib

| # | Perbaikan | Bukti sekarang |
|---|---|---|
| 1 | Bungkus konten dengan `<main>` | Lighthouse `landmark-one-main` gagal, 11 layar `main = 0` |
| 2 | `<html lang="id">` + update saat switch | Lighthouse menandai `lang="en"` |
| 3 | EN/ID 40×32 → 44×44 | terukur |
| 4 | Checkbox APD 13×13 → 44×44 (seluruh baris jadi label) | terukur |
| 5 | Semua `<input>` diberi `id`+`name`; PIN dalam `<form>` + `autocomplete="current-password"` | log Chrome: 11 field tanpa id/name, password di luar form |
| 6 | Error summary di atas form (fokus dipindah) untuk Suhu/Nota/Kamera | panduan `ux` *Focusable Error Summary* |
| 7 | Nav sticky: `padding-bottom` konten = tinggi nav + safe-area | panduan `ux` *Sticky Navigation* |
| 8 | Hapus `position:fixed` pill yang menutupi konten → pindah ke header | `OfflinePill` menimpa teks di `bukti/01-unggah.png` |

---

## 9. Inventaris komponen (pakai ulang yang ada)

Sudah ada di repo dan **jangan ditulis ulang**: `CameraCapture`, `QuarterStepper`,
`HumanEstimateInput`, `PhotoReviewGrid`, `VerdictCard`, `OfflinePill`, `LivePreviewDapur`,
`BatchTimeline`, `AiTriageCard`, `EmptyState/ErrorState/SuccessState`,
`ConnectivityBanner`, `shadcn` (dipakai di app lain).

Yang perlu ditambah (kecil, satu fungsi masing-masing):

| Komponen | Fungsi | Kenapa perlu |
|---|---|---|
| `TaskCard` | kartu batch + CTA | layar "Hari ini" |
| `StatusPill` | 3 keadaan jaringan + antrean | menggantikan `OfflinePill` fixed |
| `BottomTabs` | 5 slot | menggantikan grid 11 tombol |
| `Sheet` | bottom sheet (kamera, lainnya) | sudah ada `.sheet` di CSS, jadikan komponen |
| `DataCard` | label + nilai + status | humanisasi zona/AKG/frame |
| `pesan.ts` | kamus error | P0-3 |

---

## 10. Roadmap

```mermaid
flowchart LR
  P1["Fase 1 · Perbaiki yang mati<br/>7 bug backend/kontrak<br/>(04-BUG-REPRODUKSI.md)"] --> P2
  P2["Fase 2 · Struktur<br/>BottomTabs + layar Hari ini<br/>nav 200→64 px"] --> P3
  P3["Fase 3 · Unggah 3 blok<br/>satu kuartal, satu kamera,<br/>CTA sticky"] --> P4
  P4["Fase 4 · Bahasa<br/>pesan.ts + i18n satu bahasa<br/>+ a11y 8 poin"] --> P5
  P5["Fase 5 · Humanisasi data<br/>zona/AKG/frame/klip jadi kartu"]
```

Urutan ini sengaja: **memperbaiki tombol yang mati dulu**, karena redesign layar yang
tombolnya 500/401 hanya memindahkan masalah. Fase 1 tidak menyentuh tampilan sama sekali.

Kriteria lulus per fase (harus bisa diulang):

| Fase | Kriteria lulus |
|---|---|
| 1 | `POST /v1/qc/videos` → 201; `POST /v1/copilot/ask` dengan key → 200; `GET /v1/locations/school` → 200; tidak ada string `invalid_`/`kind_tidak_` di layar mana pun |
| 2 | nav ≤ 64 px; 5 slot; tinggi layar Unggah ≤ 1.400 px; `?tab=` dihormati setelah PIN |
| 3 | Tombol "Kirim bukti" terlihat tanpa scroll di 412×915 |
| 4 | Lighthouse a11y ≥ 98 dengan `landmark-one-main` **lulus**; 0 field tanpa id; 0 target < 44 px |
| 5 | `grep -c '{"' dist/assets/*.js` di layar = 0 render JSON; setiap tab punya kartu/empty state |

---

## 11. Yang sengaja **tidak** diusulkan

- **Ganti palet terang.** Kontras sudah lolos dan dapur sering bekerja di ruang terang
  berpendingin — tapi ganti palet = kerja ulang 11 layar tanpa manfaat terukur.
  Kalau perlu tema terang, cukup tambahkan varian `@media (prefers-color-scheme: light)`
  di token, bukan redesign.
- **Tambah library animasi (GSAP/Framer).** Tidak ada informasi yang dibawa animasi
  scroll di aplikasi 8 detik per tugas.
- **Pindah framework.** Vite + React 19 + Tailwind v4 sudah memenuhi kebutuhan.
- **Dark mode toggle manual.** Kru tidak perlu memilih; ikuti sistem.
