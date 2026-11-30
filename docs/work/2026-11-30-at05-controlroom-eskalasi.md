# AT-05 — Control-room eskalasi cold-chain (F06+F29) — 2026-11-30

Status: **Selesai (BE+FE, 3 slice)** · Pemilik: agen
Terkait: `30-11-26-adopt-tickets/AT-05.md` · `docs/specs/F06-rantai-coldchain-distribution.md` ·
`docs/specs/F29-alert-eskalasi.md` · `docs/05-TRACEABILITY.md` · `docs/api/openapi.yaml`

## 1. Tujuan

Port logika prioritas + eskalasi + ack + panel dari `adopt/clinic-cold-chain/`
(control-room: ranking prioritas, alert queue, ack, eskalasi bertingkat, audit)
ke `kitchen-qc/` untuk F06 Cold chain + F29 Alert eskalasi, di atas incident AT-03.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/coldchain/prioritas.py` | Fungsi murni Slice 1: kunci leksikografis (severity, eskalasi, dampak, umur, incident_id), pita severity ilustrasi AT-05, alasan prioritas template, kelompok aktif/riwayat |
| `kitchen-qc/app/coldchain/eskalasi.py` | Fungsi murni Slice 2: config 3-status, X menit/severity, 1 tingkat per eksekusi, label penerima/jadwal |
| `kitchen-qc/app/store.py` | Tabel aditif `coldchain_incidents` + `coldchain_units` (tabel `incidents` lama tidak diubah) |
| `kitchen-qc/app/coldchain/store.py` | Akses DB: create/list/get, ack kondisional + audit atomic, job eskalasi + outbox `eskalasi`, panel (ringkasan server) |
| `kitchen-qc/app/config.py` | `COLDCHAIN_AMBANG_STATUS`, `COLDCHAIN_ESKALASI_STATUS`, `COLDCHAIN_ACK_ROLES` (3-status, kosong = belum_diputuskan) |
| `kitchen-qc/app/api.py` | `GET /v1/incidents?kelompok=aktif|riwayat`, `POST /v1/incidents/{id}/ack` (200/401/403/404/409/503), `GET /v1/coldchain/panel` (503 pesan operasional) |
| `kitchen-qc/app/workers/tasks.py` + `settings.py` | `escalation_job` + `escalation_cron` (ARQ, unique, 1 tingkat per run) |
| `kitchen-qc/tests/conftest.py` | Tambah 2 tabel AT-05 ke truncate fixture |
| `frontend/owner/src/App.tsx` + `api.ts`/`api.js` | Panel X01 Control-room: 4 kelompok, ack tanpa optimistik, banner usang 30 dtk, polling 15 dtk |
| `docs/05-TRACEABILITY.md` + `docs/api/openapi.yaml` | Baris F29 diperbarui (status tetap PARTIAL); 3 path baru di OpenAPI |

Referensi adaptasi: `adopt/clinic-cold-chain/backend/simulation.py::priority_key`
(slack asc, jarak desc, id) + `storage.py::escalate_due` (level<2, satu langkah per
tenggat, `INSERT OR IGNORE` outbox per level) + `main.py` `/api/alerts` +
`/acknowledge` + frontend `coldchain.html` (alert queue + priority table).
Yang tidak diport: simulasi feeder/klinik, XGBoost/thermal forecast, SMS demo.

## 3. Bukti

Baseline sebelum perubahan (2026-11-30):
`pytest kitchen-qc/tests -q` → `2 failed, 334 passed, 1 skipped`
(`test_api_at01_akg::test_menu_plan_with_akg_status`, `test_ui_i18n_contracts`
em-dash dapur/api.js). Kedua kegagalan itu sudah ada sebelum AT-05.

Test baru (35, semua lulus serial `-x`):

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_controlroom_api.py -q -x
# 17 passed
```

Per-file (serial, tanpa `-x` kadang flaky karena race koneksi bawaan repo di
`conftest._reap_orphan_conns`; bukan regresi AT-05 — file lama yang sama
juga kena bila dijalankan bersamaan):

| File | Hasil |
|---|---|
| `test_controlroom_prioritas.py` | 5 passed |
| `test_controlroom_eskalasi.py` | 5 passed |
| `test_controlroom_api.py` | 17 passed (serial -x) |
| `test_controlroom_fe.py` | 7 passed |
| `test_controlroom_job.py` | 1 passed |
| `test_ml_m7_coldchain.py` + `test_security.py` + `test_config_escalation.py` | 15 passed |
| `test_store.py` + `test_api_layar_pola.py` | 9 passed |
| `test_api_layar_backend.py` (per-file) | 31 passed |

FE: `npx vite build` di `frontend/owner` → `✓ built in 1.62s`.

Regresi penuh `pytest kitchen-qc/tests -q` tidak dijadikan bukti angka tunggal
karena flakiness koneksi bawaan repo; sebagai gantinya tiap file yang disentuh
dijelaskan per-file di atas.

## 4. Keputusan

- AT-03 belum ada tabel incident cold-chain di repo, jadi AT-05 membawa tabel
  aditif `coldchain_incidents` sendiri (AT-03 tetap disebut prasyarat konseptual;
  tidak ada jalur incident kedua).
- Endpoint batch lama `POST /v1/batches/{id}/incidents` + `/ack` tidak diubah;
  endpoint AT-05 adalah path baru (`/v1/incidents`, `/v1/incidents/{id}/ack`,
  `/v1/coldchain/panel`).
