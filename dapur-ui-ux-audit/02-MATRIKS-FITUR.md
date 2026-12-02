# 02 — Matriks uji fitur (satu per satu)

Metode: setiap kontrol diklik lewat Chrome DevTools MCP pada `http://127.0.0.1:5182`
(Vite dev → proxy `/v1` → `uvicorn` port 8010, `ENV=LOCAL`, PostgreSQL 5433).
"Hasil eksak" = status HTTP + teks yang muncul di layar, bukan dugaan.

## Legenda

- **OK** — berfungsi, data nyata masuk.
- **RUSAK** — tidak bisa dipakai pengguna.
- **SUKSES PALSU** — UI bilang berhasil, backend gagal.
- **DILEWATI** — butuh perangkat (mic/kamera/authenticator), tidak diuji.

---

## 1. Kunci layar

| Kontrol | Aksi | Hasil eksak | Status |
|---|---|---|---|
| PIN | isi `1234` → "Pakai PIN" | layar terbuka, `h1` = `Upload evidence` | **OK** |
| PIN | isi `12` → "Pakai PIN" | `PIN 4 angka. Coba lagi, tidak akan terkunci.` | **OK** |
| Passkey | klik "Buka dengan wajah / sidik jari" | butuh authenticator perangkat | DILEWATI |
| Reload | F5 setelah masuk | kembali ke layar kunci | **RUSAK** (UX: 10 menit TTL jadi 0) |
| Deep link | buka `?tab=video` → PIN | `{"h1":"Upload evidence","url":"?tab=unggah"}` | **RUSAK** |

## 2. Tab Unggah

| # | Kontrol | Aksi | Hasil eksak | Status |
|---|---|---|---|---|
| U1 | `QuarterStepper` Q1–Q4 | klik `Q2` | tombol Q2 `aria-current="page"` + ring kuning, h2 jadi `Foto sisa Q2` | **OK** |
| U2 | `HumanEstimateInput` radio | pilih `Banyak (>40%)` + catatan `sisa banyak di Q2` | radio checked | **OK** |
| U3 | "Simpan estimasi" | klik | `POST /v1/inspections/d01-Q2/estimate` → **201**; teks `Estimasi tersimpan. Sekarang foto dinilai AI.` | **OK** (tapi hasil tak ditampilkan ulang) |
| U4 | "Buka kamera" | klik | `getUserMedia` → target Chrome mati di headless | DILEWATI |
| U5 | Tombol `.shot` "Ambil foto ompreng" | klik | membuka file picker `#photo-file` | **OK** |
| U6 | `#photo-file` | unggah `ghost-wadah.webp` (180 KB) | `POST /v1/photos/upload` → **201**, `client_id`+`quarter_id` terkirim | **OK** |
| U7 | `fieldset.quarters` radio Q1–Q4 | klik `Q3` | state `kuartal` berubah — **duplikat** kontrol U1 | **RUSAK** (duplikasi) |
| U8 | "Rekam pesan suara" | — | butuh mic | DILEWATI |
| U9 | "Kirim bukti" | klik dengan foto | sheet konfirmasi muncul (Foto/Kuartal/Suara/Catatan/Suhu) | **OK** |
| U10 | sheet → "Kirim sekarang" | klik | `POST /v1/qc/photos` → **502** `vision_gagal:UnsupportedProtocol`; UI menulis `Tidak tersambung. Bukti disimpan di HP…` | **SUKSES PALSU** (dilaporkan offline, padahal gateway vision belum diset) |
| U11 | Verdict card | — | tidak pernah muncul (karena U10) | **RUSAK** |
| U12 | `OfflinePill` | amati | pill merah `Offline · 0 foto menunggu` `position:fixed` menutupi konten | **RUSAK** (salah label) |
| U13 | Chip `Antrean 0` | reload setelah 1 foto antre | tetap `0` (tidak baca Dexie saat mount) | **RUSAK** |

## 3. Tab APD

