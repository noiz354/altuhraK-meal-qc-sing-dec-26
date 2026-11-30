# Optimasi rute antar & jemput ompreng (riset 13 §4) — 2026-11-30

Status: **Selesai (belum di-commit)** · Pemilik: agen (sesi Azhar) · Branch: `feat/optimasi-rute`
Terkait: `specs/F14-rute-pasok.md` FR-2/FR-3 · `adr/0014-optimasi-rute-murni-python.md` · riset 13 §4, §9.6

## 1. Tujuan

Sopir mendapat urutan stop dari solver (riset 13 §4), bukan urutan prioritas status saja:
kapasitas kendaraan, batas jam makan, jemput ompreng, perkiraan jam tiba, dan peringatan terlambat.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/ml/m10_route.py` | baru: solver Clarke-Wright savings + 2-opt, haversine × faktor jalan, trip kedua saat armada kurang, baseline urut-id |
| `kitchen-qc/app/store.py` | tabel `locations`, `route_plans`; fungsi upsert/get lokasi, batch per status, simpan/ambil rencana (+audit `route_plan_saved`) |
| `kitchen-qc/app/config.py` | `ROUTE_DEADLINE_DEFAULT`, `ROUTE_START_DEFAULT`, `ROUTE_PICKUP_START_DEFAULT`, `ROUTE_SPEED_KMH`, `ROUTE_ROAD_FACTOR` |
| `kitchen-qc/app/api.py` | `PUT/GET /v1/locations/{kind}`, `POST /v1/routes/{sppg_id}/optimize`, `GET /v1/routes/{sppg_id}/plan` |
| `kitchen-qc/tests/test_route_optimizer.py` | baru, 10 test unit solver |
| `kitchen-qc/tests/test_api_route_optimize.py` | baru, 5 test API |
| `kitchen-qc/tests/conftest.py` | `locations`, `route_plans` ikut dibersihkan per test |
| `frontend/sopir/src/{flow,api,App,lang}.js(x)`, `index.css` | `planIndex`, urutan tugas ikut rute, "Tiba ±HH:MM · batas HH:MM", peringatan terlambat, banner sumber urutan, EN/ID |
| `frontend/sopir/src/flow.test.js` | test `rute usulan sistem: ...` |
| `scripts/seed_route_demo.py` | baru: koordinat PERKIRAAN 1 dapur + 5 sekolah, opsi `--optimize` |
| `docs/api/openapi.yaml` + `docs/api/bruno/` | 4 endpoint baru; Bruno dibangkitkan ulang (`gen_bruno.py` juga menambah file untuk endpoint lama yang belum punya `.bru`) |
| `docs/specs/F14-rute-pasok.md`, `docs/05-TRACEABILITY.md`, `docs/adr/0014-*.md` | FR-2/FR-3, endpoint, test, Q-RUTE1/2 |

## 3. Bukti

```bash
# pytest di mesin ini menggantung saat autoload plugin; matikan autoload. DB terpisah karena conftest menghapus tabel.
export PYTEST_DISABLE_PLUGIN_AUTOLOAD=1
DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5434/mealqc_test VALKEY_DB=9 \
  .venv/Scripts/python.exe -m pytest kitchen-qc/tests/test_route_optimizer.py kitchen-qc/tests/test_api_route_optimize.py -q -p no:cacheprovider -W ignore
