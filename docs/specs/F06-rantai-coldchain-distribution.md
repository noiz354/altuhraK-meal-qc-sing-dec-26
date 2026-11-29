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

## 3. Fungsional & Acceptance Criteria
- FR-1: `POST /webhooks/sensors` — body JSON `{"device_id":"S-001","suhu_c":10.2,"ts":1731730000}`, header wajib `X-Signature: sha256=<hex(hmac_sha256(secret, raw_body)))>` dan `X-Timestamp` (P3).
  - Given signature valid & `ts` dalam 300 detik, When POST, Then **202** `{"status":"accepted"}` dan 1 baris `cold_chain_events`.
  - Given signature salah / header hilang, Then **401** `{"error":"invalid_signature"}` — nol baris tersimpan.
  - Given `ts` selisih > 300 detik, Then **401** `{"error":"replay"}` — nol baris tersimpan.
- FR-2: Deteksi pelanggaran suhu: status box `dingin` (batas atas **8°C**) atau `hangat` (batas bawah **60°C**); pelanggaran bertahan **≥ 15 menit berturut** → alert severity **HIGH** ke driver + kepala SPPG (webhook P3) dalam **≤ 2 menit** setelah menit ke-15.
  - Given 5 pembacaan 10°C selama 16 menit (device S-001), Then tepat **1** alert `{"severity":"HIGH","device_id":"S-001","duration_min":16}` terkirim; pembacaan berikutnya normal → alert `recovered` terkirim ≤ 5 menit.
- FR-3: Proof of Delivery: `POST /v1/deliveries` (foto + GPS + `sekolah_id`) → cocokkan geofence **100 meter** dari koordinat sekolah (D6): dalam geofence → `delivered:true`; di luar → `delivered:false, needs_review:true` (kode 200).
- FR-4: Uji HMAC mandiri: `POST /v1/webhook-tools/verify` (isi body + signature + secret) → `{"valid":true|false}` untuk kalibrasi perangkat sensor (200).

## 4. Data Model
`cold_chain_events(id, device_id, suhu_c numeric, ts timestamptz, received_at)` · `temp_alerts(id, device_id, severity, duration_min, sent_at, recovered_at null)` · `deliveries(id, sekolah_id, foto_uri, gps point, geofence_ok bool, needs_review bool, delivered_at)`

## 5. Antarmuka
- `POST /webhooks/sensors` (202/401) · `POST /v1/deliveries` (201) · `POST /v1/webhook-tools/verify` (200) · `GET /v1/deliveries?sekolah_id=&date=`.

## 6. Pemetaan provider gateway (ADR-0010)
Cloud Compute + Load Balancer (endpoint webhook publik) · Managed PostgreSQL (PostGIS point untuk geofence) · Object Storage (foto PoD).

## 7. Non-Goals
- Firmware/IoT sensor sendiri (menerima webhook pihak ketiga saja). Rute optimasi kurir. Penagihan.

## 8. Open Question
- `D6` format integrasi dinas/BGN (global). `OPEN-QUESTION (D12)` (baru): batas suhu spesifik per jenis muatan (dingin 8°C / hangat 60°C asumsi umum HACCP; perlu konfirmasi ahli keamanan pangan SPPG) — jangan dianggap lulus tanpa konfirmasi.

## 9. Verifikasi
Uji HMAC: 10 body → 3 signature salah (401), 2 replay (401), 5 valid (202, jumlah baris = 5). Simulasi deret suhu 16 menit → tepat 1 alert HIGH ≤ 2 menit. Uji geofence: GPS 50 m (delivered), GPS 300 m (needs_review).

## 10. Pecahan Tugas
- [ ] Verifier HMAC-SHA256 + cek replay 300 dtk (unit test 10 kasus)
- [ ] Ingest telemetri + jendela deteksi 15 menit + kirim alert (webhook P3)
- [ ] Proof of Delivery foto+GPS + geofence 100 m
- [ ] Endpoint alat uji HMAC untuk vendor sensor
- [ ] Uji end-to-end deret suhu + geofence
