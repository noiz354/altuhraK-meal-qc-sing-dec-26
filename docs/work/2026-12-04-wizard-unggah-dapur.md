# Work log — 2026-12-04 — Wizard unggah dapur (shadcn, batch wajib, +kiriman baru)

## Tujuan
- Hilangkan kebingungan "bingung apa yang harus dipencet" (screenshot): tidak ada
  penanda langkah, tombol kirim terlihat sama sebelum/sesudah estimasi.
- Batch wajib (ADR-0006: bukti tanpa batch tidak bisa diaudit) — sebelumnya default
  "tanpa kaitan batch" membuat triase per-batch kosong.
- Jelaskan guna estimasi manusia (ground truth anti-bias, pembanding AI).
- `Alert` info vs error (flow-errors): blur/resolusi = advisory, bukan blokir.
- Bonus: label "Data simulasi MBG-2026-11-27-A" (hardcoded mati) → data live;
  ID hantu `MBG-2026-1201-0042` di tab Lacak dibuang; dialog "+ Kiriman baru".

## Perubahan
- Backend `kitchen-qc/app/api.py` (`inspection_estimate`): tolak `batch_id` kosong
  → 422 `batch_required` (validasi FK tetap hanya bila terisi).
- Test `kitchen-qc/tests/test_api_d01.py`: baru
  `test_estimate_rejects_empty_batch` (2 bentuk: string kosong + field hilang);
  `test_estimate_saves_human_band` diperbaiki (dulu `batch_id: "b-1"` hantu —
  sekarang pakai `store.create_batch` sungguhan, karena FK menolak hantu).
- `frontend/dapur/src/api.ts`: baru `createBatch()` (POST /v1/batches).
- `frontend/dapur/src/components/HumanEstimateInput.tsx`: shadcn `Button`/`Input`,
  prop `batchId` + `saved`, tombol nonaktif tanpa batch, pesan 422
  `batch_required` → "Pilih kiriman dulu…", kalimat guna estimasi, state
  "✓ tersimpan" setelah 201.
- `frontend/dapur/src/App.tsx`: bingkai `Card` (Header/Content/Footer),
  `step` 1/2, `bisaLanjut`/`bisaKirim`, tombol × + `Dialog` konfirmasi reset,
  `Dialog` kirim (ganti div mentah), `Alert` info (advisory) vs destructive
  (blokir), `Select` wajib tanpa opsi hantu, dialog "+ Kiriman baru"
  (sekolah+tanggal+porsi → reload → auto-pilih), tab Lacak pakai batch terpilih.

## Perintah + hasil eksak
- Merah: `pytest test_api_d01.py::test_estimate_rejects_empty_batch` → `1 failed`
  (201, harusnya 422).
- Hijau: `pytest test_api_d01.py test_at08_vlm_advisory.py test_vlm_deepseek.py`
  → **20 passed**.
- `cd frontend/dapur && npm run typecheck` → 0 error `src/` (error lama hanya
  `shared/packages`, masalah tsconfig, bukan PR ini).
- `npm run build` → ✓ 3.48s.
- `check_primitive_css` → PASS 215, pagu tidak naik.

## Keputusan
- Foto boleh dipilih duluan (user); yang dikunci hanya tombol kirim.
- Stepper: maju bersyarat (`bisaLanjut`/`bisaKirim`), mundur bebas (← Kembali),
  × ke awal + konfirmasi bila `adaProgres`.
- SPPG kiriman baru hardcoded `SPPG-01` (satu dapur); tanggal default hari ini.

## Dampak bila rusak
| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Estimasi wajib batch (`inspection_estimate`) | `test_api_d01.py` (9 test) | estimasi yatim → triase per-batch kosong |
| Wizard langkah + tombol terkunci | typecheck + build dapur | kru bingung / kirim tanpa batch |
| Dialog + kiriman baru | build + `createBatch` manual | kru tidak bisa buat kiriman tanpa owner |
