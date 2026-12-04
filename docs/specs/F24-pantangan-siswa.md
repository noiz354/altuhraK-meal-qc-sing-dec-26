# F24 — Pantangan siswa (tanpa nama)

> **Feature ID** F24 · **Spec** v0.1 · **Spec status** Draft · **Impl** BUILD
> **Owner** TBD · **Diperbarui** 2026-11-28 · **Layar** #screen-08 · Sekolah
> **Endpoint** `POST /v1/pantangan` · agregat per sekolah di `GET /v1/schools/{id}/diet-summary` · **Modul** `app/api.py` (master data)
> **Test** `test_08` + `test_sppg_school_crud_targets` · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & sasaran
siswa_ref (A7F2) + kategori; tanpa field nama (P4).

## 2. Cerita pengguna
- Sebagai guru / operator, saya memakai layar #screen-08 agar siswa_ref (a7f2) + kategori.

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
`pantangan(id, siswa_ref, kategori, school_id NULL, created_at)` — `school_id` aditif via migrasi `0002` (NULL = data lama); agregat `WHERE school_id=%s GROUP BY kategori` di `diet-summary`. Tanpa nama (P4).

## 5. Antarmuka
- `POST /v1/pantangan` + agregat per sekolah `GET /v1/schools/{id}/diet-summary` (`pantangan_tercatat`, `selisih_vs_target`, `warning`, `gate`).

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set belum; test: `test_08` (BUILD baris Master data); bukti demo: `docs/work/evidence/mockup-*.png`.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
