# F14 — Rute pasok SPPG→supplier→sekolah

> **Feature ID** F14 · **Spec** v0.1 · **Spec status** Review · **Impl** BUILD
> **Owner** TBD · **Diperbarui** 2026-11-28 · **Layar** #screen-18 · Admin
> **Endpoint** `PUT /v1/routes/{sppg_id}` + `GET /v1/routes/{sppg_id}` · **Modul** `app/store.py` (routes)
> **Test** `test_api_f14_f15_f19_f21.py::test_f14_*` + `test_golden_f12_f30.py::test_golden_f14_*` · **Golden set** `tests/golden/f14_routes.jsonl` (5 kasus)
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & sasaran
Admin menetapkan peta relasi SPPG→supplier→sekolah; tanpa ini jatah supply hanya janji lisan.

## 2. Cerita pengguna
- Sebagai admin sppg, saya memakai layar #screen-18 agar admin menetapkan peta relasi sppg→supplier→sekolah.

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- `PUT /v1/routes/{sppg_id}` (upsert supplier + sekolah_ids) + `GET` baca balik; 422 `sppg_mismatch` bila body≠path.

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D4/D12/Q-UX1/D6 bila relevan).

## 9. Verifikasi
- Golden set `tests/golden/f14_routes.jsonl` (5 kasus upsert+get, termasuk overwrite supplier); bukti: `DATABASE_URL=...5434 .venv/bin/python -m pytest kitchen-qc/tests/test_golden_f12_f30.py -q` → passed.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
