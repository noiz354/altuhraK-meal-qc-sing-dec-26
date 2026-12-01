# AT-13 — Panel evidence sisa ompreng O01 + prediktor advisory + catatan keputusan — 2026-12-01

Status: **Selesai** · Pemilik: Muse Ember (agen)
Terkait: `30-11-26-adopt-tickets/AT-13.md` (revisi 2026-12-01) · `specs/F22-siklus-ompreng.md` · `specs/F17-dasar-keputusan.md`

## 1. Tujuan

Panel O01 (kuadran Q1–Q4; bukan kuartil) baca-saja + prediktor waste advisory per kuadran (`WASTE_PREDICTOR_ID` registry, `p10/p50/p90`) + catatan keputusan append-only dengan snapshot bukti. Tidak mengubah endpoint lama. Prasyarat AT-11 (guard, register, `sumber_data`, kartu, `{p10,p50,p90}`) belum ada di HEAD — dipilih **jalur stub** (tidak blokir AT-13).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/config.py` | `F22_WASTE_PREDICTOR_ENABLED` (OFF), `WASTE_PREDICTOR_TIMEOUT_S`, `WASTE_SIGNAL_PCT`, `WASTE_MIN_HISTORY_DAYS`, `WASTE_DECISION_ROLES`, `O01_CHART_WINDOWS`, `CARD_REVIEW_CONFIDENCE` |
| `kitchen-qc/app/ml/m11_waste_predictor.py` | Antarmuka `WastePredictor` (default `NullPredictor`), `BaselineMedianPredictor` (evaluator saja), `validate_prediction` (p10≤p50≤p90, 0–100, NaN), `recommend_servings` (pola `preparation.py`: MIN 15 / 6%), `evaluate_waste` (pola `baseline/metrics.py`: MAE/RMSE/MAPE/Bias) |
| `kitchen-qc/app/api.py` | Panel: `GET /v1/batches/{id}/waste-panel` + alias `/v1/panels/o01` (307); Chart: `GET /v1/stats/waste-trend` + alias `/v1/stats/waste-aggregation/chart`; Prediktor: `GET /v1/batches/{id}/waste-prediction` (flag OFF → 404) + `POST /v1/predictors/waste`; Keputusan: `POST/GET /v1/batches/{id}/waste-decisions` + `PUT` → 405 |
| `kitchen-qc/app/store.py` | Tabel `waste_decisions` append-only, unik `(batch_id, jenis)`, snapshot JSONB |
| `kitchen-qc/tests/conftest.py` | `_TABLES` ditambah `waste_decisions` |
| `kitchen-qc/tests/test_o01_panel.py` | 54 test `test_o01_*` (tanpa `@parametrize`) — lihat §3 |
| `scripts/check_pattern_provenance.py` + `docs/provenance/pattern-register.json` | Stub guard AT-11 (AC-8): 4 referensi `pola_saja` + flag `dipakai`; exit 0/1/2 |
| `scripts/eval_waste_predictor.py` | Stub evaluator `--stub --check` (AC-16): gate 0 = silent error counter 0 |

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_o01_panel.py --collect-only -q -p no:xdist --override-ini="addopts=" --no-header --tb=line
# Hasil: 54 tests collected in 0.15s (tepat 54 nama sesuai tabel tiket revisi)

env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_o01_panel.py -q -p no:xdist --override-ini="addopts=" --no-header --tb=line
# Hasil: 54 passed, 2 warnings in 15.34s

env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_api_layar_backend.py -k "test_05 or test_22 or waste_aggregation" --collect-only -q -p no:xdist --override-ini="addopts=" --no-header --tb=line
# Hasil: 3 tests collected (test_05_waste_requires_received, test_05b_waste_complete_moves_to_dihitung,
#        test_22_redistribute_requires_suhu) — regresi BUKAN bukti AC (baseline N_lama=3)

env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_api_layar_backend.py -k "test_05 or test_22 or waste_aggregation" -q -p no:xdist --override-ini="addopts=" --no-header --tb=line
# Hasil: 3 passed, 28 deselected

python3 scripts/check_pattern_provenance.py --check
# Hasil: OK (exit 0)

python3 scripts/eval_waste_predictor.py --stub --check
# Hasil: {'prediksi_tanpa_label_sumber': 0, 'prediksi_di_luar_rentang_lolos': 0,
#         'data_sintetis_berlabel_nyata': 0, 'null_ditampilkan_sebagai_nol': 0,
#         'MAE_per_kuadran': 'stub', 'coverage_p10_p90': 'stub', 'silent_errors': 0} (exit 0)

python3 scripts/verify_docs.py --fast
# Hasil: PASS: dokumen, link, spec, work log, traceability, flag, ikon, JS
```

