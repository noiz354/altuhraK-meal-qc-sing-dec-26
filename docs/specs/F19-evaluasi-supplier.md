# F19 — Daftar & evaluasi supplier

> **Feature ID** F19 · **Spec** v0.2 · **Spec status** Review · **Impl** BUILD
> **Owner** TBD · **Diperbarui** 2026-12-01 (sinkron AT-12) · **Layar** #screen-23 · Admin
> **Endpoint** `POST /v1/suppliers/{id}/evals` + `GET ...` · **Modul** `app/store.py` (`suppliers` + `supplier_evals`, migrasi `0008-suppliers-and-alert-siswa.sql`)
> **Test** `test_api_f14_f15_f19_f21.py::test_f19_*` + `test_golden_f12_f30.py::test_golden_f19_*` · **Golden set** `tests/golden/f19_supplier_evals.jsonl` (5 kasus enum)
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`
> Ticket: `30-11-26-adopt-tickets/AT-12.md` (skor XGBoost learning-to-rank sebagai observasi, bukan vonis; `basis: observasi`; `insufficient_data` untuk data < ambang). Status tidak berubah.

## 1. Masalah & sasaran
Daftar supplier + evaluasi berbasis bukti (bersih/tidak), non performance based.

## 2. Cerita pengguna
- Sebagai admin sppg, saya memakai layar #screen-23 agar daftar supplier + evaluasi berbasis bukti (bersih/tidak), non performance based..

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- `POST` hasil enum bersih|perlu_dicek|tidak_layak (422 bila di luar enum — observasi, bukan vonis) + `GET` riwayat DESC.
- Entitas master `suppliers` (migrasi 0008, 2026-12-02): `supplier_id` kini punya baris master (`nama`, `sppg_id`, `kontak`, `aktif`).
  `POST` eval untuk `supplier_id` yang belum terdaftar **mendaftarkannya otomatis** (eval pertama tetap diterima, tanpa endpoint pendaftaran terpisah).
  `GET .../evals` untuk `supplier_id` yang belum pernah terdaftar → **404 `{"detail":"supplier_not_found"}`** (sebelumnya 200 `items:[]`).
  Bentuk `supplier_id` salah → **422 `{"detail":"invalid_id"}`**.

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set `tests/golden/f19_supplier_evals.jsonl` (5 kasus: 3 valid + 2 invalid-422); bukti: pytest passed.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
