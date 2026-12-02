# Record + digest klip dapur (frontend/dapur tab video) — 2026-12-02

Status: **Selesai** · Pemilik: agen (perintah owner sesi 2026-12-02)
Terkait: `frontend/dapur/src/App.tsx` (tab video) · `GET /v1/qc/videos/{id}/digest` · `compliance_videos/results`

## 1. Tujuan

Integrasikan record + digest ke `frontend/dapur`: rekam klip langsung dari browser (MediaRecorder), unggah ke `/v1/qc/videos`, lalu lihat digest ringkas 1 layar (durasi, status, temuan). Pola record dari VisionTrack `recorder.py` (ffmpeg RTSP) diadaptasi ke browser; digest dari `processor.py` analytics.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/store.py` | Skema `compliance_videos` + `compliance_results` + `save_compliance_video/list_compliance_results` (fungsi hilang di sesi paralel, endpoint 500 tanpa ini) |
| `kitchen-qc/app/api.py` | `GET /v1/qc/videos/{id}/digest`: durasi, status job, temuan (max 10, 200 char), n_hasil, waktu unggah |
| `frontend/dapur/src/api.js` + `api.ts` | `getVideoDigest(id)` (sinkron js/ts) |
| `frontend/dapur/src/App.tsx` | Tab video: Rekam klip (getUserMedia environment) → Stop → Unggah hasil rekaman; tombol Lihat digest (ringkas 1 baris); error izin kamera |
| `kitchen-qc/tests/test_dapur_video_digest.py` | Baru: 2 test kontrak |

Tidak diubah: `uploadVideo/getVideoResult` lama, `recorder.py` VisionTrack (referensi), MediaMTX.

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=... OTEL_SDK_DISABLED=true .venv/bin/python -m pytest \
  kitchen-qc/tests/test_dapur_video_digest.py kitchen-qc/tests/test_cctv_yolo_mediamtx.py -q -p no:cacheprovider
```
Hasil: 6 passed.

```bash
curl /v1/qc/videos/{vid}/digest → 200 {durasi_s, status, temuan, n_hasil}
```
Hasil: 200 via TestClient (vid dibuat langsung di store).

```bash
cd frontend/dapur && npx tsc --noEmit --skipLibCheck --declaration false | grep App.tsx
```
Hasil: kosong (bersih).

## 4. Keputusan

- **MediaRecorder webm di browser, bukan ffmpeg RTSP.** Alasan: dapur rekam dari HP/posisi acak, bukan stream tetap; VisionTrack `recorder.py` untuk CCTV statis tetap jalan terpisah. Format webm diterima backend (`ALLOWED_VIDEO_EXTS` sudah termasuk).
- **Digest = ringkas server, bukan AI baru.** Alasan: temuan dari `compliance_results` (worker tulis) + status job; tanpa hasil = digest kosong jujur, bukan karangan.
- **api.js + api.ts disinkronkan.** Alasan: tsc baca .ts walau App import .js; kontrak ganda wajib sama.

## 5. Open question

- `Q-VID-1` — Worker `compliance_job` belum menulis `compliance_results` (job stub). Digest kini selalu kosong sampai worker diisi. Penentu: owner (isi worker YOLO/APD atau hapus digest?).
- `Q-VID-2` — Batas durasi/ukuran rekaman browser? Backend tolak >MAX_VIDEO_MB/detik; UX belum batasi sebelum rekam. Penentu: owner.
- OPEN-QUESTION kanonis AGENTS.md §8 tidak tersentuh.

## 6. Yang dilewati (wajib bila ada)

- Uji rekam sungguhan di browser tidak dilakukan (MediaRecorder butuh izin kamera + HTTPS; verifikasi via kontrak file + tsc).
- Worker compliance belum diisi (digest kosong, jujur).
- Full pytest + `verify_docs.py` tidak dijalankan.

## 7. Next step

- [x] Rekam + unggah + digest + 6 test hijau + tsc bersih
- [ ] Isi worker compliance_job (Q-VID-1) agar digest ada isinya
- [ ] Uji rekam di HP dapur (Q-VID-2)

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Rekam + digest klip (`App.tsx` dapur + digest endpoint) | `test_dapur_video_digest.py` (2 passed) | Dapur tidak bisa bukti video; digest 404/500 |
| Skema compliance (store) | TestClient digest/result 200 | Upload video 500 (fungsi hilang) |
