# F13 — Pendaftaran sekolah

> **Feature ID** F13 · **Spec** v0.2 · **Spec status** Draft · **Impl** BUILD
> **Owner** TBD · **Diperbarui** 2026-12-02 · **Layar** #screen-17 · Admin
> **Endpoint** `POST /v1/schools` · `GET /v1/schools?sppg_id=` · `GET/PUT/DELETE /v1/schools/{id}` · `GET/PUT /v1/schools/{id}/targets` · `GET /v1/schools/{id}/diet-summary` · **Modul** `app/api.py` + `store.py` (`school_diet_targets`, migrasi `0002`)
> **Test** `test_16_17_sppg_school` + `test_sppg_school_crud_targets` · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & sasaran
Admin mendaftarkan sekolah + SPPG pemasok + kuota porsi/hari sehingga ada penerima di rantai.

## 2. Cerita pengguna
- Sebagai admin dinas, saya memakai layar #screen-17 agar admin mendaftarkan sekolah + sppg pemasok + kuota porsi/hari sehingga ada penerima di rantai..

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- `POST /v1/schools` (daftar) + `GET /v1/schools` → `{items: SchoolRecord[]}` (`id`, `nama`, `sppg_id`, `kuota_porsi_per_hari`, `status`), `ORDER BY nama`, auth sama (401 tanpa key). Dipakai dropdown owner "Buat batch" (label `nama · id`, value `id`); fallback ketik manual bila daftar kosong. `GET /v1/schools?sppg_id=` filter sekolah per SPPG/owner. **`?q=` cari substring case-insensitive pada id/nama (ILIKE, `LIMIT 100`) untuk picker sekolah PWA tanpa ketik ID** (P0 #2, work log 2026-12-02-pilih-sekolah-kamera).
- `GET /v1/schools/{id}` · `PUT /v1/schools/{id}` (parsial) · `DELETE /v1/schools/{id}` (409 `has_batches` bila masih punya batch).
- Target kuota + diet (agregat P4, 1 baris per sekolah): `PUT /v1/schools/{id}/targets` (upsert; `target_porsi_harian <= kuota_porsi_per_hari`; `halal_saja=true` → `jumlah_non_halal=0`; tiap `alergi/*` dalam 0..`total_siswa`; `catatan` wajib bila `halal_saja=false`) · `GET .../targets` · `GET .../diet-summary` (targets + agregat `pantangan` F24 + selisih + warning, advisory).

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set belum; test: `test_api_layar_backend.py::test_16_17_sppg_school` (POST daftar + GET daftar berisi nama + 401 tanpa key); bukti: curl `GET /v1/schools` → `{"items":[{"id":"SCH-EBB2AE","nama":"SDN 09 Menteng",…}]}` + snapshot dropdown `option "SDN 09 Menteng · SCH-EBB2AE"` (work log 2026-12-02 Q-KELOLA-1).

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
