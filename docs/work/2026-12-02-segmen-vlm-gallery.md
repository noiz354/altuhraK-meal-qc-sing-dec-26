# Digest segmen + gallery lintas peran + analisa VLM — 2026-12-02

Status: **Selesai** · Pemilik: agen (perintah owner: digest per segmen + gallery owner/admin/medis + analisa VLM)
Terkait: `POST .../segments` · `POST .../analyze` · `GET .../segmen/{n}/snapshot` · `SegmentGallery.tsx` · worker snapshot/segmen

## 1. Tujuan

Setiap klip dipotong per 10 dtk, tiap segmen tersimpan + snapshot, tampil di gallery untuk owner/admin/medis, dan bisa dianalisa VLM per segmen (advisory, bukan vonis).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/api.py` | `POST /v1/qc/videos/{id}/segments` (potong N dtk, max 36 segmen, audit); `POST .../analyze` (VLM per segmen max 12, 502 jujur tanpa provider, audit per verdict); `GET .../segmen/{n}/snapshot` (S3/lokal, 404 bila hilang) |
| `kitchen-qc/app/workers/tasks.py` | compliance_job simpan snapshot per segmen (frame tengah, S3 `videos/{job}/segmen-N.jpg` + DB `segmen_n/snapshot`) |
| `frontend/shared/.../SegmentGallery.tsx` | Baru: Video ID + Muat/Potong/Analisa + grid snapshot + feed verdict VLM (lazy, tanpa HLS ganda) |
| `owner/CctvPage` + `medis/App` + `admin/App` | Pasang SegmentGallery (lazy + Suspense) |
| `kitchen-qc/tests/test_segmen_vlm_gallery.py` | Baru: 3 test kontrak |

Tidak diubah: LiveTile/HLS/MJPEG (viewer tetap), skema compliance (kolom JSON fleksibel).

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=... OTEL_SDK_DISABLED=true .venv/bin/python -m pytest \
  kitchen-qc/tests/test_segmen_vlm_gallery.py kitchen-qc/tests/test_dapur_video_digest.py -q -p no:cacheprovider
```
Hasil: 5 passed.

```bash
cd frontend/{owner,dapur} && npx tsc ... | grep -E "CctvPage|SegmentGallery|App.tsx"
```
Hasil: kosong (bersih). Medis/admin error pra-eksis (11 error di pohon bersih, bukan dari sesi ini).

## 4. Keputusan

- **Segmen = potongan N dtk + snapshot, bukan frame mentah.** Alasan: gallery butuh unit yang bisa dibuka + dianalisa satu per satu; snapshot S3 ringan untuk browser.
- **VLM per segmen max 12, snapshot wajib ada.** Alasan: tanpa snapshot = `tanpa_snapshot` jujur (bukan analisa buta); 12 = batas biaya per klik.
- **502 jujur tanpa provider.** Alasan: kontrak P1 — tanpa gateway vision, analisa menolak (bukan dummy PASS).
- **Gallery 1 komponen dipakai 3 peran.** Alasan: pola sama, beda konteks; lazy agar tidak tambah bundle awal.

## 5. Open question

- `Q-VLM-1` — Prompt VLM kini generik F01 (PASS/WARN/FAIL). Butuh prompt khusus dapur (SOP/higiene) atau cukup? Penentu: owner + ahli K3.
- `Q-VLM-2` — Retensi snapshot segmen (ikut video 30 hari atau lebih pendek)? Penentu: owner.
- OPEN-QUESTION kanonis AGENTS.md §8 tidak tersentuh.

## 6. Yang dilewati (wajib bila ada)

- Uji analisa VLM sungguhan tidak dilakukan (butuh provider vision terdaftar + snapshot nyata; test kontrak file-based).
- Snapshot lama (compliance lama tanpa segmen) tidak dimigrasi — gallery hanya untuk video baru.
- Full pytest + verify_docs tidak dijalankan.

## 7. Next step

- [x] Segmen + snapshot + gallery 3 peran + analisa VLM + 5 test
- [ ] Daftarkan provider vision lalu uji analisa sungguhan (Q-VLM-1)
- [ ] Putuskan retensi snapshot (Q-VLM-2)

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Segmen + snapshot + analisa (`api.py` + worker) | `test_segmen_vlm_gallery.py` (3 passed) | Gallery kosong; VLM analisa tanpa bukti gambar |
| Gallery lintas peran | kontrak pasang owner/medis/admin | Owner/medis/admin buta aktivitas dapur per segmen |
