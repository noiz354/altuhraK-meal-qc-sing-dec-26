# F15 — Jadwal kirim mingguan

> **Feature ID** F15 · **Spec** v0.1 · **Spec status** Review · **Impl** BUILD
> **Owner** TBD · **Diperbarui** 2026-11-28 · **Layar** #screen-19 · Admin
> **Endpoint** `PUT /v1/schedules/{sppg_id}/{tanggal}` + `GET /v1/schedules/{sppg_id}?from&to` · **Modul** `app/store.py` (schedules)
> **Test** `test_api_f14_f15_f19_f21.py::test_f15_*` + `test_golden_f12_f30.py::test_golden_f15_*` · **Golden set** `tests/golden/f15_schedules.jsonl` (5 kasus)
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & sasaran
Admin menjadwalkan menu baseline + porsi per hari 1 minggu; tanpa jadwal, layar Terima tidak punya pangkal.

## 2. Cerita pengguna
- Sebagai admin sppg, saya memakai layar #screen-19 agar admin menjadwalkan menu baseline + porsi per hari 1 minggu.

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- `PUT` upsert per tanggal + `GET` rentang from/to; 422 `schedule_mismatch` bila body≠path.

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set `tests/golden/f15_schedules.jsonl` (5 kasus; isolasi sppg unik per test anti-bocor DB shared); bukti: pytest passed.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
