# F06 SPEC — Rantai Dingin & Distribusi Tracker (Webhook HMAC)

> **Feature ID** F06 · **Spec** v0.2 · **Spec status** Draft · **Impl status** PARTIAL
> **Owner** TBD · **Diperbarui** 2026-11-27 · **Layar** X01
> **Endpoint** `POST /v1/webhooks/*` (target) · **Modul** `app/ml/m7_coldchain.py` + `security.py`
> **Test** `test_ml_m7_coldchain`, `test_security` · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & Sasaran
Distribusi makanan SPPG dari dapur ke sekolah rawan pelanggaran suhu (rantai dingin / makanan hangat) dan penerimaan tanpa bukti. Fitur ini menerima telemetri sensor suhu via webhook HMAC, mendeteksi pelanggaran suhu berkelanjutan, memverifikasi proof-of-delivery (foto + GPS), dan memicu remediasi otomatis.

## 2. Cerita Pengguna
- Sebagai driver, saya menerima alert saat suhu box melewati batas > 15 menit.
- Sebagai dinas, saya punya bukti foto + GPS tiap pengiriman ke sekolah.

## 3. Fungsional & Acceptance Criteria (ringkas; detail di AT-03 + AT-05)

**Prinsip AT-03:** tentukan ambang sebagai konfigurasi 3-status (`belum_diputuskan`/`sementara`/`diputuskan`), bukan untuk menebak nilai. Pelanggaran = suhu > batas selama ≥ durasi minimal (dirujuk ke `waktu_pembacaan`). Explainable = (a) suhu puncak + waktu, (b) kurva per `event_id`, (c) sumber per titik, (d) `alasan` dari template.

- FR-0 (incident explainable, AT-03): incident memuat `suhu_puncak`+waktu, kurva per `event_id`, `sumber`+`alasan` template, `status` (`berlangsung`/`pulih`), dan `suhu_ambang: null` sampai ambang diputuskan. Jumlah incident sama sebelum/sesudah replay/duplikat; DB mati saat tulis → 503 dan tidak ada data parsial; outbox atomik.
- FR-0b (control-room, AT-05): prioritas leksikografis (severity, eskalasi, dampak, umur; `incident_id` pemutus) di `GET /v1/incidents`; ack `POST /v1/incidents/{id}/ack`; panel X01 `GET /v1/coldchain/panel` dengan `ringkasan` server (`semua_normal` hanya bila ambang aktif + semua unit ada pembacaan baru + tidak ada incident aktif + data segar). Eskalasi: 1 tingkat per tenggat X menit (default 15), tenggat di DB, update kondisional, outbox `eskalasi`; kanal push/SMS tiket terpisah.
- FR-1: `POST /v1/webhooks/coldchain` (P3, `X-Signature` + `X-Timestamp` di `security.py`). Tanda tangan salah/timestamp di luar ±300 dtk → 401; payload rusak → 422; DB tidak tersedia → 503. Replay valid dalam jendela → idempotent (bukan ditolak sebagai replay).
  - Given signature valid & `ts` dalam 300 detik, When POST, Then **202** `{"status":"accepted"}` dan 1 baris `cold_chain_events`.
  - Given signature salah / header hilang, Then **401** `{"error":"invalid_signature"}` — nol baris tersimpan.
  - Given `ts` selisih > 300 detik, Then **401** `{"error":"replay"}` — nol baris tersimpan.
- FR-2: Deteksi pelanggaran suhu: status box `dingin` (batas atas **8°C**) atau `hangat` (batas bawah **60°C**); pelanggaran bertahan **≥ 15 menit berturut** → alert severity **HIGH** ke driver + kepala SPPG (webhook P3) dalam **≤ 2 menit** setelah menit ke-15.
  - Given 5 pembacaan 10°C selama 16 menit (device S-001), Then tepat **1** alert `{"severity":"HIGH","device_id":"S-001","duration_min":16}` terkirim; pembacaan berikutnya normal → alert `recovered` terkirim ≤ 5 menit.
- FR-3: Proof of Delivery: `POST /v1/deliveries` (foto + GPS + `sekolah_id`) → cocokkan geofence **100 meter** dari koordinat sekolah (D6): dalam geofence → `delivered:true`; di luar → `delivered:false, needs_review:true` (kode 200).
- FR-4: Uji HMAC mandiri: `POST /v1/webhook-tools/verify` (isi body + signature + secret) → `{"valid":true|false}` untuk kalibrasi perangkat sensor (200).

## 4. Data Model
`cold_chain_events(id, device_id, suhu_c numeric, ts timestamptz, received_at)` · `temp_alerts(id, device_id, severity, duration_min, sent_at, recovered_at null)` · `deliveries(id, sekolah_id, foto_uri, gps point, geofence_ok bool, needs_review bool, delivered_at)` · AT-05: `coldchain_incidents(...)` + `coldchain_units(...)` (lihat F29 §4).

## 5. Antarmuka
- `POST /v1/webhooks/coldchain` (202/401/422/503) · `GET /v1/incidents?kelompok=aktif|riwayat` · `POST /v1/incidents/{id}/ack` · `GET /v1/coldchain/panel` (panel X01 owner `frontend/owner` Control-room).

## 6. Pemetaan provider gateway (ADR-0010)
Cloud Compute + Load Balancer (endpoint webhook publik) · Managed PostgreSQL (PostGIS point untuk geofence) · Object Storage (foto PoD).

## 7. Non-Goals
- Firmware/IoT sensor sendiri (menerima webhook pihak ketiga saja). Rute optimasi kurir. Penagihan.

## 8. Open Question
- `D6` format integrasi dinas/BGN (global). `OPEN-QUESTION (D12)` (baru): batas suhu spesifik per jenis muatan (dingin 8°C / hangat 60°C asumsi umum HACCP; perlu konfirmasi ahli keamanan pangan SPPG) — jangan dianggap lulus tanpa konfirmasi.

## 9. Verifikasi
Uji HMAC: 10 body → 3 signature salah (401), 2 replay (401), 5 valid (202, jumlah baris = 5). Simulasi deret suhu 16 menit → tepat 1 alert HIGH ≤ 2 menit. Uji geofence: GPS 50 m (delivered), GPS 300 m (needs_review). AT-05: `test_controlroom_*` (35 test) untuk prioritas/eskalasi/ack/panel; `status` F06 tetap PARTIAL sampai D12.

## 10. Pecahan Tugas
- [ ] Verifier HMAC-SHA256 + cek replay 300 dtk (unit test 10 kasus)
- [ ] Ingest telemetri + jendela deteksi 15 menit + kirim alert (webhook P3)
- [ ] Proof of Delivery foto+GPS + geofence 100 m
- [ ] Endpoint alat uji HMAC untuk vendor sensor
- [ ] Uji end-to-end deret suhu + geofence
