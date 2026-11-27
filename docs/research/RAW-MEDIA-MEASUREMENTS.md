# Pengukuran Warna & Tipografi + Tonton Penuh 37 Video

Melengkapi `RAW-VIDEO-ANALYSIS.md` (yang memakai 4 frame/video). Pola A1–A5 diterapkan sebagai prototipe di `docs/inspiration/`. Di sini semua frame diukur,
bukan sampel: **1.354 frame @2 fps** untuk 37 video (679,4 dtk), plus **10 lembar 1 fps** untuk
27 video tanpa narasi (717 frame @2 fps ≈ 360 frame @1 fps).

## 1. Metode

| Lapisan | Cara | Cakupan |
|---|---|---|
| State | dHash 8×8 + selisih grayscale; batas state bila hamming > 10 | 1.354/1.354 frame → **832 batas state** |
| Warna | median-cut 6 warna/frame, bucket 12, rata-rata RGB per bucket | 1.354 frame |
| Aksen | piksel saturasi > 0,45 dan value > 70, bucket 32, rata-rata RGB | 1.354 frame; hanya 22 video ber-UI penuh |
| Tipografi | box kata (cap/ascender), OCR 1.486 baris, segmentasi alpha glyph | 1.354 frame; 66 frame OCR |
| Validasi visual | overlay box + lembar 1 fps | 2 crop tipografi, 10 halaman state |

Angka px di bawah adalah **px capture** (video 392–500 px lebar), bukan pt perangkat. Rasio dan
persentase lebar layar yang dipakai untuk perbandingan, bukan angka absolut.

## 2. Warna terukur (hex)

**Palet dominan per klaster** (rata-rata berbobot frame, bucket 12 → galat ≤ ±6):

| Klaster | 3 warna dominan | Catatan |
|---|---|---|
| Galeri komponen (8 video) | `#ECEBE7` 21,4% · `#F2EEE3` 14,1% · `#E6E2D7` 13,4% | cream hangat; varian gelap `#13111D` 6,9% / `#12111D` 5,8% |
| Dashboard (8 video) | `#020202` 11,4% · `#000000` 9,2% · `#FFFFFF` 8,2% | hitam murni, bukan slate; dashboard terang memakai putih penuh |
| E-commerce (6 video) | `#E4E4E4` 36,7% (payment) · `#0D1013` 72,7% (menu) · `#E7E1DD` 20,7% (search) | latar terang netral + satu aksen kuat |

**Aksen terukur** (rata-rata piksel jenuh; bucket 32, galat seleksi ±16):

| Video | Klaster | Aksen 1 | Aksen 2 | Aksen 3 |
|---|---|---|---|---|
| 8.36.05 | galeri | `#B61324` 31,4% (merah notif) | `#8A0F1B` 8,0% | `#B7121E` 5,3% |
| 8.36.06 (1) | galeri | `#F04F90` 11,1% | `#EA3177` 6,7% | `#2858EE` 5,6% |
| 8.36.06 (2) | galeri | `#292B54` 17,9% | `#2A5354` 10,4% | `#475087` 9,3% |
| 8.36.06 | galeri | `#6A6DF7` 12,6% | `#4DAFF8` 10,7% | `#37356D` 7,8% |
| 8.36.11 | galeri | `#4BAEF8` 6,2% | `#6D6FF2` 3,7% | `#AE5AD4` 3,6% |
| 8.36.12 (1) | galeri | `#D84A3B` 17,7% | `#D55246` 17,3% | `#253357` 20,9% |
| 8.35.13 | dash | `#2F5429` 16,2% | `#2D6E34` 12,8% | `#4E9265` 9,1% (hijau karbon) |
| 8.35.38 | dash | `#6E322F` 19,0% | `#8F5349` 13,3% | `#532E2A` 12,9% (merah bata) |
| 8.35.39 | dash | `#B39050` 14,7% | `#EF9271` 10,0% | `#CE370A` 5,7% |
| 8.36.32 (2) | dash | `#D22551` 14,8% | `#D71E4E` 13,6% | `#274D3A` 10,9% (merah alert + hijau) |
| 8.37.21 | dash | `#E75535` 16,2% | `#712815` 14,2% | `#542C29` 7,3% |
| 8.36.13 | dash | `#4F3328` 19,3% | `#E6896E` 4,1% | `#734E34` 4,8% |
| 8.34.34 (1) | ecom | `#0E83F8` 34,7% (tombol bayar) | `#2FB056` 4,9% (sukses) | — |
| 8.34.34 | ecom | `#F26E08` 11,5% | `#140C53` 12,9% | `#36098C` 5,2% |
| 8.34.35 | ecom | `#F16D91` 29,8% (foto sepatu) | `#6C4A39` 26,5% | — |
| 8.36.12 (2) | galeri | — | — | monokrom: 0 aksen jenuh |