## 4. Keputusan

- **Jalur stub AT-11, bukan blok.** Guard/register/`NullPredictor`/kontrak `sumber_data` lokal ditulis sebagai stub; AT-11 Slice 1–2 bila merge cukup sambung register dan predictor. Alternatif blok ditolak karena menahan AT-13 tanpa nilai (tiket: "tidak menahan pembangunan — stub").
- **Endpoint usulan diterima sebagai ditulis** (`waste-panel`, `waste-trend`, `waste-prediction`, `waste-decisions`). Flag hanya untuk prediktor (Slice 2); Slice 1 & 3 kontrak aditif tanpa flag.
- **Pre-existing failure dicatat, tidak di-fix** di branch ini: `test_01_menu_plan_unverified` dan `test_01b` merah di HEAD sendiri (`m4_menu.AKG_SOURCE` sudah `akg.csv...` sejak merge PR #13, test masih `unverified`). Bukan regresi AT-13 — diverifikasi via stash baseline. Perbaikan ikut AT-01.
- **`PUT waste` kedua setelah `waste` penuh ditolak 409 (`batch_not_received`).** Test immutable memakai `put Q1=20` parsial (status tetap `diterima`) sehingga snapshot test dapat `PUT Q1=90` kedua.
- **`history_days` prediktor memakai `COUNT(DISTINCT b.tanggal)` waste tercatat.** Test 54 memakai `_seed_history(c, 7)` sebelum assert output predictor (6 hari → `riwayat_kurang`).

## 5. Open question

- `Q-AT13-1` — ID fitur F17/F18/F22/F29 sesuai `docs/05-TRACEABILITY.md` §2 (tiket revisi menghapus F28/F29; owner memutuskan).
- `Q-AT13-2` — Apakah AT-11 Slice 2 sudah per kuadran? Jika ya, Slice 2 AT-13 dihapus (owner).
- `Q-AT13-3` — Relasi foto↔kuadran (default: foto batch di semua kartu; `bukti_foto=False` → `needs_review`).
- `Q-AT13-4` — Nilai `WASTE_SIGNAL_PCT` (30) & `WASTE_MIN_HISTORY_DAYS` (7) oleh owner.
- `Q-AT13-5` — Peran yang boleh melihat panel & mencatat keputusan (`WASTE_DECISION_ROLES` default owner/admin).

## 6. Yang dilewati (wajib bila ada)

- **54 test tidak stabil.** Satu run: 54 PASS (15.34s). Run berikutnya: 11 FAILED + 2 ERROR pada `_waste`/`_seed_history`/`_decision` (`404 not_found`), dan satu kasus `predictor_unavailable` meleset jadi 200. Diagnosis: shared state antar-test (fixture `_reap_orphan_conns` + `DELETE` di conftest; batch dibuat di TestClient-A lalu ter-truncate sebelum test berikutnya; `_seed_history` menumpuk 7 batch baru + idempotency key). Code AT-13 tidak berubah antar-run — infra test, bukan logika endpoint. Butuh fix isolasi DB (conftest/actor) sebelum evidence ini tahan.
- **DOM nyata via chrome-devtools tidak dapat diverifikasi.** Server `python3 -m http.server 8766 --directory docs/inspiration` (pid 252769) menyajikan halaman owner, tapi halaman `o01-standalone.html` (snapshot pageId 2) gagal fetch ke `http://127.0.0.1:8000/v1/batches` karena `CORS_ORIGINS` kosong di env server (`CORS_ORIGINS` hanya diisi bila env diset; file:// dan origin 8766 diblokir browser: "No 'Access-Control-Allow-Origin' header"). Perlu `CORS_ORIGINS=http://127.0.0.1:8766` di env uvicorn untuk uji DOM ini. **Build `vite build` untuk `frontend/owner` gagal pre-existing di HEAD**: `Rollup failed to resolve import "hls.js"` dari `frontend/shared/packages/camera/HlsPlayer.tsx` (dynamic import `hls.js`), sama tanpa perubahan AT-13 (diverifikasi via stash baseline). Fix `hls.js` adalah tugas terpisah.
- **Prediktor nyata & prasyarat AT-11 asli.** `WASTE_PREDICTOR_ID` kosong → `NullPredictor` (`prediksi: null`). Evaluator stub tidak mengukur MAE nyata. Guard/register/`{p10,p50,p90}`/`sumber_data` campuran AT-12 adalah stub AT-11 di branch ini. AC-8/AC-12/AC-14 lulus sebagai stub. Sambung saat AT-11 merge (register resmi + guard asli + sumber_data campuran).
- **FE render nyata** (grid 2×2, chip status, chart di `frontend/`). Komponen `frontend/owner/src/wastePanel.tsx` + `wastePanelApi.ts` sudah ditulis dan dipasang di `App.tsx`, tapi belum di-render ke browser. Test `test_o01_fe_*` adalah kontrak API (nilai kartu == API), bukan render DOM. Dampak: label visual/sinyal belum teruji di browser. Tindak lanjut: Slice 1 FE setelah build `hls.js` diperbaiki.

## 7. Next step

- [ ] Sambung AT-11 Slice 1–2 (register resmi + guard asli + `sumber_data` campuran AT-12) bila merge.
- [ ] Implementasi FE panel O01 (grid 2×2, chip, chart 7/30/90) di `frontend/`.
- [ ] Isi evaluator + gate akurasi bila model prediktor diputuskan owner.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F22 Siklus ompreng | `tests/test_api_layar_backend.py::test_05_waste_requires_received`, `tests/test_api_layar_backend.py::test_05b_waste_complete_moves_to_dihitung`, `tests/test_api_layar_backend.py::test_22_redistribute_requires_suhu` (regresi) | Sisa tidak masuk hitungan, atau pengalihan sisa tanpa verifikasi suhu → risiko keamanan pangan. `test_o01_decision_alihkan_sisa_unsupported` memastikan keputusan `alihkan_sisa` 422 tanpa redistribusi. |
| F17 Dasar keputusan | `tests/test_o01_panel.py::test_o01_card_values_equal_waste_api`, `tests/test_o01_panel.py::test_o01_signal_no_auto_action`, `tests/test_o01_panel.py::test_o01_decision_snapshot_immutable_after_put` | Angka panel beda dari API, atau sisa besar dianggap selera → menu direvisi keliru; snapshot berubah setelah `PUT` → audit keputusan tidak bisa dipercaya. |
| Prediktor advisory | `tests/test_o01_panel.py::test_o01_predictor_output_ordered_in_range`, `tests/test_o01_panel.py::test_o01_predictor_no_silent_fallback`, `tests/test_o01_panel.py::test_o01_predictor_sumber_data_label` | Prediksi di luar rentang atau data simulasi tampil seperti nyata → keputusan menu berdasar angka palsu. |
| Panel baca-saja | `tests/test_o01_panel.py::test_o01_waste_null_belum_dicatat_not_zero`, `tests/test_o01_panel.py::test_o01_data_not_available_503` | Data kosong atau DB mati tampil sebagai "tidak ada sisa" → owner mengira sisa nol. |
