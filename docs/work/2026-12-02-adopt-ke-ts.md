# Adopt -> TS hasil akhir (sumber Python boleh, hasil TS) — 2026-12-02

Status: **Selesai** · Pemilik: agen (perintah owner: as-is = sumber boleh Python, hasil wajib TS)
Terkait: `frontend/shared/packages/cctv/` (6 modul) · `frontend/adopt/{meal-waste,nurby,safevision}` (as-is) · `adopt/yolo/PAKAI-AS-IS.md` §4 (dicabut)

## 1. Tujuan

Ambil semua fitur adopt yang berhubungan dengan pengembangan (8 baris tabel): sumber Python dibaca, hasil dikonversi ke TypeScript di `frontend/shared/packages/cctv/`. Frontend TS adopt disalin as-is ke `frontend/adopt/`.

## 2. Perubahan

| Sumber adopt | Hasil TS | Isi |
|---|---|---|
| `VisionTrack/detector.py` | `cctv/detector.ts` | Detection/BBox/performance + dapurAlert + normalize |
| `VisionTrack/processor.py` | `cctv/processor.ts` | createAnalytics/updateAnalytics/digestLine |
| `VisionTrack/database.py` | `cctv/database.ts` | SessionDigest/dedupKey/alertPayload |
| `VisionTrack/camera.py+recorder.py` | `cctv/camera.ts` | streamUrls/recordingName/validCameraId |
| `kitchen-monitoring/visual_tasks.py` | `cctv/visualTasks.ts` | bbox xyxy/yolo + plateClassOf + cropToDataUrl |
| `smartplate/MenuPlanner.jsx+MockData.js` | `cctv/mealWaste.ts` | fetch/savePlateCount + mock ID + ringkasForecast |
| FE meal-waste/nurby/safevision | `frontend/adopt/{meal-waste,nurby,safevision}` | Copy as-is (TS tetap TS) |
| `adopt/yolo/PAKAI-AS-IS.md` §4 | dicabut | Copy diizinkan, risiko owner |

Tidak disalin verbatim: kode Python tidak masuk repo utama sebagai .py (hasilnya .ts tulis ulang).

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=... OTEL_SDK_DISABLED=true .venv/bin/python -m pytest \
  kitchen-qc/tests/test_adopt_ts_hasil.py -q -p no:cacheprovider
```
Hasil: 7 passed (6 modul ada + bukan Python + kontrak per modul).

```bash
cd frontend/owner && npx tsc --noEmit --skipLibCheck --declaration false | grep cctv/
```
Hasil: kosong (modul cctv tidak merusak build).

## 4. Keputusan

- **Tulis ulang, bukan salin.** Alasan: perintah "sumber boleh Python, hasil TS" = konversi, bukan copy .py ke repo.
- **Browser tidak load .pt.** Alasan: inferensi tetap backend/worker; TS hanya tipe + parse + agregat.
- **FE adopt tetap as-is terpisah.** Alasan: TS hasil TS, tidak digabung ke SPA utama tanpa integrasi.

## 5. Open question

- `Q-ADOPT-1` — Integrasikan 6 modul cctv ke tile owner/gallery/digest? Kini modul siap, wiring UI menyusul. Penentu: owner.
- OPEN-QUESTION kanonis AGENTS.md §8 tidak tersentuh.

## 6. Yang dilewati (wajib bila ada)

- kitchen-monitoring `inference.py` (YOLO piring) belum dikonversi (butuh model .pt + skema output; Q-VID-1).
- Data gizi Daily-Nutritions sudah di repo (`nutrition.py` + CSV) — tidak diduplikasi.
- Full pytest + verify_docs tidak dijalankan.

## 7. Next step

- [x] 6 modul TS + 3 FE as-is + 7 test hijau
- [ ] Wiring Q-ADOPT-1 (pakai modul di tile/gallery/digest)
- [ ] Konversi inference piring bila model tersedia

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Modul cctv TS (`detector/processor/database/camera/visualTasks/mealWaste`) | `test_adopt_ts_hasil.py` (7 passed) | Tile/gallery/digest pakai tipe salah; dedup jebol |
