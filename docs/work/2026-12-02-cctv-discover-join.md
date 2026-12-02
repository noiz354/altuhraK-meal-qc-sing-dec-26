# Rencana: discovery kamera live + join 1 klik (tanpa ketik ID) — 2026-12-02

Status: **Selesai (rencana + implementasi)** · Pemilik: agen (keluhan owner: halaman CCTV suruh ketik ulang)
Terkait: `GET /v1/cameras/discover` · `cctv_snapshots` · `CctvPage` daftar+join

## 1. Masalah

Halaman owner CCTV minta ketik manual: `cctv1` hardcode di 6 tempat, Video ID isi dari tab dapur, kamera tidak bisa dicari — kalau ada yang live, harus tahu ID dulu.

## 2. Rencana (diekseskusi sesi ini)

| Langkah | Isi |
|---|---|
| Cari | `GET /v1/cameras/discover` → daftar kamera + status `live/usang/belum` + snapshot terakhir + `join_url` |
| Join | Klik baris kamera → `joinCam(id)`: frames + alert + tile + MJPEG + SSE ikut `camId` dinamis |
| Segar | `cctv_snapshots` (1 baris per kamera) diisi worker/compliance saat frame tersimpan; `camera_live_status(stale 90 dtk)` |
| Tanpa ketik | Tidak ada input ID di owner; Video ID hanya di SegmentGallery (butuh kode video, bukan kamera) |

## 3. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/store.py` | Tabel `cctv_snapshots` + `save_cctv_snapshot/camera_live_status` |
| `kitchen-qc/app/api.py` | `GET /v1/cameras/discover` (items + live + total) |
| `frontend/owner/src/CctvPage.tsx` | Daftar kamera + badge Live/Usang/Belum + join 1 klik; hapus 6 hardcode `cctv1` |
| `kitchen-qc/tests/test_cctv_discover.py` | Baru: 2 test kontrak |

Tidak diubah: LiveTile/HLS/MJPEG/SSE (viewer ikut camId), SegmentGallery (butuh Video ID klip, bukan kamera).

## 4. Bukti

```bash
curl /v1/cameras/discover → 200 {items, live, total} (kosong karena test truncate; kamera didaftar ulang)
npx tsc owner → bersih (CctvPage)
pytest test_cctv_discover → 2 passed
```

## 5. Keputusan

- **Status dari snapshot DB, bukan ping kamera.** Alasan: ping tiap render = lambat + SSRF; snapshot ditulis saat frame masuk (worker/compliance), dibaca murah.
- **Stale 90 dtk.** Alasan: snapshot T1 per 5-20 dtk; 90 dtk = lewat 4-18 siklus = pasti mati.
- **Video ID tetap manual di gallery.** Alasan: gallery butuh kode klip (dari tab dapur), bukan kamera live — dua domain beda.

## 6. Open question

- `Q-DISC-1` — Siapa menulis `cctv_snapshots` rutin? Worker CCTV/compliance kini tulis alert/hasil, belum snapshot. Perlu 1 baris `save_cctv_snapshot` tiap frame tersimpan. Penentu: owner.
- OPEN-QUESTION kanonis AGENTS.md §8 tidak tersentuh.

## 7. Next step

- [x] Discover + join + 2 test + tsc bersih
- [ ] Isi snapshot rutin (Q-DISC-1) agar badge Live jujur

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Discovery + join | `test_cctv_discover.py` (2 passed) | Owner kembali ketik ID; kamera live tak ketemu |
