# F12 — Pendaftaran SPPG

> **Feature ID** F12 · **Spec** v0.1 · **Spec status** Draft · **Impl** BUILD
> **Owner** TBD · **Diperbarui** 2026-11-28 · **Layar** #screen-16 · Admin
> **Endpoint** `POST /v1/sppg` · `GET /v1/sppg/{id}` · `PUT /v1/sppg/{id}` · `DELETE /v1/sppg/{id}` · **Modul** `app/api.py` (master data)
> **Test** `test_16_17` (BUILD baris Master data) + `test_sppg_school_crud_targets` · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & sasaran
Admin mendaftarkan dapur SPPG (nama, alamat, kapasitas/hari) sehingga ada entitas dapur penerima jatah pasok.

## 2. Cerita pengguna
- Sebagai admin sppg, saya memakai layar #screen-16 agar admin mendaftarkan dapur sppg (nama, alamat, kapasitas/hari) sehingga ada entitas dapur penerima jatah pasok..

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- `POST /v1/sppg` · `GET /v1/sppg?` · `GET /v1/sppg/{id}` · `PUT /v1/sppg/{id}` (parsial, tanpa status) · `DELETE /v1/sppg/{id}` (409 `has_schools`/`has_batches` bila masih dipakai).

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set belum; test: `test_16_17` (BUILD baris Master data); bukti demo: `docs/work/evidence/mockup-*.png`.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
