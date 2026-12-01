# F14 — Rute pasok SPPG→supplier→sekolah

> **Feature ID** F14 · **Spec** v0.2 · **Spec status** Review · **Impl** BUILD
> **Owner** TBD · **Diperbarui** 2026-12-01 (sinkron AT-11) · **Layar** #screen-18 · Admin
> **Endpoint** `PUT /v1/routes/{sppg_id}` + `GET /v1/routes/{sppg_id}` · **Modul** `app/store.py` (routes)
> **Test** `test_api_f14_f15_f19_f21.py::test_f14_*` + `test_golden_f12_f30.py::test_golden_f14_*` · **Golden set** `tests/golden/f14_routes.jsonl` (5 kasus)
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`
> Ticket: `30-11-26-adopt-tickets/AT-11.md` (skor pemasok aditif + guard asal-usul; metode jarak haversine default). Status tidak berubah.

## 1. Masalah & sasaran
Admin menetapkan peta relasi SPPG→supplier→sekolah; tanpa ini jatah supply hanya janji lisan.

## 2. Cerita pengguna
- Sebagai admin sppg, saya memakai layar #screen-18 agar admin menetapkan peta relasi sppg→supplier→sekolah.

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

- FR-2 (2026-11-30, riset 13 §4, ADR-0014): optimasi rute antar dan jemput ompreng.
  - Given koordinat dapur + sekolah tersimpan dan batch berstatus `dikirim`, When `POST /v1/routes/{sppg_id}/optimize`
    `{tanggal, kendaraan, kapasitas}`, Then setiap sekolah muncul tepat sekali, muatan per trip ≤ kapasitas,
    tiap stop membawa `batch_id`, `tiba`, `batas`, `terlambat`, dan rencana tersimpan (audit +1).
  - Sekolah tanpa koordinat → `tidak_terlayani[].alasan = tanpa_koordinat`; dapur tanpa koordinat → 422 `depot_tanpa_koordinat`.
  - Mode `jemput` memakai batch `dihitung`, muatan = `jumlah_diterima`, tanpa batas jam.
  - Total jarak tidak lebih panjang dari baseline urut-id (`ringkasan.hemat_persen`).
- FR-3: aplikasi Sopir mengurutkan tugas mengikuti rencana (`GET /v1/routes/{sppg_id}/plan`) dan menampilkan
  "Tiba ±HH:MM · batas HH:MM" + peringatan terlambat; tanpa rencana kembali ke urutan prioritas status.

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- `PUT /v1/routes/{sppg_id}` (upsert supplier + sekolah_ids) + `GET` baca balik; 422 `sppg_mismatch` bila body≠path.
- `PUT /v1/locations/{sppg|school}/{ref_id}` `{lat, lon, jam_makan?}` + `GET /v1/locations/{kind}`.
- `POST /v1/routes/{sppg_id}/optimize` (stops dari batch, atau `stops`+`depot` eksplisit) + `GET /v1/routes/{sppg_id}/plan?tanggal&mode`.
- Data demo: `scripts/seed_route_demo.py` (koordinat PERKIRAAN, bukan titik resmi).

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Q-RUTE1: kalibrasi kecepatan/waktu bongkar dari data lapangan; jaringan jalan nyata (OSRM) belum dipakai.
- Q-RUTE2: koordinat resmi sekolah dan jam makan per sekolah belum ada sumbernya.
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set `tests/golden/f14_routes.jsonl` (5 kasus upsert+get, termasuk overwrite supplier); bukti: `DATABASE_URL=...5434 .venv/bin/python -m pytest kitchen-qc/tests/test_golden_f12_f30.py -q` → passed.

- FR-2/FR-3: `test_route_optimizer.py` (10 unit), `test_api_route_optimize.py` (5 API, DB terpisah `mealqc_test`),
  `frontend/sopir/src/flow.test.js` (`rute usulan sistem: ...`).

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