Perbandingan token kita (`DESIGN-SYSTEM-KITCHEN-QC.md`): bg `#F8FAFC`, primary `#1E293B`,
accent `#2563EB`, success `#15803D`. Referensi memakai hitam murni/cream, bukan slate. **Tidak
perlu ganti token** — hitam murni `#020202` dan cream `#ECEBE7` tidak lolos kebutuhan kontras
dapur terang dan tidak konsisten dengan 69 test/UI yang ada; aksen referensi (`#0E83F8`,
`#D22551`) hanya bahan pertimbangan, bukan nilai baru.

## 3. Tipografi terukur

Tinggi kotak kata (cap/ascender) per klaster, px capture:

| Klaster | p50 | p90 | Rentang p50 antar video | Rasio p90/p50 |
|---|---|---|---|---|
| Galeri komponen | **12 px** | **24,5 px** | 8–14 | 2,0× |
| Dashboard | **9 px** | **19,1 px** | 8–11 | 2,1× |
| E-commerce | **10 px** | **23 px** | 8–13 | 2,3× |

Contoh terverifikasi lewat overlay (`sheets/typography-check-*.png`):
- `8.36.06 PM (2)` Text Field, capture 470 px: label **"Email" 13 px**, body **9 px**, judul
  "Text Field" **43 px** → hierarki **4,8 : 1,4 : 1**.
- `8.36.12 PM (2)` Button, capture 456 px: label/isi **8 px**, heading **17 px** → **2,1 : 1**.

Normalisasi ke lebar layar (body px ÷ lebar capture):
- referensi: 8/456 = **1,75%**, 9/470 = **1,9%**, 13/470 = **2,8%**;
- token kita: body 14 px pada 390 pt = **3,6%**.
→ Skala referensi **~1,3–2× lebih padat** dari token kita. Jangan tiru angka absolutnya; yang
layak ditiru adalah **ketajaman hierarki** (judul 3–5× body). Token kita H1 24 : body 14 = 1,7×,
lebih datar daripada referensi dan daripada PDF v1.1 (angka besar 28/800, judul 18/700).
**Rekomendasi:** KPI owner 28–32/800, judul layar 18–22/700, body tetap 14–16/400, label 12–13/600.
Font-size ≈ tinggi kotak × 1,25–1,4 (kotak = cap/ascender).

### 3.1 OCR: teks dan ukuran font (setara pt)

RapidOCR (PP-OCR ONNX) dijalankan pada 22 video ber-UI, 1 fps, confidence ≥ 0,5:
**5.580 baris teks, 2.232 teks unik**. Konversi: font px = tinggi kotak ÷ 0,95; pt setara = px ×
lebar logis ÷ lebar capture. Dua asumsi lebar dipakai agar tidak bergantung satu angka:
mobile **360–430 pt**, browser desktop **1280–1512 pt**.

| Klaster | Video | Baris OCR | h50 | font px | setara pt |
|---|---|---|---|---|---|
| Galeri | 8 | 2.225 | 12,5 | 13,2 | **11,5–13,7** |
| Dashboard mobile | 6 | 1.549 | 13 | 13,7 | **10,8–12,9** |
| Dashboard desktop | 2 | 795 | 13–15 | 13,7–15,8 | **20,7–30,9** |
| E-commerce | 6 | 1.011 | 13 | 13,7 | **11,2–13,3** |

