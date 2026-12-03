# Trace supplier Fase 1+2 — 2026-12-03 (lanjutan)

Status: **Selesai** · Pemilik: agen
Terkait: `kitchen-qc/migrations/0009-supplier-purchases.sql` · `kitchen-qc/tests/test_supplier_trace.py`

Skill: `design-postgres-tables` + `tdd` (Fase 1) · `frontend-ui-engineering` + `api-and-interface-design` (Fase 2).

## 1. Tujuan

Rantai traceability sampai supplier + susut bahan: tambah supplier, ikat nota,
bayar supplier, catat susut. 1 invoice = 1 supplier.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/migrations/0009-supplier-purchases.sql` (baru) | `invoices.supplier_id` FK RESTRICT + index; `supplier_payments` (terpisah dari F21/F04); `bahan_susut` (CHECK susut = terima − pakai − sisa + index); rollback manual di header |
| `kitchen-qc/app/store.py` | DDL 0009 di `SCHEMA` inline + `create_supplier`/`list_suppliers`/`set_invoice_supplier`/`pay_supplier`/`add_susut`/`list_susut` |
| `kitchen-qc/app/api.py` | `POST /v1/suppliers` (201/422/409), `GET /v1/suppliers`, `PUT /v1/invoices/{id}/supplier` (422/404), `POST /v1/invoices/{id}/bayar-supplier` (idempoten), `POST+GET /v1/suppliers/{id}/susut` |
| `kitchen-qc/tests/test_supplier_trace.py` (baru) | 5 test seam HTTP: tambah, ikat-wajib-422, ikat-hantu-404, ikat+bayar-idempoten, susut=3 |
| `frontend/owner/src/api.ts` | client `listSuppliers/createSupplier/setInvoiceSupplier/paySupplier/addSusut/listSusut` |
| `frontend/owner/src/App.tsx` | `SupplierPanel` (tambah + tabel + bayar + susut) di Kelola; `InvoiceSupplierBind` di Sheet invoice |

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=... .venv/bin/python -m pytest kitchen-qc/tests/test_supplier_trace.py -p no:cacheprovider
# RED: 4 failed, 1 passed → GREEN: 5 passed (susut difiks: bahan_kode unik per run)

env ENV=LOCAL DATABASE_URL=... .venv/bin/python -m pytest kitchen-qc/tests/test_supplier_trace.py kitchen-qc/tests/test_predictor_fix.py -p no:cacheprovider
# 6 passed

cd frontend/owner && npm run typecheck 2>&1 | grep -E "^src/" → (kosong)
cd frontend/owner && npm run build → ✓ built in 2.78s
# primitif App.tsx tetap 1 (dashboardCss sah); api.ts 0
```

## 4. Keputusan

- 1 invoice = 1 supplier (keputusan owner). `supplier_teks` OCR tetap (audit), `supplier_id` FK yang menentukan trace.
- Bayar supplier ≠ `pay_invoice` F21 ≠ `pengajuan` F04: tiga jalur uang terpisah (internal lunas / pemerintah / supplier).
- Validasi boundary: angka ≥ 0, satuan whitelist, `supplier_required` 422, hantu 404, nama-beda 409.
- Red-green per slice; susut flaky diperbaiki (isolasi data test, bukan implementasi).

## 5. Open question

- Tidak ada — kedua fase hijau.

## 6. Yang dilewati

- Full backend suite: hanya file terkait (supplier_trace + predictor_fix).
- Uji browser manual: belum (tanpa browser di lingkungan ini).

## 7. Next step

- [ ] Verifikasi manual di owner: tambah supplier → ikat nota → bayar → susut
- [ ] Pertimbangkan tampilkan `supplier_id` di `list/get_invoice` (saat ini hanya via bind)

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Tambah supplier | `test_supplier_trace.py::test_sup1_tambah_supplier_ok` | Supplier ganda/tanpa validasi → trace putus; mitigasi: UNIQUE + 422/409 di §3 |
| Ikat nota–supplier | `test_supplier_trace.py::test_sup1_ikat_invoice_ke_supplier_wajib` + `..._hantu_404` | Nota tanpa pemilik → bayar salah alamat; mitigasi: 422 wajib + 404 hantu di §3 |
| Bayar supplier | `test_supplier_trace.py::test_sup1_ikat_dan_bayar_supplier_idempoten` | Bayar ganda; mitigasi: ON CONFLICT update paid_at, retry aman di §3 |
| Susut bahan | `test_supplier_trace.py::test_sup1_susut_terima_pakai_sisa` | Susut salah hitung → depresiasi fiktif; mitigasi: CHECK di DB + susut=3 eksak di §3 |
| Panel owner | `vite build` owner §3 | Panel tidak tampil; mitigasi: typecheck src/ bersih + build hijau |
