# AT-11 Slice 1 (guard + rute) + Slice 2 (kartu bukti + waste) + Slice 3 (gizi foto + evaluator) — 2026-12-01

Status: **Selesai (Slice 1–3; AC-1..AC-25 terverifikasi kecuali flaky baseline)** · Pemilik: agen
Terkait: `30-11-26-adopt-tickets/AT-11.md` · `adopt/mbg-sppg-reference-pack/REPOS.md`

## 0. Ringkasan verifikasi

- **75 test refpack lulus** (`--collect-only` = 75, sesuai tabel Verification tiket):
  16 guard (AC-1..5) + 13 rute (AC-6..9) + 8 kartu (AC-10..12) + 15 waste (AC-13..17)
  + 20 nutrition (AC-18..23) + 3 eval (AC-24).
- **Regresi lama:** 22 lulus, 1 gagal flaky — `test_providers_registry.py::test_create_list_update_delete_provider`
  gagal juga di baseline (stash `edf7397` bersih: 409 `provider_name_exists` +
  `AdminShutdown`), bukan regresi AT-11. `test_route_optimizer.py` (10) + `test_ml_m8_eval.py`
  + `test_api_route_optimize.py` lulus.
- **Guard:** `.venv/bin/python scripts/check_pattern_provenance.py --check` → `exit=0`
  (129 berkas sumber, 624 berkas referensi dipindai).
- **Evaluator:** `.venv/bin/python scripts/eval_evidence_cards.py --stub --check` → exit 0,
  ketiga gate = 0 (`sintetis_dihitung_sebagai_nyata`, `kartu_confidence_tinggi_tanpa_bukti_tak_berlabel`,
  `estimasi_gizi_tanpa_label_estimasi`), galat kuartil = 0.
- **Tracerability (AC-25):** `git diff docs/05-TRACEABILITY.md` = kosong — label F14 BUILD,
  F18 BUILD, F22 BUILD, F28 BUILD (versi SDD berbeda dari rubrik AT-11), F37 FLAG, F40 PARTIAL
  tidak berubah; `python3 scripts/verify_docs.py --fast` → PASS.
- `.venv` symlink di worktree (ke repo utama) dan `30-11-26-adopt-tickets/AT-11.md` salinan
  lokal tidak di-commit (`.gitignore` mengabaikan `.venv/`; tiket bukan bagian Slice 1–3).

## 1. Tujuan

Tulis ulang pola lima reference pack MBG dengan bukti asal-usul yang bisa
diperiksa mesin (register + guard), plus skor jarak pemasok aditif pada
`PUT/GET /v1/routes/{sppg_id}` (AC-6..AC-9). Tanpa kode berlisensi bermasalah.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/ml/route_score.py` (baru) | `score_suppliers()`: haversine (m10) + `skor_jarak = max(0, 1 − jarak/SUPPLIER_MAX_KM)`, null ≠ 0, peringkat (skor menurun, null terakhir, seri `supplier_id`), provider jarak bisa disuntik |
| `kitchen-qc/app/config.py` | `SUPPLIER_MAX_KM` (env, default 50), `PATTERN_REGISTER_PATH` |
| `kitchen-qc/app/store.py` | kolom `routes.suppliers` JSONB (ALTER aditif) + param `suppliers` pada `upsert_route`/`get_route` |
| `kitchen-qc/app/api.py` | `RouteSupplierIn` + `RouteBody.suppliers`; PUT/GET rute tambah `pemasok` berskor; 422 `invalid_coordinates`; DB-down 503 `db_unavailable` |
| `scripts/check_pattern_provenance.py` (baru) | Guard AC-1..AC-5 (register, header terlarang, salinan verbatim ≥ 8 baris, exit 0/1/2) |
| `docs/provenance/pattern-register.json` (baru) | 5 entri `pola_saja` (MBGHub LGPL-3.0 terverifikasi pola saja; project-mbg tidak_terverifikasi) |
| `kitchen-qc/tests/test_refpack_route.py` (baru, 13) | AC-6.9 |
| `kitchen-qc/app/evidence_card.py` (baru) | Kartu bukti bersama (AC-10..12): confidence null ≠ 0, bukti wajib ber-offset, verifikasi selalu belum_diverifikasi |
| `kitchen-qc/app/config.py` | +`CARD_REVIEW_CONFIDENCE` 0.7, `F28_PHOTO_NUTRITION_ENABLED` OFF, `NUTRITION_VISION_MODEL`, `WASTE_PREDICTOR_ID`, `VISION_TIMEOUT_S` 30 |
| `kitchen-qc/app/store.py` | +kolom `waste.sumber_data` (default tidak_diketahui), tabel `nutrition_photo_estimates`, `save_nutrition_estimate()` |
| `kitchen-qc/app/api.py` | `WasteBody.sumber_data` (422 invalid, 409 immutable); `GET .../waste/prediction` (AC-13/14/17, prediktor injeksi, kuartil dari p50); `GET /v1/stats/waste-aggregation` +`per_sumber_data`/`total_nyata` (AC-16); `POST /v1/nutrition/estimate-photo` (AC-18..23, flag OFF 404, estimasi_visual, blur/bukan-makanan, 502/504/413/415/422/503); injeksi `waste_predictor`/`nutrition_vision`/`nutrition_enabled` di `create_app` |
| `scripts/eval_evidence_cards.py` (baru) | Evaluator seed 6 foto + 6 waste (AC-24): exit 0 bila 3 gate = 0 |
| `kitchen-qc/tests/test_refpack_card.py` (baru, 8) | AC-10..12 |
| `kitchen-qc/tests/test_refpack_waste.py` (baru, 15) | AC-13..17 |
| `kitchen-qc/tests/test_refpack_nutrition.py` (baru, 20) | AC-18..23 |
| `kitchen-qc/tests/test_refpack_eval.py` (baru, 3) | AC-24 |

## 3. Bukti

```bash
.venv/bin/python scripts/check_pattern_provenance.py --check; echo "exit=$?"
# OK: 128 berkas sumber, 624 berkas referensi dipindai. exit=0

