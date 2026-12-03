# Cara test fitur trace supplier (F47) — 2026-12-03

Status: **Selesai (panduan)** · Pemilik: agen
Terkait: `docs/specs/F47-trace-supplier.md` · `kitchen-qc/tests/test_supplier_trace.py`

## 1. Backend — pytest

```bash
# 5 test F47 (tambah, ikat-wajib-422, ikat-hantu-404, ikat+bayar-idempoten, susut=3)
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_supplier_trace.py -vv --tb=long -p no:cacheprovider
# ekspektasi: 5 passed

# + regresi F21 (pay lama tidak rusak)
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_supplier_trace.py kitchen-qc/tests/test_api_f14_f15_f19_f21.py -p no:cacheprovider
# ekspektasi: 7 passed (terverifikasi 2026-12-03)
```

Prasyarat: migration 0009 sudah diterapkan (`schema_migrations` memuat
`0009-supplier-purchases`; kolom `invoices.supplier_id` ada). DB lokal 2026-12-03:
sudah termigrasi + ter-seed 28 batch — langsung bisa pakai.

## 2. Manual end-to-end (backend + owner hidup)

1. Backend: `cd kitchen-qc && env ENV=LOCAL ../.venv/bin/python -m uvicorn app.api:create_app --factory --port 8000`
2. Owner: `cd frontend/owner && VITE_API_TARGET=http://127.0.0.1:8000 npm run dev -- --port 5173` → buka `http://127.0.0.1:5173/` → halaman **Kelola**.
3. **Tambah supplier:** isi ID + Nama → Tambah → tabel bertambah (nama beda untuk id sama → 409).
4. **Ikat nota:** buka nota dari Daftar invoice → pilih supplier → Kaitkan supplier → deskripsi Sheet menampilkan ID; daftar invoice menampilkan ID-nya (bukan "Belum dikaitkan").
5. **Bayar:** SupplierPanel → isi ID nota → Bayar lunas → "Lunas ke SUP-…"; ulangi → tetap 200 (idempoten).
6. **Susut:** isi supplier + bahan + terima/pakai/sisa → Catat → susut = terima−pakai−sisa tampil di tabel; angka negatif → 422.

## 3. Curl cepat (tanpa UI)

```bash
H='-H X-Api-Key:dev-admin-token'
curl $H -X POST localhost:8000/v1/suppliers -H'Content-Type: application/json' -d'{"supplier_id":"SUP-01","nama":"Tani Makmur"}'
curl $H -X PUT localhost:8000/v1/invoices/<ID>/supplier -H'Content-Type: application/json' -d'{"supplier_id":"SUP-01"}'
curl $H -X POST localhost:8000/v1/invoices/<ID>/bayar-supplier -H'Content-Type: application/json' -d'{"invoice_id":"<ID>"}'
curl $H -X POST localhost:8000/v1/suppliers/SUP-01/susut -H'Content-Type: application/json' -d'{"bahan_kode":"BERAS","satuan":"kg","terima":100,"pakai":92,"sisa_opname":5}'
# ekspektasi susut: {"susut": 3, ...}
```

Ganti `<ID>` dengan ID nota nyata dari `GET /v1/invoices`.

## 4. Q-F47-1 (selesai 2026-12-03)

`supplier_id` ikut di respons `list/get_invoice` (fallback kolom-tanpa-migrasi untuk
DB lama) + tampil di daftar + Sheet invoice owner. Build owner ✓, typecheck src/ bersih.

## 5. Yang dilewati

- Uji browser manual tampilan: belum (tanpa browser di lingkungan ini) — ikuti §2 di mesin dengan browser.
