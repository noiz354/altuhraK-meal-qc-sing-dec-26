# 2026-12-04 — Dapur Unggah: "Pilih file" di dalam kartu foto (PR-C1)

Revisi dari usulan pertama setelah kritik dengan `flow-empty-states` + `design-auditor`. Menutup celah: hierarki CTA terbalik, state error tidak dibedakan, dan regresi "Foto ulang".

## 1. Tujuan

Menaruh jalur **ambil dari galeri** di dalam area kamera (tempat kru melihat), dengan **satu CTA primer per state**, tanpa mengubah perilaku "Foto ulang"/"Retake" yang harus tetap membuka kamera.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `components/CameraCapture.tsx` | prop baru `onPickGallery`; state `starting` (cegah tap ganda); tombol `Buka kamera` **dipindah dari header ke dalam kotak**; CTA bergantung state; copy error jadi "Kamera tidak tersedia. Ambil dari galeri." |
| `App.tsx` | `onPickGallery={() => document.getElementById("photo-gallery")?.click()}`; input kedua `#photo-gallery` (tanpa `capture`); tombol galeri lama di bawah blok estimasi **dihapus** (dipindah ke kartu); pratinjau foto tetap |
| `lang.js` | +4 entri EN: `Buka kamera`, `Ambil dari galeri`, `Coba kamera lagi`, `Menyiapkan kamera…` |

### CTA per state

| State | Aksi primer | Aksi sekunder |
|---|---|---|
| Kamera tertutup (normal) | `Buka kamera` (border, 48 px) | tautan `Ambil dari galeri` (44 px) |
| Izin/Perangkat gagal (`error`) | `Ambil dari galeri` (border, 48 px) | tautan `Coba kamera lagi` (44 px) |
| Kamera hidup | `Ambil foto` (header, hijau) | — |

`Kirim bukti` tetap satu-satunya tombol berisi (`bg-primary`).

## 3. Bukti

Playwright lokal (`channel: chrome`, `--use-fake-device-for-media-stream`), viewport 390×844, server `vite :5180` dari repo ini.

```json
{
 "metrics": {
  "words": 73,
  "primary": 1,
  "primaryNames": ["Send evidence"],
  "smallTargets": [],
  "inputs": [
   { "id": "photo-file", "capture": "environment" },
   { "id": "photo-gallery", "capture": null }
  ],
  "inCard": true
 },
 "galleryOpensChooser": true,
 "cameraActivates": true,
 "errorState": {
  "alert": "Kamera tidak tersedia. Ambil dari galeri.",
  "btns": ["Ganti", "Choose from gallery", "Try camera again"]
 },
 "errs": []
}
```

| Klaim | Cara dibuktikan | Hasil |
|---|---|---|
| "Ambil dari galeri" benar-benar membuka pemilih file | `page.waitForEvent('filechooser')` saat tombol diklik | **true** |
| "Buka kamera" menyalakan kamera | klik → tombol header `Ambil foto` muncul | **true** (fake device) |
| "Foto ulang" tidak berubah jalur | atribut input: `photo-file` punya `capture="environment"`, `photo-gallery` tidak | **sesuai** |
| State error membalik prioritas CTA | `getUserMedia` dipaksa reject → `role=alert` muncul, `Choose from gallery` sebelum `Try camera again` | **sesuai** |
| Tidak ada target sentuh < 44 px | semua `button` diukur | **0** |
| Satu CTA berisi | hitung `backgroundColor === oklch(0.79 0.155 162)` | **1** (`Send evidence`) |
| Console error | `console` + `pageerror` | **0** |

Screenshot: `/tmp/opencode/dapurC-closed.png` (state tertutup), `/tmp/opencode/dapurC-error.png` (izin ditolak), `/tmp/opencode/dapurC-390.png` (kamera aktif). Tinggi kartu: **380 px**.

## 4. Keputusan

| # | Keputusan | Alasan |
|---|---|---|
| D-1 | Dua input terpisah (`capture` vs tanpa) | Satu input tidak bisa melayani kamera dan galeri sekaligus; melepas `capture` akan merusak "Foto ulang" |
| D-2 | Tombol `Buka kamera` dipindah dari header ke dalam kotak | `flow-empty-states`: CTA empty-state = aksi yang sama dengan kontrol chrome; dua tombol untuk aksi sama di dua tempat membuat hierarki kabur. Header kini hanya `Ganti` (dan `Ambil foto` saat aktif) |
| D-3 | State error membalik prioritas: galeri jadi primer | Saat kamera gagal, satu-satunya jalan yang berhasil adalah galeri |
| D-4 | Tombol galeri memakai border, bukan `bg-primary` | `Kirim bukti` harus tetap satu-satunya aksi berisi (temuan A1) |
| D-5 | `starting` state menonaktifkan tombol + label "Menyiapkan kamera…" | `getUserMedia` >1 dtk di Android kelas bawah; tanpa ini tap ganda memanggil `start()` dua kali |

## 5. Open question

| ID | Pertanyaan | Dampak |
|---|---|---|
| OQ-1 | `catch` menangkap semua kegagalan (izin ditolak, perangkat tidak ada, HTTPS) dengan copy yang sama | Kru tidak tahu harus minta izin browser vs pakai galeri |
| OQ-2 | `#photo-gallery` memakai `accept="image/*"` yang sama; belum diuji dengan HEIC dari iPhone | Bila HEIC ditolak `precheck`, error muncul setelah unggah |
| OQ-3 | `starting` bertahan bila `getUserMedia` menggantung tanpa resolve/reject | Tombol nonaktif permanen sampai reload |

## 6. Yang dilewati

1. **Tidak diuji di HP nyata** — perilaku `capture` dan galeri iOS/Android hanya diperiksa lewat atribut DOM + Chromium.
2. **pytest tidak dijalankan** (larangan). Tidak ada test unit baru; verifikasi memakai skrip Playwright sementara (tidak di-commit).
3. **State "kamera hidup" hanya diuji dengan fake device**, bukan kamera fisik (coaching pill "Rata — bagus" ikut terlihat di screenshot uji).
4. **Mode ID/EN**: layar masih campur (`Catatan opsional`, `Simpan estimasi`) — itu PR-C tahap bahasa, bukan PR ini.

## 7. Next step

1. Bedakan pesan error per `DOMException.name` (OQ-1).
2. PR-C tahap grouping + bahasa.
3. Uji HEIC dari iPhone bila ada perangkat (OQ-2).

## 8. Dampak per fitur

| Fitur | Objek | Bukti | Dampak bila rusak |
|---|---|---|---|
| Ambil foto dari galeri (F01) | `#photo-gallery` + `onPickGallery` | §3 (`galleryOpensChooser: true`) | Kru tanpa kamera tidak bisa mengunggah bukti |
| Foto ulang / Retake | `#photo-file[capture]` | §3 (`capture: "environment"`) | "Foto ulang" membuka pemilih file, bukan kamera — regresi yang dicegah |
| Buka kamera | `CameraCapture.start()` | §3 (`cameraActivates: true`) | Kamera tidak menyala / tap ganda memanggil `getUserMedia` dua kali |
| Izin kamera ditolak | blok `error` | §3 (`errorState.btns`) | Kru buntu: tidak tahu harus pakai galeri |