Contoh baris terukur: "Text" (judul) 52 px → **45,4 pt**; "Email" 16 px → **14,0 pt**;
"Email verified" 11 px → **9,6 pt**; "Button" 43 px → **38,7 pt**; "Continue" 19 px → **17,1 pt**;
"$1,250" 32 px → **35,7 pt**; "Maya Chen" 11 px → **12,3 pt**; "$248,610" 14 px → 13,3 pt;
"1,516" 10 px → 9,5 pt.

Teks yang benar-benar terbaca (bukti OCR): varian komponen "Push Aside / Rubber Border / Key Pop /
Spark Keys / Flip Verify / Screen Sweep"; drawer "Home · Explore · Settings · Saved"; tab bar
"Sliding Pill / Liquid Bulge / Floating Notch / Icon Fill / Expanding Label"; tombol "Continue /
Get started / Press Down / Ripple / Jelly Bounce / Load & Success"; pembayaran "Maya Chen ·
$1,250.00 · Money sent"; dashboard "1,516 · $248,610 · 278h · Tasks shipped". OCR juga salah baca
(mis. `leo@mail.iol`) — dipakai apa adanya, tidak dikoreksi.

**Implikasi:** body referensi **11,8–12,4 pt setara**, kira-kira sebesar label kita (12 pt), bukan
body kita (14 pt). Judul showcase 39–45 pt memang untuk portofolio web, bukan aplikasi lapangan.
Angka besar PDF v1.1 (28/800) sejalan dengan "$1,250" 35,7 pt dan "Money sent" 19 pt.

### 3.2 Kontras WCAG aksen

Dihitung dengan rumus relative luminance WCAG 2.1 untuk 40 aksen terukur, terhadap latar klasternya
(galeri `#ECEBE7`, dashboard `#020202`, e-commerce `#E4E4E4`), terhadap putih, dan teks putih di
atas aksen (galat ±16 pada bucket warna → rasio ±0,1). Ini level palet/UI; pengukuran per-elemen
dari piksel ada di §3.3.

| Aksen | Klaster | vs latar | Putih di atasnya | Putusan |
|---|---|---|---|---|
| `#B61324` | galeri | 5,66 | 6,76 | lolos AA teks normal |
| `#D22551` | dash | 4,07 | 5,09 | sebagai teks: hanya besar/UI ≥3 |
| `#E75535` | dash | 5,68 | 3,65 | lolos teks; fill hanya untuk teks besar |
| `#6A6DF7` | galeri | 3,42 | 4,08 | UI/teks besar; bukan teks 14 px |
| `#0E83F8` | ecom | 2,94 | 3,74 | gagal UI 3:1 (tipis); fill teks besar |
| `#4DAFF8` | galeri | 2,00 | 2,39 | dekoratif saja |
| `#F16D91` | ecom | 2,25 | 2,86 | dekoratif (warna foto) |
| `#2F5429` | dash | 2,39 | 8,67 | teks di hitam gagal; fill lolos |

- **20 dari 40 aksen gagal 4,5:1** terhadap latar klasternya; **12 gagal bahkan 3:1**.
- Aman sebagai **fill/ikon dengan teks putih** hanya bila kontras putih ≥ 4,5: `#B61324` 6,76,
  `#D22551` 5,09, `#2F5429` 8,67. `#0E83F8` 3,74 → hanya teks besar.
- Token kita lolos AA teks normal di putih: accent `#2563EB` 5,17 · success `#15803D` 5,02 ·
  warning `#B45309` 5,02 · destructive `#DC2626` 4,83; fg `#0F172A` 17,06; body `#475569` 7,24.
- **Aturan adopsi:** aksen hanya untuk fill/ikon/garis, bukan teks kecil; status tetap
  "warna + teks/ikon" seperti di PDF. Tidak ada perubahan token.

### 3.3 Kontras per elemen (piksel, bukan bucket)

