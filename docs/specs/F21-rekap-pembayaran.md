# F21 — Rekap & pembayaran supplier

> **Feature ID** F21 · **Spec** v0.1 · **Spec status** Review · **Impl** BUILD
> **Owner** TBD · **Diperbarui** 2026-11-28 · **Layar** #screen-25 · Admin
> **Endpoint** `POST /v1/invoices/{id}/pay` (idempoten) · **Modul** `app/store.py` (invoice_payments)
> **Test** `test_api_f14_f15_f19_f21.py::test_f21_*` + `test_golden_f12_f30.py::test_golden_f21_*` · **Golden set** `tests/golden/f21_payments.jsonl` (3 invoice × pay 2×)
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & sasaran
Rekap nota per periode + tandai dibayar; bedakan menunggu vs lunas (tanpa payment nyata).

## 2. Cerita pengguna
- Sebagai admin sppg, saya memakai layar #screen-25 agar rekap nota per periode + tandai dibayar.

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- `POST .../pay` tandai dibayar; replay → status sama (idempoten). Tanpa uang nyata (non-goal keras).

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set `tests/golden/f21_payments.jsonl` (3 invoice, pay 2× masing-masing); invoice id diambil via idempotency_key (respons create tanpa id — TODO). Bukti: pytest passed.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