| # | Kontrol | Aksi | Hasil eksak | Status |
|---|---|---|---|---|
| A1 | 3 checkbox APD | klik | checkbox 13×13 px tercentang | **OK** (target sentuh terlalu kecil) |
| A2 | "Ambil 5 foto berkala" | klik | `getUserMedia` → Chrome target mati | DILEWATI |
| A3 | Riwayat foto | — | tidak ada elemen | **RUSAK** (tidak ada riwayat) |

## 4. Tab Nota

| # | Kontrol | Aksi | Hasil eksak | Status |
|---|---|---|---|---|
| N1 | Kotak "Foto nota" | klik | file picker `#nota-file` | **OK** |
| N2 | unggah `nota-01.jpg` (2,5 KB) | auto isi input | preview tampil | **OK** |
| N3 | "Kirim nota" | klik | `POST /v1/invoices` → **201**; `Estimated total Rp0` + `The receipt could not be read` | **RUSAK** (gateway vision absen, UI tidak bedakan sebab) |
| N4 | unggah `real_1.jpg` (16,6 KB, nota asli) | klik "Kirim nota" | `POST /v1/invoices` → **201**, hasil sama `Rp0` | **RUSAK** |

## 5. Tab Kamera

| # | Kontrol | Aksi | Hasil eksak | Status |
|---|---|---|---|---|
| C1 | "Muat kamera" | klik | `GET /v1/cameras` → **200** | **OK** |
| C2 | "Tambah kamera" (ID `cctv-demo`, zona `zona-masak`) | klik | `POST /v1/cameras` → **200**, `Kamera tercatat.` | **OK** |
| C3 | "Alert per kamera" (ID default `cctv1`) | klik | `GET /v1/cameras/cctv1/alerts` → **404** | **RUSAK** (default ID tidak ada) |
| C4 | "Catat alert" (ID default) | klik | `POST /v1/cameras/cctv1/alert` → **404**, `Gagal: camera_not_found` | **RUSAK** |
| C5 | "Catat alert" (ID `cctv-demo`) | klik | `Alert kamera tercatat.` | **OK** |
| C6 | "Muat alert live" | klik | `GET /v1/qc/live/alerts` → **200** | **OK** |

## 6. Tab Monitor

| # | Kontrol | Aksi | Hasil eksak | Status |
|---|---|---|---|---|
| M1 | muat otomatis | buka tab | `GET /v1/qc/live/policy` **200** + `GET /v1/qc/live/frames` **200**, 10 frame (`cctv · 9 KB · 14.22`) | **OK** |
| M2 | `ErrorState` | amati | `Monitoring is not enabled yet` **tetap tampil** bersama 10 frame | **RUSAK** (kontradiksi) |
| M3 | "Mulai frame" / "Mulai siaran" | klik | memicu getUserMedia → browser mati | DILEWATI |
| M4 | "Show cameras" | klik | lazy-load `DapurLiveCctv` (hls.js) | DILEWATI (browser mati) |

## 7. Tab Klip

| # | Kontrol | Aksi | Hasil eksak | Status |
|---|---|---|---|---|
| V1 | "Rekam klip" | klik | getUserMedia | DILEWATI |
| V2 | input file + "Unggah klip" (mp4 200 KB) | klik | `POST /v1/qc/videos` → **500** `AttributeError: module 'app.config' has no attribute 'ALLOWED_VIDEO_EXTS'`; UI: `Klip terkirim: ` (ID kosong) | **SUKSES PALSU** |
| V3 | "Lihat hasil kepatuhan" | klik | `GET /v1/qc/videos/` (ID kosong) | **RUSAK** (bergantung V2) |
| V4 | "Lihat digest" | klik | `Isi Video ID dulu.` | **OK** (validasi jalan) |
| V5 | "Klasifikasi piring" | klik | `Pilih foto piring dulu (file klip).` | **OK** (pesan jujur, tapi alur membingungkan) |

## 8. Tab Suhu

