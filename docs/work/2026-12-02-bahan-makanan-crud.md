# CRUD Bahan Baku + Makanan per Kuadran + Komposisi (F05 lanjutan) — 2026-12-02

Status: **Selesai** · Pemilik: agen
Terkait: `specs/F05-menu-2mingguan-planner.md` · `docs/05-TRACEABILITY.md` · `docs/api/openapi.yaml` · migrasi `0003`

## 1. Tujuan

Bahan baku punya CRUD sendiri (satuan eksplisit, bukan implisit gram); makanan terikat kuadran Q1–Q4 dan komposisinya menjawab "bahan mana + jumlah + satuan berapa" per makanan.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/migrations/0003-bahan-makanan.sql` | Baru: `bahan_baku` (PK kode; satuan g/kg/ml/L/pcs/sdm/sdt; `konversi_ke_gram>0`; harga/sumber) + `makanan` (id, nama, kuadran Q1–Q4) + `makanan_komposisi` (PK ganda; FK bahan RESTRICT, FK makanan CASCADE; qty>0 + satuan per baris) + 3 indeks |
| `kitchen-qc/app/store.py` | `list/get/create/update/delete_bahan` (409 `kode_sudah_ada` / `has_komposisi`), `list/get/create/update/delete_makanan` (filter `?kuadran=`), `set_makanan_komposisi` (ganti seluruh; tolak bahan ganda/tak dikenal/qty≤0/satuan liar; maks 50); fail-open `{}`/`[]` bila tabel belum migrasi |
| `kitchen-qc/app/api.py` | 6 schema (`BahanCreate/Update`, `MakananCreate/Update`, `KomposisiItem/Body`, forbid) + 11 endpoint: `POST/GET /v1/bahan`, `GET/PUT/DELETE /v1/bahan/{kode}`, `POST/GET /v1/makanan`, `GET/PUT/DELETE /v1/makanan/{id}`, `PUT .../komposisi` |
| `docs/api/openapi.yaml` | 5 path + 5 schema (`BahanInput/Record`, `MakananInput/Record`, `KomposisiItem`) |
| `docs/specs/F05-menu-2mingguan-planner.md` | Tabel `0003` + 11 endpoint + test tercatat; `bahan_lokal`/TKPI tetap sumber gizi |
| `docs/05-TRACEABILITY.md` | Baris F05: endpoint + `test_bahan_makanan_crud` |
| `kitchen-qc/tests/test_bahan_makanan_crud.py` | Baru: 4 test (CRUD, guard komposisi, filter kuadran, set komposisi + 404/422) |

Tidak diubah: `bahan_lokal`, `seed_bahan_lokal`, `menu_plans`, planner `m4_menu` (komposisi belum dipakai planner — tiket lanjutan).

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc .venv/bin/python -m pytest kitchen-qc/tests/test_bahan_makanan_crud.py -q
```
Hasil: `4 passed` (2,06 dtk).

## 4. Keputusan

- **Satuan eksplisit per kolom (`satuan`), bukan implisit gram.** Alasan: dapur beli pcs/sdm/sdt; konversi ke gram hanya untuk hitung gizi TKPI via `konversi_ke_gram`. Tanpa ini planner salah hitung biaya/porsi.
- **`bahan_baku` tabel baru, `bahan_lokal` tidak diubah.** Alasan: `bahan_lokal` = fixture TKPI resmi (D4 RESOLVED); bahan operasional (harga/satuan/kemasan) data hidup yang berubah. Alternatif ditolak: tambah kolom ke `bahan_lokal` (mencemari fixture).
- **Komposisi satu tabel junction (PK ganda), bukan JSONB di `makanan`.** Alasan: query "makanan apa pakai bahan X" + guard hapus bahan butuh join; JSONB mengaburkan FK. Ikut pola `makanan_komposisi` relasional murni.
- **DELETE bahan guard 409, DELETE makanan CASCADE komposisi.** Alasan: bahan dipakai resep tidak boleh hilang diam-diam; komposisi tanpa induk tidak bermakna.
- **`PUT komposisi` ganti seluruh (bukan PATCH per baris).** Alasan: 1 resep = 1 kebenaran; patch per baris mengundang drift vs planner. Maks 50 baris cegah payload raksasa.

## 5. Open question

- `D-satuan`: daftar satuan kanonik (7: g/kg/ml/L/pcs/sdm/sdt) cukup? Konversi pcs/sdm/sdt → gram per bahan siapa yang menetapkan (takaran dapur vs standar)? Penentu: owner/dapur. Dampak: `BAHAN_SATUAN` + `konversi_ke_gram`.
- Komposisi belum dipakai planner `m4_menu`/`menu_plan` (masih bahan TKPI + gram). Tiket lanjutan: planner baca `makanan_komposisi` + `konversi_ke_gram`.
- OPEN-QUESTION: `verify_docs.py --fast` + full suite belum dijalankan untuk tugas ini.

## 6. Yang dilewati (wajib bila ada)

- Full `verify_docs.py` + full pytest suite: belum dijalankan di tugas ini; baru file test baru (4 passed).
- Frontend (form bahan/makanan/komposisi): belum ada; kontrak openapi siap dipakai.
- Wiring planner: komposisi tidak memengaruhi `menu_plan`/`shopping_list` sampai tiket lanjutan.
- Render mermaid: tidak ada diagram baru.

## 7. Next step

- [ ] Jalankan `verify_docs.py --fast` + full suite, catat hasil
- [ ] Putuskan `D-satuan` (takaran pcs/sdm/sdt per bahan)
- [ ] Tiket planner: baca `makanan_komposisi` untuk `shopping_list`/gizi
- [ ] Form frontend owner/dapur untuk bahan + makanan + komposisi

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F05 bahan baku | `test_bahan_makanan_crud.py::test_bahan_crud`, `::test_bahan_delete_guarded_by_komposisi` | Kode ganda lolos; bahan dipakai resep terhapus → resep yatim |
| F05 makanan + kuadran + komposisi | `test_bahan_makanan_crud.py::test_makanan_crud_dan_filter_kuadran`, `::test_makanan_dari_kuadran_tanpa_komposisi_lalu_set` | Makanan salah kuadran; komposisi menunjuk bahan tak ada; qty/satuan liar masuk DB |
