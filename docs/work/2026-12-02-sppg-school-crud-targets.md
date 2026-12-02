# CRUD SPPG + Sekolah per SPPG + Target Kuota/Diet (F12/F13/F24) — 2026-12-02

Status: **Selesai** · Pemilik: agen
Terkait: `specs/F12-pendaftaran-sppg.md` · `specs/F13-pendaftaran-sekolah.md` · `specs/F24-pantangan-siswa.md` · `docs/05-TRACEABILITY.md` · `docs/api/openapi.yaml`

## 1. Tujuan

Lengkapi SPPG dan sekolah dari Create+List menjadi CRUD penuh + filter sekolah per SPPG/owner (`?sppg_id=`) + 1 baris target kuota/diet per sekolah (halal, alergi, vegetarian, diet lain) + read-model `diet-summary` advisory (P4, tanpa vonis).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/migrations/0002-school-diet-targets.sql` | Baru: `school_diet_targets` (PK `school_id` FK CASCADE) + `pantangan.school_id` NULL (data lama) + indeks |
| `kitchen-qc/app/store.py` | `list/get/update/delete_sppg`, `get/update/delete_school` (guard `has_schools`/`has_batches` → 409, bukan cascade diam-diam), `list_schools(sppg_id=)`, `get/put_school_targets` + validasi (`≤kuota`, halal, alergi 0..total, catatan wajib bila non-halal), `get_school_diet_summary` (agregat pantangan + selisih + warning, fail-open bila tabel lama) |
| `kitchen-qc/app/api.py` | 3 schema (`SpgUpdate`, `SchoolUpdate`, `SchoolTargetsBody` forbid) + 8 endpoint: `GET/PUT/DELETE /v1/sppg/{id}`, `GET /v1/schools?sppg_id=`, `GET/PUT/DELETE /v1/schools/{id}`, `GET/PUT .../targets`, `GET .../diet-summary`; CORS PUT sudah ada |
| `docs/api/openapi.yaml` | 5 path + 2 schema (`SchoolTargetsInput`, `SchoolTargets`) |
| `docs/specs/F12-…md`, `F13-…md`, `F24-…md` | Endpoint + test + kontrak validasi tercatat |
| `docs/05-TRACEABILITY.md` | Baris Master data/F12/F13/F24: endpoint + test baru; blocker D-halal |
| `kitchen-qc/tests/test_sppg_school_crud_targets.py` | Baru: 6 test (CRUD, guard 409, filter, 6 aturan validasi 422, summary advisory) |

Tidak diubah: `POST /v1/sppg`, `POST /v1/schools`, `test_16_17` lama (tetap lulus, 31 passed), frontend owner (pakai endpoint baru bila mau, kontrak `listSchools` kompatibel), menu/makanan/bahan baku (tugas terpisah, belum dikode).

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc .venv/bin/python -m pytest kitchen-qc/tests/test_sppg_school_crud_targets.py -q
```
Hasil: `6 passed` (2,68 dtk).

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc .venv/bin/python -m pytest kitchen-qc/tests/test_api_layar_backend.py -q
```
Hasil: `31 passed` (25 dtk, `test_16_17` lama tetap hijau).

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc .venv/bin/python -m pytest kitchen-qc/tests -q
```
Hasil: `2 failed, 680 passed, 2 skipped` — 2 gagal pra-eksis di luar sentuhan (bukti §6): `test_controlroom_job_delay_banner` flaky (lulus saat rerun terisolasi dengan file baru: `7 passed`); `test_ui_i18n_contracts[…dapur…]` gagal juga di stash bersih (tanpa perubahan saya).

## 4. Keputusan

