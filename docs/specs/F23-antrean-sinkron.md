# F23 — Antrean sinkron offline

> **Feature ID** F23 · **Spec** v0.2 · **Spec status** Draft · **Impl** PARTIAL
> **Owner** TBD · **Diperbarui** 2026-11-30 (sinkron AT-09) · **Layar** #screen-07 · Sekolah
> **Endpoint** `POST /v1/batches/{batch_id}/evidence` + antrean lokal · **Modul** `app/api_layar/` + IndexedDB/localStorage
> **Test** pola offline (tanpa test khusus) · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`
> Ticket: `30-11-26-adopt-tickets/AT-09.md` (Idempotency-Key + sanitizer XSS; flag reuse `voice_note`/`incident_clip`/`live_monitor`)

## 1. Masalah & sasaran
Unggahan idempoten saat offline; chip MENUNGGU SINKRON; retry 2× backoff 2/6 dtk.

## 2. Cerita pengguna
- Sebagai guru / operator, saya memakai layar #screen-07 agar unggahan idempoten saat offline.

## 3. Fungsional & acceptance criteria

**Dipisah dari AT-09 (Idempotency-Key + XSS; detail di AT-09 § Acceptance Criteria):**

- `POST` retry dengan Idempotency-Key sama → 1 record (bukan 2). Key sama dengan payload berbeda → 409/422 (bukan overwrite). Outbox penuh → DLQ + pesan "antrian penuh, data diantre".

- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- `POST /v1/batches/{batch_id}/evidence` + antrean lokal (bila `—` berarti belum ada endpoint: state lokal mockup saja).

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set belum; test: pola offline (tanpa test khusus); bukti demo: `docs/work/evidence/mockup-*.png`.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