```
Hasil: `15 passed in 83.83s`.

```bash
PYTHONUTF8=1 .venv/Scripts/python.exe -m pytest kitchen-qc/tests/test_ui_i18n_contracts.py kitchen-qc/tests/test_prototype_contracts.py -q --noconftest --rootdir kitchen-qc -o pythonpath=. -W ignore
```
Hasil: `68 passed in 2.90s`.

```bash
cd frontend/sopir && node --test src/flow.test.js      # tests 10, pass 10, fail 0
python scripts/sync_pwa_shared.py --check             # sinkron
python scripts/seed_route_demo.py --api http://127.0.0.1:8022 --optimize --tanggal 2026-12-01
```
Hasil seed (5 sekolah, 2 kendaraan, kapasitas 300): `total_jarak_km 26.81`, baseline `35.6`, `hemat_persen 24.7`,
`terlambat 0`, `armada_kurang true` (kendaraan 1 kembali lalu trip ke-2). Uji 8 sekolah langsung ke solver: 39.79 km vs 54.62 km (27,1%).

Browser (Sopir PWA :5177, backend :8022): urutan kartu = rute (SDN Cibubur 03 → SMPN 147 → MI Al-Hikmah → SDN Kalisari 01 → SDN Ciracas 07),
"Tiba ±06:03 · batas 11:00", banner rute tampil EN dan ID. Dengan `berangkat 11:20` → `terlambat 4` dan kartu menampilkan
"Berisiko terlambat" merah. Rencana dikembalikan ke 06:00 setelahnya.

`check_api_contract.py --spec --drift --bru`: 9 FAIL, semuanya endpoint lama yang belum ditandai `implemented`
(mis. `/v1/settings/{key}`, `/v1/siswa/*`); tidak ada FAIL untuk endpoint rute/lokasi.

## 4. Keputusan

- Solver murni Python, bukan OR-Tools/PyVRP: tanpa dependensi baru (AGENTS.md §3), antarmuka sempit agar bisa ditukar (ADR-0014).
- Koordinat di tabel terpisah `locations` memakai id yang sama dengan `batches`, supaya tidak mengubah tabel `schools`/`sppg`.
- Sopir: status yang bisa dikerjakan tetap lebih dulu; di dalam status yang sama, urutan rute (kendaraan → trip → urutan).
  Tanpa rencana, kembali ke urutan prioritas lama. Rencana dimuat untuk setiap pasangan SPPG+tanggal di tugas aktif (maks. 5).
- Hasil berlabel advisory: dispatcher dan sopir tetap memutuskan.

## 5. Open question

- `Q-RUTE1` — kecepatan 25 km/j, faktor jalan 1,3, bongkar 10 menit belum dikalibrasi; perlu data GPS/bukti terima sopir. Dampak: jam tiba bisa meleset.
- `Q-RUTE2` — koordinat resmi sekolah dan jam makan per sekolah belum ada sumbernya; seed hanya perkiraan.
- `Q-RUTE3` — sopir belum tahu kendaraan mana miliknya; daftar menampilkan semua kendaraan berurutan. Perlu penugasan sopir↔kendaraan.

## 6. Yang dilewati (wajib bila ada)

- Layar dispatcher (owner) untuk menjalankan optimasi belum dibuat; saat ini lewat API/`seed_route_demo.py`.
- Jaringan jalan nyata (OSRM/peta) dan lalu lintas jam sibuk tidak dipakai; jarak hanya garis lurus × 1,3.
- Geofence 100 m terhadap koordinat sekolah belum disambungkan ke tabel `locations` (sopir masih "dicek setelah koordinat sekolah tersedia").
- Banner "Belum ada rute" tampil sekejap saat memuat sebelum rencana datang.
- `verify_docs.py` penuh (pytest semua + mermaid) tidak dijalankan: pytest penuh menghapus DB dev dan sangat lambat di mesin ini; hanya `--fast`.
- Test F14 lama yang disebut traceability (`test_api_f14_f15_f19_f21.py`, `test_golden_f12_f30.py`) tidak ada di checkout ini; drift lama, tidak diperbaiki di sini.

## 7. Next step

- [ ] Layar dispatcher di owner: input kendaraan/kapasitas → optimasi → peta/daftar rute.
- [ ] Sambungkan geofence sopir ke `GET /v1/locations/school`.
- [ ] Penugasan sopir ↔ kendaraan agar sopir hanya melihat rutenya sendiri.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F14 solver rute | `test_route_optimizer.py::test_every_stop_served_once_and_capacity_respected` | sekolah terlewat atau kendaraan kelebihan muatan |
| F14 solver rute | `test_route_optimizer.py::test_late_arrival_is_flagged` | sopir tidak diperingatkan makanan terlambat dari jam makan |
| F14 solver rute | `test_route_optimizer.py::test_optimised_not_longer_than_naive_baseline` | rute usulan lebih jauh dari urutan biasa, BBM boros |
| F14 API optimasi | `test_api_route_optimize.py::test_optimize_from_batches_saves_plan_and_links_batches` | sopir tidak mendapat rencana / kartu tidak terhubung ke batch |
| F14 API optimasi | `test_api_route_optimize.py::test_school_without_coordinates_is_reported` | sekolah tanpa koordinat hilang diam-diam dari rute |
| F14 jemput ompreng | `test_api_route_optimize.py::test_pickup_mode_uses_counted_batches_without_deadline` | rute jemput memakai batch salah atau jumlah ompreng salah |
| Sopir urutan rute | `frontend/sopir/src/flow.test.js` › `rute usulan sistem: urutan stop mengikuti rencana, antar sebelum jemput, sisanya urut id` | urutan kartu sopir tidak sesuai rute, nomor stop salah |
| Sopir EN/ID | `test_ui_i18n_contracts.py` (68 test bersama `test_prototype_contracts.py`) | teks rute tidak diterjemahkan |