Diukur langsung pada 22 video UI, 1 fps: setiap area jenuh (sat > 0,4, value > 70) ≥ 40 px diambil
sebagai komponen terhubung; warna elemen = median piksel di dalam; latar = median cincin 18 px di
sekitarnya yang netral; kontras WCAG dihitung dari piksel itu, bukan dari hex bucket.

**2.922 elemen**: **1.711 (58,6%) ≥ 3:1**, **1.135 (38,8%) ≥ 4,5:1**; median per video 1,64–10,27.

| Elemen (video) | Warna | Latar | vs latar | Putih di atas | Putusan |
|---|---|---|---|---|---|
| Badge notif (8.36.05) | `#B11424` | `#C1C0BE` | 3,86 | 7,01 | teks besar/UI; fill aman |
| Tombol bayar (8.34.34 (1)) | `#0E82F8` | `#E7EFFB` | 3,26 | 3,77 | teks besar/UI; 35/35 elemen < 4,5 |
| Alert (8.36.32 (2)) | `#D6204E` | `#1E1D23` | 3,33 | 5,03 | fill + teks putih lolos |
| Chip hijau di peta (8.35.13) | `#417E41` | `#7A7D6D` | 1,16 | 4,90 | menyatu dengan peta — jangan ditiru |
| Chip hijau di kartu (8.35.13) | `#41612B` | `#EDFAD0` | 6,46 | 7,07 | lolos teks normal |
| Drawer aktif (8.36.11) | `#405997` | `#D0D5E2` | 4,62 | 6,79 | lolos teks normal |
| Tab bar (8.36.12 (1)) | `#DB4F43` | `#F0E9E0` | 3,35 | 4,03 | hanya teks besar/ikon |

Hitungan ini mencakup warna foto/ilustrasi (mis. 8.34.34 punya 420 area jenuh dari pakaian), jadi
"pass" bukan skor desain UI. Untuk video monokrom (`8.36.12 (2)`, `8.36.12`) hasilnya 0 elemen,
konsisten dengan temuan sebelumnya.

**Sensus elemen (setiap area diberi label).** Seluruh 2.922 area jenuh ≥ 40 px diklasifikasi dengan
fitur bentuk (fill, std warna, jumlah warna, area):

| Kelas | Jumlah | Porsi | Isi |
|---|---|---|---|
| Foto/tekstur | 1.412 | 48,3% | makanan, pakaian, wajah, peta |
| Gradien | 611 | 20,9% | tombol/gradien; termasuk strip yang menyerupai benda |
| Kecil | 544 | 18,6% | < 60 px atau lebar < 8 px |
| Lain | 142 | 4,9% | tidak memenuhi aturan |
| Bentuk bebas | 112 | 3,8% | potongan produk/ikon tidak beraturan |
| Datar | 101 | 3,5% | fill seragam, UI sejati |

**UI = datar + gradien (712 elemen).** Datar: **84/101 ≥ 3:1**, **78/101 ≥ 4,5:1**. Gradien: pada
stop terburuk **357/611 ≥ 3:1**, **288/611 ≥ 4,5:1**; pada stop terbaik **493/611** dan **365/611**.
Contoh: `#1A0254` pada `#F2DEDB` 13,79; `#264C7C` pada `#DEDCE6` 6,43; `#4A362A` pada hitam 1,85.

Jadi angka 38,8% di atas memang didominasi foto; elemen **datar** 77% lolos 4,5:1, sedangkan gradien
bergantung stop. Klasifikasi ini heuristik: 14 sampel diperiksa visual
(`sheets/element-classes-check.png`) — foto makanan/pakaian terlabel benar, beberapa strip gelap
masuk "gradien".

### 3.4 OCR video non-UI (15 video, 5.289 baris)

Total OCR seluruh korpus: **10.869 baris** (5.580 UI + 5.289 non-UI). Yang terbaca di video non-UI
bukan teks antarmuka:

