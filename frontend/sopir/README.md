# Sopir — Aplikasi Pengantar (Android)

Status: **Spec** · Aktor: Dispatcher/Sopir (`docs/01-PRODUCT-SPEC.md:31`).
Perangkat: Android murah. Bentuk: **PWA ala GoJek** — daftar tugas antar/jemput,
status diterima/ditolak/selesai (SEQUENCES S05/S06, `docs/specs/SEQUENCES.md:160-182`, FAKE).

## Layar

| Layar | Tujuan | AC lulus |
|---|---|---|
| Daftar tugas | Tugas antar (fase 1) + jemput ompreng (fase 2) | Urutan prioritas; satu tugas aktif |
| Detail tugas | Alamat + batch + bukti terima | Konfirmasi terima dengan foto/gps |
| Histori perjalanan | Selesai/gagal per tugas | Status akhir; tanpa live streaming |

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
