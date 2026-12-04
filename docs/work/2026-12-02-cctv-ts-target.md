# 6 modul cctv TS terpasang ke frontend yang tepat — 2026-12-02

Status: **Selesai** · Pemilik: agen (perintah owner: carikan target frontend/* sesuai kebutuhan)
Terkait: `frontend/shared/packages/cctv/` (6 modul) · owner `CctvPage` · dapur `App` + `DapurLiveCctv`

## 1. Tujuan

Pasangkan 6 modul TS hasil konversi ke layar yang membutuhkan (bukan menganggur di shared).

## 2. Perubahan

| Modul | Target | Pakai |
|---|---|---|
| `detector.ts` | `owner/CctvPage` | normalizeDetection + dapurAlert untuk alert YOLO |
| `camera.ts` | `owner/CctvPage` + `dapur/DapurLiveCctv` | streamUrls RTSP/HLS/WHEP + validCameraId |
| `processor.ts` | `dapur/App` tab video | digestLine + updateAnalytics untuk output klasifikasi |
| `visualTasks.ts` | `dapur/App` tab video | plateClassOf untuk label Q + bbox util |
| `mealWaste.ts` | `dapur/App` tab video | ringkasForecast ctx + mock ID |
| `database.ts` | `dapur/DapurLiveCctv` | alertPayload + dedupKey (kontrak CCTV-04) |

Tidak diubah: sekolah/sopir/admin/medis/public (tidak butuh CCTV); LiveTile/HlsPlayer tetap (viewer, bukan logika).

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=... OTEL_SDK_DISABLED=true .venv/bin/python -m pytest \
  kitchen-qc/tests/test_cctv_ts_terpasang.py kitchen-qc/tests/test_adopt_ts_hasil.py -q -p no:cacheprovider
```
Hasil: 11 passed.

```bash
cd frontend/{owner,dapur} && npx tsc --noEmit --skipLibCheck --declaration false | grep -E "Cctv|DapurLive|api.ts"
```
Hasil: kosong (bersih).

## 4. Keputusan

- **Owner = monitoring + alert; dapur = rekam + klasifikasi + live sendiri.** Alasan: owner lihat semua kamera (dashboard), dapur kelola kameranya (tile) + rekam klip (video). Sekolah/sopir tidak butuh stream.
- **LiveTile tidak diganti.** Alasan: viewer HLS/MJPEG sudah benar; 6 modul = logika (normalize/agregat/validasi), bukan player baru.

## 5. Open question

- OPEN-QUESTION kanonis AGENTS.md §8 tidak tersentuh.

## 6. Yang dilewati (wajib bila ada)

- Admin/medis tidak dipasang tile (butuh sidak/insiden? Q-ADOPT-1 lanjutan).
- Full pytest + verify_docs tidak dijalankan.

## 7. Next step

- [x] 6 modul terpasang + 11 test + tsc bersih
- [ ] Tile admin/medis bila dibutuhkan

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Modul cctv di owner/dapur | `test_cctv_ts_terpasang.py` (4 passed) | Import menganggur; alert tanpa normalize; kamera tanpa validasi |