env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_refpack_guard.py \
    kitchen-qc/tests/test_refpack_route.py kitchen-qc/tests/test_route_optimizer.py \
    kitchen-qc/tests/test_ml_m8_eval.py kitchen-qc/tests/test_api_route_optimize.py \
    -q -p no:xdist --override-ini="addopts=" --no-header
# 47 passed (29 refpack + 18 regresi: test_route_optimizer 10, test_ml_m8_eval, test_api_route_optimize)
```

```bash
# manual: skor known-value (1° lintang = 111,19 km)
cd kitchen-qc && ../.venv/bin/python -c \
  "from app.ml import route_score; print(route_score.score_suppliers((0,0),[{'supplier_id':'A','lat':1,'lon':0}]))"
# [{'supplier_id': 'A', 'jarak_km': 111.19492664455873, 'skor_jarak': 0.0, 'di_luar_radius': True, 'peringkat': 1}]
```

## 4. Keputusan

- Rute lama menyimpan satu `supplier: str` (tanpa koordinat). Sesuai AC-6
  "`supplier_id` dari payload rute", kontrak diperluas aditif: `suppliers[]`
  berkoordinat opsional, `supplier` legasi tetap wajib/diisi. Legacy utuh
  (test `test_refpack_route_missing_coords_null_not_zero` menegaskan).
- Guard mengecualikan `tests/` dari pemindaian header — fixture test wajib
  memuat marker terlarang sebagai data tes (AC-2/AC-3), bukan pelanggaran.
- Worktree `at-11`: `.venv` di-symlink ke venv repo utama (sampai
  `git worktree` selesai tidak memuat untracked `.venv`); `30-11-26-adopt-tickets/`
  disalin sebagai untracked; clone reference-pack di-symlink dari repo utama
  (untracked, tidak masuk git).
- Penomoran: tiket AT-11 memakai F14/F18/F22/F28 versi rubrik
  reference-pack; SDD `docs/05-TRACEABILITY.md` memakai penomoran berbeda —
  tidak diubah (AC-25 terverifikasi kosong di Slice 3).
- Slice 2/3:
  - Kuartil prediction Q1–Q4 dihitung dari `p50` persen sisa (AC-14), terpisah dari
    pemaknaan kolom Q1–Q4 waste SDD (rasio porsi) — keduanya coexist.
  - `sumber_data` rekaman default `tidak_diketahui` (bukan `nyata`); `PUT` waste
    dengan `sumber_data` null mempertahankan nilai tersimpan (anti-kenaikan sintetis→nyata).
  - Estimasi gizi disimpan hanya di `nutrition_photo_estimates`, tidak ke tabel menu/TKPI;
    respons tidak memuat field `akg`/`tkpi`/`status` (AC-20/23).
  - Model/prediktor via injeksi constructor `create_app` (dependency override), bukan env produksi;
    tanpa model: waste 200 `model_belum_terdaftar`, nutrition 502 `vision_model_not_registered`
    (tanpa fallback).

## 5. Open question

- `Q-AT11-1` — `SUPPLIER_MAX_KM=50` sementara (owner, AC-8); PostGIS hanya
  bila ekstensi ada (default haversine; konfirmasi).
- `Q-AT11-2` — Sumber koordinat asal SPPG kini tabel `locations(kind=sppg)`
  (`PUT /v1/locations/sppg/{id}`); bila tak ada → semua null `asal_tidak_ada` (AC-7).
- `Q-AT11-3` — Definisi kuartil Q1–Q4 tiket memakai kuartil persen sisa;
  SDD `waste` memakai Q1–Q4 per kolom porsi — Slice 2 harus menyelaraskan
  tanpa mengubah makna SDD (pelajaran §6).

## 6. Yang dilewati

- Slice 2 (kartu bukti + waste, AC-10..AC-17) dan Slice 3 (gizi foto + evaluator,
  AC-18..AC-25) — **selesai** di file ini (§0, §2, §3).
- `test_providers_registry.py::test_create_list_update_delete_provider`
  gagal di baseline tanpa perubahan saya (409 `provider_name_exists` +
  `AdminShutdown`, flaky env) — bukan regresi AT-11; tercatat di §0.
- PostGIS/geography tidak dipakai (bukan pengganti haversine default).
- Model GBM, dataset nyata, provider vision terdaftar, DPA/retensi foto, gate akurasi
  owner — Blocked untuk kenaikan status (stub untuk pembangunan, sesuai tiket).

## 7. Next step

- [x] Slice 2: pembangun kartu bukti bersama + `GET /v1/batches/{id}/waste/prediction`
      + `sumber_data`/`aggregation` (AC-10..AC-17) — `test_refpack_card.py`,
      `test_refpack_waste.py` (23 test)
- [x] Slice 3: `POST /v1/nutrition/estimate-photo` di balik
      `F28_PHOTO_NUTRITION_ENABLED` OFF (AC-18..AC-24) + `scripts/eval_evidence_cards.py` (23 test)
- [x] `python3 scripts/verify_docs.py --fast` PASS + diff `05-TRACEABILITY.md` kosong (AC-25)
- [ ] PR `feat/at-11-refpack-guards` → main; Blokir kenaikan status: model/dataset/provider
      (pemilik: owner)

## 8. Dampak bila rusak

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Guard asal-usul | `test_refpack_guard.py::test_refpack_header_scan_detects_lgpl`, `test_refpack_copy_scan_detects_verbatim_block`, `test_refpack_guard_zero_files_scanned_exit_2` | Kode LGPL/AGPL atau salinan referensi lolos ke repo, atau guard tak berjalan dianggap "aman". Risiko hukum. |
| F14 rute (skor pemasok) | `test_refpack_route.py::test_refpack_route_score_formula`, `test_refpack_route_missing_coords_null_not_zero`, `test_refpack_route_db_down_503` | Pemasok tanpa koordinat tampil sebagai terdekat; rute rapuh saat DB mati. |
| Kartu bukti | `test_refpack_card.py::test_refpack_card_high_confidence_no_bukti_needs_review`, `test_refpack_card_confidence_null_vs_zero` | Keputusan tanpa dasar tampil auto-approve, atau confidence tak diketahui terbaca 0. |
| F18/F22 waste | `test_refpack_waste.py::test_refpack_waste_sumber_data_real_vs_synthetic`, `test_refpack_waste_sintetis_cannot_become_nyata_409`, `test_refpack_waste_aggregation_nyata_excludes_others` | Data sintetis tampil sebagai nyata; agregasi tanpa data tampil 0. |
| F28 gizi foto | `test_refpack_nutrition.py::test_refpack_nutrition_basis_estimasi_visual`, `test_refpack_nutrition_not_written_to_menu_tables`, `test_refpack_nutrition_no_silent_fallback` | Estimasi visual dibaca sebagai nilai TKPI/AKG; estimasi dari model lain tanpa sepengetahuan, atau foto terkirim tanpa flag. |
| Evaluator | `test_refpack_eval.py::test_refpack_eval_counts_silent_errors` | Kegagalan senyap tak terhitung dan gate palsu hijau. |
| Regresi m10 | `test_route_optimizer.py`, `test_api_route_optimize.py` | Urutan rute berubah diam-diam oleh skor aditif. |
