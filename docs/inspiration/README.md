# Meal QC — Prototype Keputusan Owner

Prototipe statis untuk hero flow Meal QC: **owner menilai sisa ompreng Q1–Q4 + sinyal
lapangan → memutuskan revisi menu, pengalihan sisa, atau tindak lanjut insiden.**
Ada juga layar **Labs** untuk fitur eksperimen di balik feature flag (default OFF).

Bukan aplikasi produksi: data mock, tanpa backend, tanpa kamera/mikrofon nyata. Semua
pola UI diturunkan dari 37 video referensi dan pengukuran di
`docs/research/RAW-MEDIA-MEASUREMENTS.md`, bukan dari selera.

## Jalankan

```bash
cd ~/ai-builder-cup-26-hackathon
python3 -m http.server 8765
# buka http://localhost:8765/docs/inspiration/
```

Tanpa build dan tanpa `npm install`. Font, Chart.js, dan ikon Lucide sudah di-vendor
di `assets/`; halaman tetap jalan offline.

## Yang bisa dicoba

| Aksi | Hasil |
|---|---|
| Tab **Web / Dapur / Lapangan** | Tiga peran, tiga tata letak |
| **Tinjau** pada keputusan / tabel / alert | Sheet rekomendasi: keyakinan AI, bukti, opsi, konfirmasi |
| Konfirmasi keputusan | KPI “menunggu” turun, kartu jadi **Tercatat**, entri audit baru, tersimpan di `localStorage` |
| **Dapur → Ambil foto → Q4 → Kirim** | Sheet konfirmasi, layar sukses `#B-208`, entri audit |
| **Catatan desain** | Bukti pola A1–A5, potongan referensi, sumber dokumen |
| **Labs & flag** | 13 toggle (Kitchen Cup, opt-out, payout, kuota, fraud, portal medis, CCTV, native, dapur-3D, live, passkey, voice-note, klip-insiden) + 2 terkunci (face-server P4, provider P1); semua data simulasi |
| Select **State** di topbar | Normal / Memuat (skeleton) / Kosong / Gagal (retry) |
| **Reset demo** | Hapus `localStorage`, muat ulang data awal |

## Struktur

```
docs/inspiration/
  index.html            tiga layar + sheet + drawer catatan
  styles.css            token + tipografi + komponen + responsive
  app.js                state, sheet, chart, capture, localStorage
  assets/fonts/         Inter 400–800, JetBrains Mono 400/600 (woff2)
  assets/vendor/        chart.umd.min.js, lucide-sprite.svg
  assets/meal-demo-2.jpg  foto ompreng (simulasi, model image; penyedia kini aivokey, bukan Vultr)
  assets/refs/          3 potongan frame referensi internal
  screenshots/          bukti render (desktop + mobile + sheet + Labs)
```

## Pola yang diterapkan

| Pola | Bukti | Di app |
|---|---|---|
| A1 Sheet + aksi + sukses | 8.32.59, 8.34.34 (1), 8.36.14 | sheet konfirmasi, satu tombol primer, layar sukses |
| A2 State komponen | 8.36.06 (2), 8.36.06, 8.36.11, 8.36.12 (2) | focus/error/disabled, skeleton, kosong, toast |
| A3 Ringkasan dulu | 8.36.32 (2), 8.35.39 | alert → KPI → tren → tabel → audit |
| A4 60/30/10 | 8.35.05 | netral dominan, satu aksen, status + teks/ikon |
| A5 Motion hemat | 8.36.49 | stagger 80–120 ms, hormati `prefers-reduced-motion` |

Tipografi: **KPI 32/800 · judul 20/700 · body 14 · label 12** dengan **Fira Sans/Fira Code**
(dimuat lokal). Token mengikuti `docs/design-system/00-MASTER.md`: primary `#2563EB`,
accent `#EA580C`, fg `#1E293B`, bg `#F8FAFC`, FAIL `#B91C1C`, hint `#64748B`.

## Yang sengaja tidak dilakukan

- Tidak menyambung ke `POST /v1/qc/photos` — butuh API key, dan demo ini fokus UI.
- Tidak membuat kamera/mic palsu yang menipu: tombol foto memakai contoh berlabel
  *simulasi*, tombol suara hanya demo timer.
- Tidak memakai hitam murni/cream, glassmorphism, hero 3D, atau tab bar 5 item.
- Fitur Labs tidak menyentuh data batch, tidak memanggil API, dan tidak boleh diklaim nyata.
- Ambang suhu rantai dingin dan confidence auto-review tetap **OPEN-QUESTION**; app
  mencatat, tidak menyimpulkan.

## Lisensi aset

Chart.js (MIT), Lucide (ISC), Inter & JetBrains Mono (SIL OFL). Foto ompreng dihasilkan
untuk demo (model image penyedia aivokey; sebelumnya Vultr) dan diberi label simulasi. Tiga potongan frame referensi
berasal dari korpus internal `docs/archive/raw`; jangan dipakai di materi publik.