- **DELETE guard 409, bukan cascade.** Alasan: sekolah/batch yang masih dipakai tidak boleh hilang diam-diam; `ON DELETE CASCADE` hanya untuk `school_diet_targets` (data turunan 1:1). Alternatif ditolak: soft-delete `status` (skema `status` const `terdaftar` di openapi, ubah itu = kontrak pecah).
- **JSONB untuk alergi, kolom untuk total/halal/vegetarian.** Alasan: daftar alergen bertambah tanpa migrasi; yang difilter planner tetap kolom. Alternatif ditolak: kolom per alergen (migrasi tiap alergen baru).
- **`pantangan.school_id` NULL default, agregat fail-open.** Alasan: data lama tanpa sekolah tetap jalan; `diet-summary` jawab `{}` bukan 500. Tanpa ini migrasi memaksa backfill yang tidak ada sumbernya.
- **PUT upsert full-body, tanpa PATCH.** Alasan: 1 sekolah = 1 kebenaran; parsial mengundang drift target vs pantangan. Ikut pola `PUT /v1/routes/{sppg_id}` yang sudah ada.
- **`diet-summary` advisory (`gate`, `warning`), bukan vonis.** Alasan: P4 observasi ≠ kesimpulan; selisih angka bukan klaim kebutuhan gizi.
- Menu/makanan/bahan baku + satuan **sengaja tidak dikode di sini** (skop tugas ini = SPPG+sekolah+targets; desain satuan sudah disepakati di chat, implementasi tugas lanjutan).

## 5. Open question

- `D-halal` — Apakah MBG membolehkan non-halal sama sekali, atau `halal_saja` selalu `true`? Bila selalu true: buang `jumlah_non_halal` + aturan catatan. Penentu: owner/dinas. Dampak: skema targets + validasi.
- Daftar alergen kanonik: 6 kunci (`kacang`, `susu_sapi`, `telur`, `gluten`, `seafood`, `kedelai`) — cukup atau ikut TKPI? Penentu: ahli gizi. Dampak: `DIET_ALERGI_KEYS` + F05 `alergi_dilarang`.
- OPEN-QUESTION: `verify_docs.py --fast` belum dijalankan di tugas ini (hanya pytest); full `verify_docs.py` (pytest+mermaid) jadi next step sebelum submit.

## 6. Yang dilewati (wajib bila ada)

- Menu/makanan/bahan baku + satuan: desain disepakati di chat, **belum ada kode/test/openapi/work-log** — bukan klaim selesai. Tindak lanjut: tugas lanjutan.
- Full `python3 scripts/verify_docs.py` (pytest + mermaid + link): belum dijalankan; baru pytest file + suite. Tindak lanjut: jalankan sebelum submit.
- Frontend owner belum memakai endpoint baru (filter `?sppg_id=`, form targets): kontrak `listSchools()` lama kompatibel, wiring UI tugas lanjutan.
- 2 gagal suite penuh pra-eksis di luar sentuhan: (1) `test_controlroom_job.py::test_controlroom_job_delay_banner` — flaky order-dependent (lulus terisolasi dengan perubahan saya: `7 passed`; gagal di run penuh 680-test); (2) `test_ui_i18n_contracts.py […dapur…Retake]` — gagal juga di `git stash` bersih (tanpa file saya), murni pra-eksis frontend dapur.
- Render mermaid `./render-diagrams.sh` tidak dijalankan (tidak ada diagram baru di tugas ini).

## 7. Next step

- [ ] Jalankan `python3 scripts/verify_docs.py` penuh (atau `--fast`) + catat hasil
- [ ] Wiring frontend owner: filter `?sppg_id=` + form targets + diet-summary
- [ ] Tugas lanjutan: CRUD menu/makanan/bahan baku + satuan (desain sudah disepakati)
- [ ] Putuskan `D-halal` + alergen kanonik dengan owner/ahli gizi

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F12 SPPG CRUD | `test_sppg_school_crud_targets.py::test_sppg_crud`, `::test_sppg_delete_guarded_by_schools` | Daftar/ubah/hapus dapur salah; SPPG terhapus padahal masih dipakai batch |
| F13 Sekolah + filter per SPPG | `test_sppg_school_crud_targets.py::test_school_crud_and_filter_per_sppg`, `::test_school_delete_guarded_by_batches` | Dropdown owner campur antar SPPG; sekolah terhapus padahal ada batch |
| F13/F24 Targets + diet-summary | `test_sppg_school_crud_targets.py::test_school_targets_crud_and_rules`, `::test_school_diet_summary_advisory` | Target melebihi kuota lolos; pantangan vs target tak terpantau planner F05 |
| Master data lama | `test_api_layar_backend.py::test_16_17_sppg_school` | Regresi daftar sekolah owner (Q-KELOLA-1) |