| Video | Teks kunci | Sifat |
|---|---|---|
| 8.35.05 | "60% · 30% · 10%", "@filipnphilip", "[Made-up examples]" | caption teori warna |
| 8.36.31 | "LOVE COOKIES", "COOKIE ANATOMY", "$6.00", "SITEKEEP.STUDIO" | studi kasus bakery |
| 8.36.49 | "sillstudio.com", "What did you vibe code today?", "Comment WALNUT" | walkthrough seksi web |
| 8.35.42 | "veronicag.design", "Comment 'foodie' below" | walkthrough ilustrasi |
| 8.37.00 | "React Bits", "KokonutUI", "Apache ECharts", "reactbits.dev" | katalog library |
| 8.37.19 | "$0.41 · $0.60 · $9,550 · 3 of 4" | landing pricing agen AI |
| 8.37.18 | "TODOS OS PROJETOS ADICIONAIS", "PARQUE TECNOLOGICO" | portofolio arsitektur (Portugis) |
| 8.34.39 | "Afterglow · Nova Park · 7 songs" | widget musik iOS |
| 8.37.11 | "20 RANDOM POSES", "STOP" | tips image generation |
| 8.32.59, 8.36.32 | lirik berulang | musik |

Koreksi dari OCR: "Coconut UI" → **KokonutUI**; `8.37.18` adalah **portofolio arsitektur**
(label Portugis), bukan grid video umum. Teks lirik/overlay creator tidak dipakai untuk desain.

### 3.5 Kontras teks per glyph (segmentasi piksel)

Kotak OCR tidak lagi diukur sebagai satu warna. Untuk 1.485 baris (1 kotak terlewat), piksel
diproyeksikan ke sumbu warna teks↔latar (PCA), lalu tiap piksel diberi **alpha 0–1**:
`alpha ≥ 0,8` = glyph core, `alpha ≤ 0,2` = latar core; kontras WCAG dihitung dari median dua core
itu. Hasil mask diperiksa visual (`sheets/glyph-segmentation-check.png`, hijau = glyph, biru = bg).

| Klaster | Baris | Median | ≥ 3:1 | ≥ 4,5:1 |
|---|---|---|---|---|
| Galeri | 701 | **7,73** | 528 (75,3%) | 441 (62,9%) |
| Dashboard | 575 | **4,47** | 383 (66,6%) | 284 (49,4%) |
| E-commerce | 209 | **6,39** | 143 (68,4%) | 127 (60,8%) |
| **Total** | **1.485** | — | **1.054 (71,0%)** | **852 (57,4%)** |

Contoh core: "Text" (8.36.06 (2)) **17,2:1** (`#F4F3F9` ↔ `#110E1F`); "$1,250.00" **19,0:1**;
"1,516" **14,4:1**; "Notifications" **10,5:1**; "385" **7,5:1**; "Button" (8.36.12 (2)) **1,8:1**
(`#C6BEB4` di `#FFFCF7`); "Color:Black" **1,4:1** (`#191718` di `#333132`).

431 baris (29,0%) gagal 3:1 — lebih tinggi dari versi ekstrem-PCA (16,3%) karena core sengaja
konservatif (bukan piksel paling ekstrem). 9 baris (0,6%) ditandai latar sibuk (`bg_std` > 25,
teks di atas foto) dan 4 baris lemah pemisahan; kalau 9 itu dibuang, median tidak berubah jauh.
Kesimpulan tetap: teks UI mayoritas terbaca; yang gagal adalah label dekoratif dan warna aksen
sebagai teks.

Batasan: segmentasi bergantung pada sumbu PCA (teks dua warna); teks bergradien atau di atas foto
bisa terbagi salah, walau hanya 9 baris terdeteksi sibuk. Kotak masih berasal dari OCR, bukan
detektor teks independen.

## 4. State yang terlewat oleh 4 frame/video

Terlihat di lembar 1 fps (bukan di sampel lama):

