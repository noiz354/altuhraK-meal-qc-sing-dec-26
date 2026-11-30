# Sopir — Aplikasi Pengantar (Android)

Status: **Prototype** (lihat "Yang sudah jalan") · Aktor: Dispatcher/Sopir (`docs/01-PRODUCT-SPEC.md:31`).
Perangkat: Android murah. Bentuk: **PWA ala GoJek** — daftar tugas antar/jemput,
status diterima/ditolak/selesai (SEQUENCES S05/S06, `docs/specs/SEQUENCES.md:160-182`, FAKE).

## Layar

| Layar | Tujuan | AC lulus |
|---|---|---|
| Daftar tugas | Tugas antar (fase 1) + jemput ompreng (fase 2) | Urutan prioritas; satu tugas aktif |
| Detail tugas | Alamat + batch + bukti terima | Konfirmasi terima dengan foto/gps |
| Histori perjalanan | Selesai/gagal per tugas | Status akhir; tanpa live streaming |

## Yang sudah jalan (2026-11-29)

Status layar: **Prototype** (frontend jalan ke API lokal; endpoint khusus sopir tetap SPEC_ONLY).
Log kerja: `docs/work/2026-11-29-sopir-frontend-pengiriman.md`.

| Layar | Isi |
|---|---|
| Daftar tugas | Dikelompokkan *Antar makanan* / *Jemput ompreng* / *Menunggu sekolah menghitung*; urut prioritas; satu kartu ditandai **Tugas berikutnya**; ringkasan antar/jemput/selesai |
| Detail tugas | Data batch + tahap 4 langkah (Antar → Diterima → Dihitung → Ompreng kembali); tombol aksi 64 px hanya yang sah untuk status sekarang |
| Lembar konfirmasi | Jumlah ompreng (stepper, dibatasi manifest) + peringatan selisih (S06); alasan tolak; foto bukti (kamera) + lokasi GPS opsional |
| Riwayat | Riwayat aksi di perangkat: Terkirim / Menunggu sinyal / Gagal, jumlah, selisih, foto, akurasi lokasi |
| Header | Status Online/Offline (teks + warna) dan tombol `⟳ n tertunda` untuk sinkron manual |

Alur status mengikuti `kitchen-qc/app/api_layar/batch.py` (`src/flow.js`):
`dikirim → diterima | tidak_diterima`, `tidak_diterima → dikirim`, `dihitung → dibalikkan`.
`diterima → dihitung` milik sekolah, jadi di aplikasi sopir hanya tampil "menunggu".

Offline: bila request gagal sampai server, aksi masuk antrean Dexie (foto sebagai Blob)
dan dikirim ulang berurutan saat `online`, tiap 30 detik, atau lewat tombol sinkron.
Idempotency-Key yang sama dipakai ulang sehingga kiriman ganda tidak menggandakan status.

```bash
cd frontend/sopir && npm install && npm test          # 7 test alur (node --test)
npm run dev                                            # http://localhost:5177, proxy /v1 → :8000
VITE_API_TARGET=http://localhost:8022 npm run dev      # bila API jalan di port lain
```

## Endpoint yang dipakai

`POST /v1/batches/{id}/transitions` (status kirim), `POST /v1/batches/{id}/evidence`
(bukti terima), rate-limit batch yang sama. Endpoint khusus sopir belum ada (SPEC_ONLY).

## Tech stack (folder ini)

| Lapisan | Pilih | Alasan |
|---|---|---|
| Framework | **PWA React 19 + Vite** (+ Capacitor opsional bila butuh background) | Android murah; satu codebase dgn dapur |
| Geolokasi | Geolocation API (tanpa peta berbayar) | Geofence 100m (`config.GEOFENCE_M`) utk verifikasi terima |
| Storage | Dexie IndexedDB antrean status tugas | Sinyal jalan tidak stabil |
| Auth | PIN perangkat + `X-Api-Key` | `docs/01-PRODUCT-SPEC.md:31` |
| UI | Daftar tugas besar; status warna+teks | Token `00-MASTER.md` + `04-UX-SPEC.md` §5 |

## Batasan

- Bukan ride-hailing utuh (tanpa pembayaran/ru Vimute): hanya status antar/jemput.
- Live streaming/video (mindmap `pengiriman → kayak gojek`) = fase 2, backlog.

## Lokasi referensi

- Aktor: `docs/01-PRODUCT-SPEC.md:31` (link/status saja di MVP)
- Alur: `docs/specs/SEQUENCES.md:160-182` (S05/S06) · `docs/research/AUDIT-MINDMAP-VS-DOCS.md` §2 (`pengiriman → kayak gojek`)
- Backend: tidak ada endpoint khusus (SPEC_ONLY)
