# F18 — Pengalihan porsi berlebih

> **Feature ID** F18 · **Spec** v0.2 · **Spec status** Draft · **Impl** BUILD
> **Owner** TBD · **Diperbarui** 2026-12-01 (sinkron AT-11) · **Layar** #screen-22 · Owner/SPPG
> **Endpoint** `POST /v1/batches/{batch_id}/redistribute` + `PUT /v1/batches/{id}/waste` (AT-11, `sumber_data`) + `GET /v1/stats/waste-aggregation` (aggregasi terpisah per sumber) · **Modul** `app/api.py`
> **Test** `test_22` (BUILD baris Batch) · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`
> Ticket: `30-11-26-adopt-tickets/AT-11.md` (skor kemantauan waste, kuartil Q1–Q4, pemisahan `sumber_data` nyata|sintetis). Status tidak berubah.

## 1. Masalah & sasaran
Sisa berlebih dialihkan ke sekolah/food bank dengan verifikasi suhu+fisik (I5: bukan otomatis layak donasi).

## 2. Cerita pengguna
- Sebagai owner / sppg, saya memakai layar #screen-22 agar sisa berlebih dialihkan ke sekolah/food bank dengan verifikasi suhu+fisik (i5: bukan otomatis layak donasi)..

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- `POST /v1/batches/{batch_id}/redistribute` (bila `—` berarti belum ada endpoint: state lokal mockup saja).

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set belum; test: `test_22` (BUILD baris Batch); bukti demo: `docs/work/evidence/mockup-*.png`.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
