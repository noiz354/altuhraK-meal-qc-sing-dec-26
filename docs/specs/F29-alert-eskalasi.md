# F29 — Alert + eskalasi ACK

> **Feature ID** F29 · **Spec** v0.1 · **Spec status** Draft · **Impl** PARTIAL
> **Owner** TBD · **Diperbarui** 2026-11-28 · **Layar** #screen-14 · Lintas
> **Endpoint** `POST /v1/batches/{batch_id}/incidents` + `.../{incident_id}/ack` + `POST /v1/webhooks/coldchain` · **Modul** `app/api.py` + outbox
> **Test** `test_api_layar_backend.py` sebagian · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & sasaran
Banner CRITICAL + stepper 3 langkah + countdown Q-UX1 + konfirmasi hentikan eskalasi.

## 2. Cerita pengguna
- Sebagai petugas→kepala→dinas, saya memakai layar #screen-14 agar banner critical + stepper 3 langkah + countdown q-ux1 + konfirmasi hentikan eskalasi..

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- `POST /v1/batches/{batch_id}/incidents` + `.../{incident_id}/ack` + `POST /v1/webhooks/coldchain` (bila `—` berarti belum ada endpoint: state lokal mockup saja).

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D4/D12/Q-UX1/D6 bila relevan).

## 9. Verifikasi
- Golden set belum; test: `test_api_layar_backend.py` sebagian; bukti demo: `docs/work/evidence/mockup-*.png`.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
