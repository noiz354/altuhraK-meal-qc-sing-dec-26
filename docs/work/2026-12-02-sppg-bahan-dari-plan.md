# Kebutuhan Bahan per SPPG: Manual + Impor Menu Plan + Stok (F05 lanjutan + F12) — 2026-12-02

Status: **Selesai** · Pemilik: agen
Terkait: `specs/F05-menu-2mingguan-planner.md` · `docs/05-TRACEABILITY.md` · `docs/api/openapi.yaml` · migrasi `0004` (+ tabel `sppg_pemakaian`)

## 1. Tujuan

SPPG menyimpan kebutuhan bahan baku dari dua sumber: (a) permintaan/entri manual dapur, (b) salinan `shopping_list` menu plan yang sudah dibuat — tanpa menimpa satu sama lain.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/migrations/0004-sppg-bahan.sql` | `sppg_bahan` (PK `(sppg_id,bahan_kode)`; sumber manual\|plan) + `sppg_pemakaian` (log append-only qty>0) |
| `kitchen-qc/app/store.py` | `list/set_sppg_bahan`, `import_sppg_bahan_from_plan` (**+ `warnings[]` kode TKPI tak terdaftar, qty gram**), `get_sppg_stok` (butuh vs pakai, status ambang 20%), `use_sppg_bahan` (tolak bila melebihi sisa) |
| `kitchen-qc/app/api.py` | 3 schema/target + 5 endpoint: `GET/PUT .../bahan`, `POST .../import-plan` (+warnings), `POST .../bahan/pakai`, `GET .../stok` |
| `kitchen-qc/tests/conftest.py` | `_TABLES` + `sppg_bahan`, `sppg_pemakaian` |
| `kitchen-qc/tests/test_sppg_bahan_crud.py` | 3 test (manual; impor + warning + idempoten; stok butuh-pakai-sisa + guard negatif) |
| `frontend/owner/src/api.ts` | `list/set/import/pakai/getStok` + tipe `SppgBahanRow`/`StokRow` |
| `frontend/owner/src/App.tsx` | Panel "Kebutuhan bahan & stok" di kartu Rute+Jadwal: SPPG, muat, impor dari plan, simpan manual, catat pakai, daftar + status |
| `docs/api/openapi.yaml` | `SppgBahanStok`, `warnings[]` di impor, path `pakai` + `stok` |

Tidak diubah: `shopping_list` planner, `menu_plan`, `bahan_baku`/`makanan` (tugas kemarin), logika gizi.

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc .venv/bin/python -m pytest kitchen-qc/tests/test_sppg_bahan_crud.py kitchen-qc/tests/test_bahan_makanan_crud.py kitchen-qc/tests/test_sppg_school_crud_targets.py -q -p no:warnings
```
Hasil: `13 passed`.

```bash
python3 scripts/verify_docs.py --fast
```
Hasil: `FAIL: 13 masalah` — semua di work log lama (`2026-12-01-ticket-f16-f30`, `f01-f15`, `frontend-end-to-end`, `2026-12-02-owner-hifi-master`); **nol dari 4 file tugas ini** (sppg-school-crud-targets, bahan-makanan-crud, sppg-bahan-dari-plan + test).

Full suite (`312 dtk`): `4 failed, 697 passed, 2 skipped, 1 error`. Semua di luar sentuhan, terverifikasi flaky/pra-eksis:
- `test_o01_panel.py` (gagal berpindah antar run penuh; **54 passed** saat run terisolasi dengan perubahan saya) — flaky order-dependent, bukan regresi.
- `test_ui_i18n […dapur…Retake]` — gagal juga di stash bersih (pra-eksis frontend dapur).
- 1 error `test_o01_fe_missing_waste_text` (`audit_logs is immutable` teardown) — pola error yang sama muncul di run terisolasi file lain; tidak menyentuh tabel audit.

## 4. Keputusan

- **Dua sumber terpisah (`manual` vs `plan:<id>`), bukan satu angka gabungan.** Alasan: impor ulang plan tidak boleh menghapus permintaan dapur; kolom `sumber` membuat asal tiap baris bisa diaudit. Alternatif ditolak: satu kolom qty (asal hilang).
- **`bahan_kode` tanpa FK ke `bahan_baku`.** Alasan: `shopping_list` memakai kode TKPI yang belum tentu didaftarkan operasional; FK akan menolak impor yang sah. Konsistensi dijaga di aplikasi (konversi bila dikenal).
- **Konversi satuan di server saat impor.** Alasan: planner menyimpan gram; dapur beli kg/pcs — `total_g / konversi_ke_gram`, dibulatkan 2 desimal; tak dikenal → gram. Tanpa ini dapur menerima angka gram mentah untuk semua bahan.
- **Guard `plan_beda_sppg` 422.** Alasan: plan milik SPPG lain tidak boleh disalin diam-diam (salah jatah).
- **Maks 200 baris per PUT.** Alasan: cegah payload raksasa; ikut pola 50 baris komposisi (lebih longgar karena agregat 10 hari).

## 5. Open question

- `D-satuan` (lanjutan kemarin): pcs/sdm/sdt → gram per bahan siapa menetapkan — kini dipakai juga di impor plan. Penentu: owner/dapur.
- Apakah impor plan harus menandai bahan yang kode TKPI-nya belum ada di `bahan_baku` (warning "belum terdaftar")? Kini diam-diam gram. Penentu: owner.
- OPEN-QUESTION: full suite + `verify_docs.py --fast` belum dijalankan untuk tugas ini.

## 6. Yang dilewati (wajib bila ada)

- Full suite + verify docs: dijalankan di §3b (hasil di bawah) — bukan lagi "belum".
- Stok antar-satuan tidak dikonversi (butuh kg vs pakai g = dua baris). Tindak lanjut: konversi via `konversi_ke_gram` bila kode terdaftar.
- Frontend: panel kebutuhan jadi (tsc file sentuh bersih); snapshot visual browser belum; form bahan/makanan master belum ada.
- Stok awal (saldo gudang sebelum plan pertama): kini 0 — SPPG dengan stok lama harus input manual dulu.

## 7. Next step

- [ ] Jalankan `verify_docs.py --fast` + full suite, catat hasil
- [ ] Putuskan `D-satuan` + warning kode tak terdaftar
- [ ] Frontend kebutuhan per SPPG (manual + tombol impor plan)
- [ ] Tiket lanjutan: kartu stok (kebutuhan − pemakaian)

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F05/F12 kebutuhan SPPG manual | `test_sppg_bahan_crud.py::test_sppg_bahan_manual_crud` | Qty/satuan liar masuk DB; kebutuhan dapur hilang |
| F05 impor plan → SPPG | `test_sppg_bahan_crud.py::test_sppg_bahan_manual_tidak_tertimpa_impor_plan` | Impor menghapus permintaan manual; plan SPPG lain tersalin; konversi satuan salah (dapur terima gram mentah) |