| Video | State baru (waktu) | Nilai |
|---|---|---|
| 8.32.44 | hidangan berganti tiap detik + kartu "chef's special"; panel pesanan bawah | katalog menu beranimasi, bukan statis |
| 8.34.34 | bottom sheet "add to bag" (8 dtk), pilih warna/ukuran | pola A1 |
| 8.34.34 (1) | rincian biaya `$1.260,46` sebelum sukses, layar sukses hijau, "back to home" | konfirmasi 2 langkah |
| 8.34.35 | keyboard → hasil → detail sepatu (state pencarian penuh) | alur search |
| 8.35.13 | "Forest Mix" komposisi 48/32/20, "Restoration Overview" gauge, "Carbon Credits" bar, recent messages | 4 layar berbeda dalam 18 dtk |
| 8.35.38 | daftar/scroll state dengan badge 2.184 dan baris tabel | bukan satu dashboard statis |
| 8.36.05 | panel light ↔ dim (state nonaktif) | state disabled/overlay |
| 8.36.06 (1) | slider mengubah radius/border/shadow pada kartu yang sama | parameter visual, bukan layar |
| 8.36.11 | drawer dengan 3 varian warna (pink/teal/purple) | varian tema |
| 8.36.12 | tabel padat muncul di 8 dtk | bukti anti-pattern tabel di HP |
| 8.36.13 | varian tabel/list di 8 dtk | ringkasan → detail |
| 8.36.14 | toast "Added to bag" + "You may also like" | umpan balik aksi |
| 8.36.31 (1) | kartu teknik: transition as scroll, live 3D hero, spatial browsing, touchable surface | kosakata motion |
| 8.36.32 (1) | blok kode di bawah kartu | bukan pola produk |
| 8.36.32 (2) | daftar alert 3 baris + CTA merah "Upgrade" | A3 paling eksplisit |
| 8.35.39 (1) | kartu pembayaran `$248,00` + Apple Pay | layar bayar 1 langkah |
| 8.35.39 | kartu dashboard berisi video + tombol play | bukti/produk di dalam kartu |
| 8.35.42 | label seksi (font, color, animation, usability) + ilustrasi hand-drawn | walkthrough web, bukan iklan |
| 8.37.18 | lightbox: klik tile → satu video fokus → kembali | state grid → detail |
| 8.37.21 | cookie consent + toast "went offline" | state consent & toast |

Koreksi klasifikasi: **8.35.32 bukan UI** — itu reveal album/musik dengan bubble produk.
**8.32.44** adalah menu restoran (relevan untuk layar menu, bukan app lapangan).
**8.36.12 (2)** monokrom total (0 aksen). **8.35.42** bukan iklan brand, melainkan tutorial
desain web 50 dtk (hand-drawn, tipografi besar) — pindah dari "tidak relevan" ke landing.

## 5. Kesimpulan yang berubah

- A2 (state komponen) naik prioritas: bukti 6 varian text field, 5 notifikasi, 4 drawer, 6 tombol,
  plus state dim/disabled dan toast. Ini yang paling menutup celah repo.
- A1 tetap: sheet + tombol besar + layar sukses, sekarang dengan bukti rincian biaya dan toast.
- A3 dapat contoh terbaik: alert-first dashboard (8.36.32 (2)) dan ringkasan KPI (8.35.39).
- Tipografi: tambah satu aturan konkret — KPI 28–32/800 (bukan 24), judul 18–22/700.
- OCR menegaskan skala: body referensi **11,5–13,7 pt setara** (≈ label kita 12 pt). Kontras:
  elemen **datar 78/101** dan **gradien 365/611** (stop terbaik) ≥ 4,5:1; 1.412 area foto tetap
  dekoratif. Teks aktual **852/1.485 (57,4%)** ≥ 4,5:1 dengan core konservatif. Token kita tetap.
- Warna: tidak ada perubahan token; palet referensi terlalu kontras keras untuk dapur.

