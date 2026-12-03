# 2026-12-04 — Dapur Unggah: potong copy + pisahkan status (PR-A)

Bagian dari rencana 3 PR untuk temuan A1–A8 (`design-auditor` + `flow-forms`). PR ini **hanya teks**; tidak menyentuh fetch, VLM, migrasi, atau endpoint.

## 1. Tujuan

Menurunkan beban baca layar Unggah dapur dari **153 kata → ≤110** tanpa kehilangan informasi wajib (disclaimer P4 tetap ada), dan mengeluarkan status teknis dari alur pengisian.

## 2. Perubahan

| File | Sebelum | Sesudah |
|---|---|---|
| `frontend/shared/packages/networking/ConnectivityBanner.tsx:134` | "Anda offline. Anda bisa melihat data tersimpan, tetapi pengiriman baru dihitung terkirim setelah server mengonfirmasi." (15 kata) | "Offline. Data tersimpan; kirim ditunda sampai server mengonfirmasi." (8) |
| `frontend/dapur/src/App.tsx:665` | `<p>Tangan basah? Tombol besar, tanpa mengetik.</p>` | dihapus (rationale desain, bukan instruksi kru) |
| `frontend/dapur/src/App.tsx:667` | `Kiriman (agar triase terisi)` | `Kiriman` |
| `frontend/dapur/src/App.tsx:682` | "Pilih kiriman supaya foto masuk triase batch itu. Tanpa pilihan, foto tersimpan tapi triase tetap kosong." (16) | "Pilih agar triase terisi." (4) |
| `frontend/dapur/src/App.tsx:733` | `placeholder="Contoh: lauk terasa asin, nasi sisa banyak"` (8, hilang saat mengetik) | placeholder dihapus; contoh jadi hint tetap `id="d01-note-hint"` (6) + `aria-describedby` |
| `frontend/dapur/src/App.tsx:737` | `Suhu makanan °C (opsional, dicatat, tidak menyimpulkan)` (7) | `Suhu °C (opsional)` (3) |
| `frontend/dapur/src/App.tsx:744` | "Bukti masuk antrean dulu, aman saat sinyal buruk. Foto bukan bukti gizi, keracunan, atau kecurangan." (19) | "Foto bukan bukti gizi, keracunan, atau kecurangan." (7) — status antrean sudah ada di banner + pill |
| `frontend/dapur/src/components/CameraCapture.tsx:144` | "Live view belum dibuka. Buka kamera agar ada panduan membidik." (10) | "Kamera belum dibuka." (3) |
| `frontend/shared/packages/ui/AiTriageCard.tsx:5` | "Tidak ada saran AI — laporan tetap bisa dikirim manual." (10) | "Tanpa saran AI. Kirim manual tetap bisa." (6) |
| `frontend/dapur/src/lang.js` | 109 entri; 3 entri usang | 115 entri: 3 dihapus/diganti + 5 entri baru (`Kiriman`, `Pilih agar triase terisi.`, `Kamera belum dibuka.`, `Tanpa saran AI…`, banner offline) |

## 3. Bukti

### 3.1 Angka (Playwright lokal, karena Chrome MCP berada di namespace lain)

Server uji milik repo ini: `vite --port 5180` dari `frontend/dapur` dengan `VITE_API_TARGET=http://127.0.0.1:8017`.

| Metrik | Sebelum | Sesudah | Target PR-A |
|---|---|---|---|
| Kata di `<main>` (viewport 390) | 153 | **91** | ≤110 ✅ |
| Elemen teks | 34 | 33 | — |
| Paragraf ≥10 kata | 4 | **0** | 0 ✅ |
| Placeholder berisi instruksi | 1 | **0** | 0 ✅ |
| Console error / pageerror | — | **0** | 0 ✅ |
| Ukuran font | 8 | **5** (12/13/14/16/24) | ≤4 → PR-B |

Angka yang **belum** membaik (memang milik PR-B): CTA primer **3**, "Q1–Q4" **8×**, label wrap **5**.

### 3.2 Teks yang benar-benar dirender (setelah)

```
Simulated data · Upload evidence · Delivery · Select one to fill triage.
Q1 Pagi · Q2 Siang · Q3 Sore · Q4 Malam · Foto sisa Q4 · Camera not opened.
Menurut Anda, sisa Q4? · Sedikit (<20%) · Sedang (20–40%) · Banyak (>40%) ·
Simpan estimasi · Take a tray photo · Good light · focus on the leftovers ·
Quadrant with the most leftovers · Q1 Q2 Q3 Q4 · Record voice message ·
Note (optional) · E.g. salty side dish, lots of rice left. ·
Temperature °C (optional) · No AI advice. Manual send still works. ·
Send evidence · A photo is not proof of nutrition, poisoning or fraud.
```

