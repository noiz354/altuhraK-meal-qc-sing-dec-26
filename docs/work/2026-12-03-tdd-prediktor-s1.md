# TDD perbaikan prediktor S1 — 2026-12-03

Status: **S1 selesai (GREEN); S2–S5 belum** · Pemilik: agen
Terkait: `kitchen-qc/tests/test_predictor_fix.py` · `kitchen-qc/app/api.py:5024-5033`

Skill dipakai: `tdd` (red → green, satu slice) + `fastapi` (kontrak endpoint).
Seam (disetujui user): HTTP publik via TestClient, pola `test_o01_panel.py`.

## 1. Tujuan

Perbaiki label menyesatkan `riwayat_kurang` saat ID terisi tapi objek prediktor None
(temuan doubt-driven Klaim 2): tukar urutan cek agar objek-None selalu
`prediktor_belum_terdaftar` sebelum cek histori.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/tests/test_predictor_fix.py` (baru) | `test_predfix_s1_id_tanpa_objek_histori_kurang_tetap_belum_terdaftar`: flag hidup + ID `label-tanpa-objek` + histori 0 hari → ekspektasi `prediktor_belum_terdaftar` |
| `kitchen-qc/app/api.py` (waste_prediction 5008) | Tukar urutan: cek objek-None (`not ID and None` → null; `None` → null) sebelum cek `days < MIN_HISTORY_DAYS` |

## 3. Bukti

```bash
# RED (sebelum fix):
env ENV=LOCAL DATABASE_URL=... .venv/bin/python -m pytest kitchen-qc/tests/test_predictor_fix.py -vv --tb=long -p no:cacheprovider
# FAILED ::test_predfix_s1... - AssertionError: {... 'alasan_prediksi_null': 'riwayat_kurang' ...} assert 'riwayat_kurang' == 'prediktor_belum_terdaftar'

# GREEN (sesudah fix):
env ENV=LOCAL DATABASE_URL=... .venv/bin/python -m pytest kitchen-qc/tests/test_predictor_fix.py -vv --tb=long -p no:cacheprovider
# test_predfix_s1... PASSED [100%] | 1 passed
```

Regresi: `test_o01_panel.py` 53 passed + 2 failed (`provenance_guard_exit_codes`,
`decision_no_update_delete_405`) — **pre-existing**, terbukti via `git stash` (gagal juga
tanpa perubahan ini). Bukan regresi S1. Memory: `mem_mx7sn7s4_657c2521f1f1`.

## 4. Keputusan

- Satu slice S1 selesai; implementasi minimal (tukar 2 blok cek, tanpa ubah kontrak lain).
- S2–S5 (spasi truthy, Q1-parsial, history kosong, NullPredictor di 1638) menunggu slice berikut.

## 5. Open question

- Lanjut S2 sekarang atau tunda? Dampak: tanpa S2, `"   "` tetap lolos truthy.

## 6. Yang dilewati (wajib bila ada)

- Slice S2–S5: belum dikerjakan (satu slice per siklus, sesuai skill tdd) — bukan diklaim selesai.
- Full suite backend (200 test): tidak dijalankan — hanya file terkait (predictor_fix + o01_panel).

## 7. Next step

- [ ] Slice S2 (test merah `"   "` → fix duplikat config strip)
- [ ] Slice S3–S5 menyusul

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Prediksi waste F22 (`GET /v1/batches/{id}/waste-prediction`) | `test_predictor_fix.py::test_predfix_s1_id_tanpa_objek_histori_kurang_tetap_belum_terdaftar` | Label `riwayat_kurang` menyesatkan saat prediktor belum ada → owner mengira model terdaftar; mitigasi: test merah→hijau di §3 |
