# Frontend Pengiriman (Sopir) — 2026-11-29

Status: **Selesai** · Pemilik: Azhar (dibantu Claude) · Reviewer: Norman
Terkait: `frontend/sopir/README.md` · `docs/specs/SEQUENCES.md` (S05/S06) · `kitchen-qc/app/api_layar/batch.py`

## 1. Tujuan

Permintaan Norman: perbaiki frontend pengiriman. Ubah PWA sopir dari halaman dua tombol menjadi
aplikasi tugas ala GoJek (daftar → detail → konfirmasi → riwayat), dengan status yang sah terhadap
state machine batch dan antrean offline yang benar-benar terkirim ulang.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/sopir/src/flow.js` | **Baru.** Alur tugas diturunkan dari status batch (fase, tombol sah, prioritas, label+warna status, selisih ompreng, validasi jumlah, jarak geofence) |
| `frontend/sopir/src/flow.test.js` | **Baru.** 7 test `node --test` (tanpa dependensi tambahan) |
| `frontend/sopir/src/App.jsx` | Ditulis ulang: daftar tugas berkelompok + "Tugas berikutnya", detail + tahap 4 langkah, lembar konfirmasi (jumlah, alasan tolak, foto, lokasi), riwayat, status online/offline, sinkron antrean, cache daftar terakhir |
| `frontend/sopir/src/api.js` | Bedakan `offline` (tak sampai server / proxy 5xx tanpa JSON) dari `error` (ditolak server); `jumlah` ikut dikirim; `uploadEvidence` (multipart) |
| `frontend/sopir/src/db.js` | Dexie v2: `queue` (+`batch_id`, attempts, foto sebagai Blob) dan `log` (riwayat perangkat) |
| `frontend/sopir/src/index.css` | Token lengkap pass/warn/fail/info dari `frontend/owner`; tombol aksi 64 px, tap ≥ 56 px; bottom sheet; tab bawah |
| `frontend/sopir/package.json` | Script `npm test` |
| `frontend/sopir/vite.config.js` | Target proxy bisa diganti `VITE_API_TARGET` (default tetap `:8000`) |
| `frontend/sopir/README.md` | Status Spec → Prototype; bagian "Yang sudah jalan" + cara jalan |
| `docs/work/evidence/sopir-2026-11-29-*.jpg` | 3 tangkapan layar (daftar, konfirmasi selisih, antrean offline) |

### Bug yang diperbaiki

| Sebelum | Akibat | Sesudah |
|---|---|---|
| Tombol jemput mengirim `to: "dibalikin"` | Selalu **409 invalid_transition**; jemput ompreng tidak pernah tercatat | `to: "dibalikkan"` + test |
| Fase antar/jemput dari indeks ganjil/genap | Kartu bisa berlabel "jemput" padahal makanan belum diantar | Fase dari status batch |
| Kedua tombol tampil di semua status | Sopir bisa menekan aksi tidak sah | Hanya transisi sah untuk status sekarang |
| `jumlah: null` selalu | `jumlah_diterima`/`jumlah_dibalikin` kosong; selisih ompreng (S06) tak terlihat | Jumlah wajib diisi, dibatasi manifest, selisih diperingatkan |
| Aksi sukses pun masuk antrean; tidak ada sinkron | Antrean membengkak; aksi gagal tidak pernah dikirim ulang | Antrean hanya untuk yang tak sampai server; kirim ulang saat online / 30 dtk / tombol |

## 3. Bukti

```bash
cd frontend/sopir && npm test
```
Hasil: `ℹ pass 7 · ℹ fail 0`.

```bash
cd frontend/sopir && npm run build
```
Hasil: `✓ built` — JS 342.7 kB (gzip 108.6 kB), CSS 7.5 kB; PWA precache 5 entri.

End-to-end lokal (Postgres+Valkey docker, API `uvicorn app.api:create_app --factory --port 8000`,
`npm run dev` port 5177, viewport 375×812), 5 batch demo dibuat lewat `POST /v1/batches`:

| Skenario | Hasil di API (`GET /v1/batches/{id}`) |
|---|---|
| Jemput SMPN 147 (manifest 210), isi 205 | `status: dibalikkan`, `jumlah_dibalikin: 205`; UI: "Kurang 5 ompreng", riwayat "Selisih 5 ompreng" |
| Antar SDN Cibubur 03 saat `fetch` ke `/transitions` dibuat gagal | UI: "Menunggu sinyal", header `⟳ 1 tertunda`; API tetap `dikirim` |
| Sinyal pulih, tekan `⟳ 1 tertunda` | `status: diterima`, `jumlah_diterima: 120`; toast "1 aksi tertunda berhasil terkirim" |
| Reload bersih | Console tanpa error |

Tangkapan layar: `docs/work/evidence/sopir-2026-11-29-daftar-tugas.jpg`,
`sopir-2026-11-29-konfirmasi-selisih.jpg`, `sopir-2026-11-29-offline-antrean.jpg`.

## 4. Keputusan

- **Logika alur dipisah ke `flow.js` (murni, tanpa React)** supaya bisa dites dengan `node --test` tanpa menambah Vitest/Jest. Alternatif Vitest ditolak: menambah dependensi untuk 7 test.
- **Peta transisi diduplikasi di frontend** (bukan diambil dari API) karena belum ada endpoint yang mengekspos state machine. Test `peta transisi sama dengan state machine backend` menjaga keduanya tetap sama; bila `batch.py` berubah, test ini harus ikut diubah.
- **`diterima → dihitung` tidak diberi tombol di aplikasi sopir**: itu langkah sekolah (S03/S04). Sopir melihat "Menunggu sekolah menghitung".
- **Foto & lokasi opsional**, bukan wajib: sinyal/kamera HP murah sering gagal; memblokir serah terima lebih merugikan daripada bukti yang kosong.
- **Daftar terakhir di-cache di `localStorage`**, antrean & riwayat di IndexedDB (Dexie) sesuai spec.
- Tidak ada dependensi baru; tidak ada perubahan backend.

## 5. Open question

- Endpoint khusus sopir (SPEC_ONLY): perlu `GET /v1/dispatch/tasks` per sopir (bukan semua batch) dan koordinat sekolah agar geofence 100 m bisa divalidasi. Diputuskan Norman.
- Lokasi GPS sekarang hanya tersimpan di riwayat perangkat — `TransitionBody` belum punya kolom lokasi. Tambah field `lat/lon/acc` atau kirim lewat evidence `kind=gps`?
- Alasan tolak (`tidak_diterima`) juga hanya di perangkat; backend belum punya kolom alasan.

## 6. Yang dilewati

- **PIN perangkat** (spec Auth) belum dibuat; tetap `X-Api-Key` dev. Tindak lanjut bersama keputusan auth (Supabase/GoTrue).
- **Validasi geofence** belum aktif: tidak ada koordinat sekolah di API. UI menampilkan akurasi lokasi saja.
- **Optimasi rute (S05 "minta urutan antar")** tidak dikerjakan; urutan = prioritas status. Referensi solver ada di riset §8.4 (OR-Tools/PyVRP), menunggu keputusan dependensi.
- **Upload foto** diuji hanya sampai pemanggilan endpoint stub `POST /v1/batches/{id}/evidence` (mengembalikan PASS tanpa menyimpan file).
- **Skenario offline** disimulasikan dengan mengganti `window.fetch` di browser, bukan mematikan jaringan perangkat sungguhan.
- **Icon PWA** `/icon-192.png`, `/icon-512.png` di manifest belum ada filenya (sudah begitu sebelum tugas ini).
- **pytest backend tidak dijalankan ulang**: tidak ada file backend yang berubah.

## 7. Next step

- [ ] Norman review PR; putuskan endpoint sopir + kolom lokasi/alasan.
- [ ] Uji di HP Android murah sungguhan (kamera, GPS, mode pesawat).
- [ ] Tambah icon PWA sopir.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Sopir S06 jemput ompreng | `frontend/sopir/src/flow.test.js::tombol jemput mengirim "dibalikkan", bukan "dibalikin"` | Jemput ompreng selalu 409; ompreng kembali tidak tercatat, rekonsiliasi ompreng hilang |
| Sopir S05/S06 tombol aksi | `flow.test.js::setiap tombol hanya memakai transisi yang sah` · `flow.test.js::peta transisi sama dengan state machine backend` | Sopir menekan aksi yang ditolak server; tugas macet |
| Sopir daftar tugas | `flow.test.js::fase dari status, bukan urutan` · `flow.test.js::urutan prioritas: antar dulu, lalu jemput, lalu menunggu` | Label antar/jemput salah; sopir mengerjakan tugas yang salah dulu |
| Sopir selisih ompreng | `flow.test.js::selisih ompreng dan validasi jumlah` | Ompreng hilang tidak terlihat; jumlah melebihi manifest masuk ke ledger |
| Sopir geofence (persiapan) | `flow.test.js::jarak geofence` | Verifikasi 100 m keliru saat koordinat sekolah tersedia |