Screenshot: `/tmp/opencode/dapur-390.png`, `/tmp/opencode/dapur-1280.png`.

### 3.3 Terjemahan tidak putus

5 string baru langsung punya pasangan EN di `lang.js`, jadi mode EN tidak menampilkan teks Indonesia baru. `node -e` parse `lang.js` → syntax OK.

## 4. Keputusan

| # | Keputusan | Alasan |
|---|---|---|
| D-1 | Kalimat "Tangan basah? Tombol besar, tanpa mengetik." dihapus, bukan dipendekkan | Itu alasan desain yang ditujukan ke juri; kru tidak butuh dibujuk |
| D-2 | Contoh catatan dipindah ke hint tetap (bukan placeholder) | Instruksi hilang begitu kru mengetik (A5) |
| D-3 | Status antrean dihapus dari footer, bukan dari banner/pill | Banner + pill sudah memberi status; footer duplikat |
| D-4 | Disclaimer P4 dipertahankan utuh (hanya dipisah dari status) | Wajib secara domain: foto ≠ bukti gizi/keracunan |
| D-5 | Lima entri EN ditambah sekarang walau i18n = PR-C | String baru tanpa pasangan EN akan menambah temuan A8 yang sedang kita kurangi |

## 5. Open question

| ID | Pertanyaan | Dampak |
|---|---|---|
| OQ-1 | `ConnectivityBanner` dipakai 7 app; app lain (owner/sekolah/sopir) punya entri `lang.js` untuk teks banner lama? | Bila ya, teks Indonesia baru tampil di mode EN pada app tersebut (tidak fatal) |
| OQ-2 | `Take a tray photo` + `Good light…` masih English di mode ID dan masih berupa kartu kosong 200 px | PR-B |

## 6. Yang dilewati

1. **pytest tidak dijalankan** (larangan) — `test_ui_i18n_contracts.py` dan `test_prototype_contracts.py` yang mungkin menyentuh `i18n.js`/DOM tidak diverifikasi otomatis. `i18n.js` **tidak** diubah di PR ini (hanya `lang.js` app dapur), jadi test kesamaan 4 salinan tidak terpengaruh.
2. **CTA primer, label wrap, duplikasi kuadran, kartu kamera** tidak disentuh — PR-B.
3. **i18n mode EN penuh** belum — PR-C.
4. **Chrome MCP tidak bisa memakai server ini**: `127.0.0.1:5180` di namespace Chrome menunjuk app lain (medis), jadi verifikasi visual dilakukan dengan Playwright lokal (`channel: chrome`). Ini juga menjelaskan kenapa halaman `:5173/:5174` menyajikan copy repo lain.
5. **Banner offline tidak muncul** saat diuji (backend `:8017` hidup), jadi copy baru banner belum terlihat di screenshot — hanya diuji lewat render komponen.

## 7. Next step

1. PR-B: satu CTA primer (`Kirim bukti`), radio estimasi 1 baris (SegmentedControl), hapus kartu "Take a tray photo", satukan status offline, skala font 5 → 4.
2. PR-C: grouping 3 blok + i18n (lengkapi DICT atau sembunyikan switch EN).
3. Cek banner baru di satu app lain (owner/sekolah) karena komponennya `shared/`.

## 8. Dampak per fitur

| Fitur | Objek | Bukti | Dampak bila rusak |
|---|---|---|---|
| F01 unggah bukti (dapur) | `App.tsx`, `CameraCapture.tsx` | §3.1 (91 kata, 0 error) | Kru salah paham cara mengaitkan batch → triase kosong |
| Notifikasi offline semua app | `shared/.../ConnectivityBanner.tsx` | §2 | Pesan offline terlalu panjang di 7 app; atau klaim "tersimpan" salah pada app tanpa antrean |
| Panel triase AI | `shared/packages/ui/AiTriageCard.tsx` | §2 | Status "tanpa saran AI" terbaca seperti error di alur kirim |
| Mode EN dapur | `frontend/dapur/src/lang.js` | §3.3 | String baru tampil Indonesia di mode EN (menambah A8) |
