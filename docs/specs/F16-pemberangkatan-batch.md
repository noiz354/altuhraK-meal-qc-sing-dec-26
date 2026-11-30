# F16 — Pemberangkatan batch

> **Feature ID** F16 · **Spec** v0.1 · **Spec status** Draft · **Impl** BUILD
> **Owner** TBD · **Diperbarui** 2026-11-28 · **Layar** #screen-20 · Kru SPPG
> **Endpoint** `POST /v1/batches` + `POST /v1/batches/{batch_id}/transitions` · **Modul** `app/api.py` + `app/api_layar/` (BatchStateMachine)
> **Test** `test_04_20` (BUILD baris Batch) · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & sasaran
Kru memberangkatkan batch siap-kirim→dikirim; event pertama ke audit, awal siklus ompreng.

## 2. Cerita pengguna
- Sebagai kru sppg, saya memakai layar #screen-20 agar kru memberangkatkan batch siap-kirim→dikirim.

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- `POST /v1/batches` + `POST /v1/batches/{batch_id}/transitions` (bila `—` berarti belum ada endpoint: state lokal mockup saja).

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set belum; test: `test_04_20` (BUILD baris Batch); bukti demo: `docs/work/evidence/mockup-*.png`.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