| # | Kontrol | Aksi | Hasil eksak | Status |
|---|---|---|---|---|
| S1 | "Kirim suhu" (form kosong) | klik | `POST /v1/webhooks/coldchain` → **401** `invalid_signature`; UI `Gagal: invalid_signature` | **RUSAK** |
| S2 | "Kirim suhu" (batch + suhu + waktu) | — | endpoint sama, hasil sama (butuh HMAC yang tidak bisa dibuat dari browser) | **RUSAK** |

## 9. Tab Zona

| # | Kontrol | Aksi | Hasil eksak | Status |
|---|---|---|---|---|
| Z1 | "Status zona" | klik | `GET /v1/qc/zones` → **200**, 6 zona (`terima/simpan/prep/masak/plating/…`), semua `tone:"none"`, `gate:"simulasi"`; dirender JSON mentah | **RUSAK** (UX) |
| Z2 | "Lihat AKG" | klik | `GET /v1/nutrition/akg` → **200**, AKG per usia (1–3: energi 1350, protein 20, …); dirender JSON mentah | **RUSAK** (UX) |
| Z3 | "Muat lokasi sekolah" | klik | `GET /v1/locations/sekolah` → **422** `kind_tidak_dikenal`; UI `Gagal: kind_tidak_dikenal` | **RUSAK** |

## 10. Tab Tanya SOP

| # | Kontrol | Aksi | Hasil eksak | Status |
|---|---|---|---|---|
| T1 | textarea + "Kirim" | tanya "Bolehkah menu ini untuk siswa alergi kacang?" | `POST /v1/copilot/ask` → **401**; bubble AI: `invalid_api_key` | **RUSAK** |
| T2 | hint bawah | amati | `Offline: pertanyaan tidak diantre — jaringan dibutuhkan untuk RAG.` selalu tampil walau online | **RUSAK** |

## 11. Tab Lacak

| # | Kontrol | Aksi | Hasil eksak | Status |
|---|---|---|---|---|
| B1 | "Salin ID" | klik | tidak ada umpan balik | **RUSAK** (tanpa feedback) |
| B2 | "Lacak batch" | klik | **pindah ke tab Monitor** (`h1` jadi `Kitchen monitor`) | **RUSAK** (aksi salah) |
| B3 | Timeline | amati | 4 langkah statis `06.30 Dimasak — Dapur … 09.15 Dinilai — Dapur` | **RUSAK** (hardcoded) |

## 12. Tab Labs

| # | Kontrol | Aksi | Hasil eksak | Status |
|---|---|---|---|---|
| L1 | "Tampilkan Labs" | klik | 5 kartu eksperimen muncul | **OK** |
| L2 | "Buka dapur 3D" | — | browser mati sebelum diuji | DILEWATI |
| L3 | "Rekam klip 3 dtk (Labs)" | — | getUserMedia | DILEWATI |
| L4 | "Tutup.dispose()" | amati | label kode bocor ke UI | **RUSAK** (label) |

---

## Rekap

| Status | Jumlah |
|---|---|
| **OK** | 17 |
| **RUSAK** | 19 |
| **SUKSES PALSU** | 2 |
| **DILEWATI** | 10 |
| **Total kontrol diuji** | 48 |

Per tab:

| Tab | Status |
|---|---|
| Kunci | OK (PIN), RUSAK (deep link, reload) |
| Unggah | **Inti jalan** (`/v1/photos/upload` 201) tetapi verdict tidak pernah datang + laporan "offline" palsu |
| APD | Jalan sebagian, tanpa riwayat |
| Nota | Endpoint 201, hasil selalu "tidak terbaca" |
| Kamera | Jalan setelah ID diganti; default ID 404 |
| Monitor | Data nyata masuk, tapi ErrorState kontradiktif |
| Klip | **Mati total** (500) + sukses palsu |
| Suhu | **Mati total** (401 by design, tapi tetap dipajang) |
| Zona | Data 200 tapi tidak terbaca (JSON); lokasi 422 |
| Tanya SOP | **Mati total** (401, apiKey tidak dikirim) |
| Lacak | Tombol utama salah tujuan |
| Labs | Belum diuji penuh |