- X menit per severity default 15 untuk semua (usulan AT-05: tinggi 15; rendah/
  sedang Open Question — disamakan agar tidak terlupakan).
- Dampak = 1 batch (data porsi belum ada; konfirmasi di AT-05).
- Peran ack default `owner,admin,pengawas,kadapur` via `COLDCHAIN_ACK_ROLES`.
- LICENSE `adopt/clinic-cold-chain/`: tidak ada berkas LICENSE (cek 2026-11-30);
  yang diport hanya logika prioritas, bukan kode disalin verbatim.

## 5. Open question

- `D12` — ambang/eskalasi final menunggu BPOM/BGN; status F06/F29 tetap PARTIAL.
- X untuk severity rendah/sedang; penerima per tingkat; apakah skor berbobot
  menggantikan leksikografis — semua terbuka di AT-05.
- `COLDCHAIN_AMBANG_STATUS`/`COLDCHAIN_ESKALASI_STATUS` default `belum_diputuskan`;
  panel menerbitkan `pemantauan_nonaktif`, bukan "Semua normal".

## 6. Yang dilewati

- Kanal push/SMS — tiket terpisah; AT-05 hanya status + outbox `eskalasi`.
- Riwayat di UI — hanya API `kelompok=riwayat`.
- Edit konfigurasi eskalasi/ambang oleh admin — out of scope.
- Penyesuaian urutan prioritas manual — out of scope.
- Uji FE browser (Playwright/klik) — belum ada; kontrak FE diuji lewat
  `test_controlroom_fe.py` (isi sumber) + `vite build`.
- Flakiness koneksi `conftest._reap_orphan_conns` (AdminShutdown/connection lost
  saat banyak file bersamaan) — bawaan repo, tidak diperbaiki di tiket ini;
  dicatat untuk tindak lanjut.
- Regresi penuh satu proses `pytest kitchen-qc/tests -q` sebagai satu angka —
  tidak dipakai sebagai bukti karena flakiness di atas; bukti per-file di §3.

## 7. Next step

- [ ] Putuskan X + peran per tingkat (D12 / tiket lanjutan).
- [ ] Kanal pengiriman eskalasi (push/SMS, tiket terpisah).
- [ ] Perbaiki flakiness koneksi conftest (tutup `app.state.conn` per test).
- [ ] AT-03: satukan tabel incident dengan skema `coldchain_incidents`.

## 9. Sinkronisasi dokumen 2026-11-30 (tugas "update semua dokumen")

| Dokumen | Pembaruan |
|---|---|
| `01-PRODUCT-SPEC.md` | Tabel F06/F29 tidak diubah (F32 tetap FLAG terpisah, bukan rubric cold-chain) |
| `02-DOMAIN-SPEC.md` | `INCIDENT` diperluas ke `coldchain_incidents`; status implementasi diperbaiki (SIGNAL/DECISION belum ada; INCIDENT AT-05 ada) |
| `03-ARCHITECTURE-SPEC.md` | Baris `app/coldchain/`; endpoint AT-05 = implemented; webhook F06 = implemented; jumlah path OpenAPI 18→21 |
| `04-UX-SPEC.md` | X01 PARTIAL (panel owner ada); Q-UX1 = X default 15 mnt, final menunggu D12 |
| `design-system/01-FITUR-DAN-LAYAR.md` | §X01: panel control-room + AC AT-05; tabel cakupan X01 = PARTIAL |
| `design-system/wireframes.html` + `mockup.html` | Catatan X01 diselaraskan ke implementasi (panel owner, outbox `eskalasi`) |
| `specs/F06` + `specs/F29` | Header/endpoint/test/data-model mengikuti AT-03 + AT-05 yang ada di kode |
| `05-TRACEABILITY.md` §2 | Baris F06 diperbarui ke endpoint AT-05; F29 sudah benar; status tetap PARTIAL |
| `api/openapi.yaml` | 3 path AT-05 (sudah masuk di HEAD; diverifikasi ulang) |

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F29 Alert eskalasi (prioritas) | `test_controlroom_prioritas.py::test_controlroom_priority_order_matches_expected` | Incident paling berbahaya tidak di atas daftar; pengawas menangani yang salah lebih dulu |
| F29 Alert eskalasi (timer) | `test_controlroom_api.py::test_controlroom_escalation_after_timeout` | Eskalasi berhenti atau ganda: makanan rusak tanpa tindakan, atau penerima dibanjiri |
| F29 Alert eskalasi (ack dan audit) | `test_controlroom_api.py::test_controlroom_ack_recorded_in_audit` | Ack hilang/ganda; rantai tanggung jawab putus |
| F06 Cold chain (panel) | `test_controlroom_api.py::test_controlroom_panel_all_normal_requires_conditions` | Panel hijau padahal sensor mati/ambang kosong/data usang; rantai dingin putus tanpa ada yang tahu |
| F06 Cold chain (pulih) | `test_controlroom_prioritas.py::test_controlroom_recovered_unacked_stays_active` | Incident pulih hilang tanpa ditinjau padahal makanan sudah terpapar |
| F29 (job) | `test_controlroom_job.py::test_controlroom_job_delay_banner` | Job mati tanpa terlihat; pengawas mengira eskalasi berjalan |
| F06/F29 (akses) | `test_controlroom_api.py::test_controlroom_ack_unauthorized_forbidden_not_found` | Pihak tak berhak meng-ack dan menghentikan eskalasi |