```mermaid
flowchart LR
  F["1.354 frame @2fps<br/>37 video"] --> S["832 batas state"]
  F --> P["palet 6 warna/frame"]
  F --> T["box kata per frame"]
  S --> L["10 lembar 1fps<br/>27 video tanpa narasi"]
  P --> H["hex per video + aksen<br/>22 video ber-UI"]
  T --> Y["p50/p90 + rasio hierarki"]
  T --> O["OCR 10.869 baris<br/>UI + non-UI<br/>font setara pt"]
  T --> G["teks per glyph (alpha)<br/>852/1.485 ≥4,5:1"]
  H --> W["Sensus 2.922 area<br/>712 UI, 366 ≥4,5"]
  L --> M["20 state baru + 4 koreksi"]
  H --> D["token: tidak berubah"]
  O --> D2
  W --> D
  G --> D
  Y --> D2
  M --> A["A1–A5 tetap, A2 prioritas"]
```

## 6. Artefak & reproduksi

```
docs/archive/raw/extracted/
  video-metrics.json        p50/p90, peaks, palet 6 warna, durasi, frame
  video-accents.json        aksen rata-rata per video UI
  contrast-report.json      40 aksen: vs latar, vs putih, putih di atasnya
  contrast-elements.json    2.922 area jenuh: warna, latar cincin, kontras piksel
  element-census.json       sensus 2.922 area per kelas + kontras UI
  text-glyph-contrast.json  1.485 baris: alpha glyph core vs bg core
  text-contrast.json        1.486 baris: versi ekstrem-PCA (pembanding)
  ocr-boxes.json            1.486 baris + koordinat kotak
  ocr-results.json          5.580 baris OCR: teks, confidence, tinggi kotak
  ocr-nonui-results.json    OCR 15 video non-UI (lirik/overlay/tutorial)
  ocr-metrics.json          font px + rentang pt per video
  analyze_frames.py         state, palet, box kata (numpy, Pillow, scipy)
  ocr_ui.py / ocr_nonui.py / ocr_metrics.py  OCR UI + non-UI (rapidocr-onnxruntime)
  contrast_elements.py      kontras per elemen dari piksel
  text_contrast.py           kontras ekstrem-PCA (pembanding)
  text_glyph.py              segmentasi glyph per piksel (alpha)
  element_census.py          klasifikasi 2.922 area (foto/gradien/datar/...)
  visual_checks.py           lembar cek glyph & kelas elemen
  sheets/states-1fps/       10 halaman, 27 video tanpa narasi
  sheets/typography-check-*.png  overlay validasi box kata
```

Jalankan ulang: `python3 docs/archive/raw/extracted/analyze_frames.py` (frame sumber di
`/tmp/opencode/rawframes`, dibuat ulang dengan `ffmpeg -vf fps=2`). OCR butuh venv terpisah
(`uv pip install rapidocr-onnxruntime`) — bukan dependency proyek.

## 7. Batasan

- 2 fps melewatkan state < 0,5 dtk; animasi transisi tidak dihitung sebagai state.
- px adalah px capture; konversi ke pt memakai rentang lebar perangkat (mobile 360–430, desktop 1280–1512).
- Palet video ber-creator di frame ikut mengukur kulit/latar ruangan (mis. 8.36.15, 8.37.00).
- Box kata bisa menangkap ikon/teks watermark; filter aspect ratio mengurangi, tidak menghilangkan.
- OCR gagal pada teks < 8 px (mis. tabel `8.36.12`) dan salah pada email/acronym (`leo@mail.iol`);
  angka dipakai apa adanya. pt setara memakai rentang lebar (mobile 360–430 pt, desktop
  1280–1512 pt), bukan pengukuran perangkat; galat ±15%.
- Kontras palet (§3.2) dari hex bucket (±16); per-elemen (§3.3) dari piksel, tetapi kelas "foto"
  tetap tidak bisa dinilai sebagai UI. Klasifikasi kelas heuristik (std/fill/jumlah warna); 14
  sampel diverifikasi visual, bukan seluruh 2.922.
- Kontras teks (§3.5) memakai alpha dari sumbu PCA; teks bergradien atau di atas foto bisa terbagi
  salah (9 baris terdeteksi latar sibuk), dan kotak berasal dari OCR, bukan detektor teks.
