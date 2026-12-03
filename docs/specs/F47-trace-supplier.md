# F47 — Trace supplier: pembelian, bayar supplier, susut bahan

> **Feature ID** F47 · **Spec** v0.1 · **Spec status** Draft · **Impl** BUILD
> **Owner** TBD · **Diperbarui** 2026-12-03 · **Layar** Owner (Kelola → Supplier & susut bahan + Sheet invoice)
> **Endpoint** `POST /v1/suppliers` · `GET /v1/suppliers` · `PUT /v1/invoices/{id}/supplier` · `POST /v1/invoices/{id}/bayar-supplier` · `POST+GET /v1/suppliers/{id}/susut` · **Modul** `app/api.py` + `app/store.py` (migrasi `0009`)
> **Test** `test_supplier_trace.py` (5 test) · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`
> Tidak menabrak F04/F20/F21/F26 (OCR, input supplier, lunas internal tetap apa adanya).

## 1. Masalah & sasaran
Rantai traceability putus di supplier: nota OCR hanya hasilkan `supplier_teks`
(teks bebas), `POST .../pay` (F21) tidak tahu uang pergi ke siapa, depresiasi
bahan tidak tercatat di mana pun. F47 menutupnya: 1 invoice = 1 supplier,
bayar ke supplier terpisah, susut = terima − pakai − sisa opname.

## 2. Cerita pengguna
- Sebagai kitchen owner, saya mendaftarkan supplier agar pembelian punya pemilik.
- Sebagai owner, saya mengaitkan nota ke supplier agar trace batch → nota → supplier utuh.
- Sebagai owner, saya membayar supplier per nota (idempoten, retry aman).
- Sebagai owner, saya mencatat susut per supplier+bahan agar tahu bahan siapa menyusut.

## 3. Fungsional & acceptance criteria
- FR-1: `POST /v1/suppliers` (id + nama wajib → 422 `supplier_required`; nama beda untuk id sama → 409 `supplier_nama_beda`; id hantu → 404 di endpoint lain).
- FR-2: `PUT /v1/invoices/{id}/supplier` (tanpa body → 422; supplier hantu → 404 `supplier_not_found`; invoice hantu → 404).
- FR-3: `POST /v1/invoices/{id}/bayar-supplier` (prasyarat: nota sudah diikat; tanpa ikatan → 422 `supplier_required`; idempoten: bayar 2× → 200 status sama; `invoice_id` body beda → 422).
- FR-4: `POST /v1/suppliers/{id}/susut` (angka ≥ 0, satuan whitelist; susut dihitung server = terima − pakai − sisa; CHECK di DB) + `GET .../susut[?bahan_kode=]` (supplier hantu → 404).
- Non-tujuan: uang nyata (Labs; sama dengan F21); ubah OCR F04/F26; ubah pay F21.

## 4. Data model
- `invoices.supplier_id NULL FK → suppliers(supplier_id) RESTRICT, NOT VALID` (baris lama tanpa scan; backfill tidak perlu — NULL = belum dikaitkan) + `idx_invoices_supplier`.
- `supplier_payments(invoice_id PK FK CASCADE, supplier_id FK RESTRICT, total_rp INTEGER ≥ 0, metode, status lunas/batal, paid_at, created_at)` + index `(supplier_id, paid_at)`.
- `bahan_susut(id PK, supplier_id FK RESTRICT, bahan_kode, satuan whitelist g/kg/ml/L/pcs/sdm/sdt, terima/pakai/sisa_opname NUMERIC ≥ 0, susut NUMERIC, invoice_id NULL FK SET NULL, created_at; CHECK susut = terima − pakai − sisa)` + index `(supplier_id, bahan_kode, created_at)`.
- Migrasi `kitchen-qc/migrations/0009-supplier-purchases.sql` (idempoten; rollback manual di header) + cermin DDL di `store.py` `SCHEMA`.

## 5. Antarmuka
- `POST /v1/suppliers` (201; `{supplier_id, nama, kontak?, sppg_id?}`)
- `GET /v1/suppliers` → `{items}`
- `PUT /v1/invoices/{id}/supplier` (`{supplier_id}`) → `{invoice_id, supplier_id}`
- `POST /v1/invoices/{id}/bayar-supplier` (`{invoice_id, metode?}`) → `{invoice_id, supplier_id, status: lunas}`
- `POST /v1/suppliers/{id}/susut` (201; `{bahan_kode, satuan, terima, pakai, sisa_opname, invoice_id?}`) → `{id, susut}`
- `GET /v1/suppliers/{id}/susut[?bahan_kode=]` → `{items}`
- UI: `SupplierPanel` di Kelola (tambah + tabel + bayar + susut) + `InvoiceSupplierBind` di Sheet invoice. Kontrak FE↔BE: `frontend/owner/src/api.ts` (`listSuppliers/createSupplier/setInvoiceSupplier/paySupplier/addSusut/listSusut`).

## 6. Pemetaan provider gateway (ADR-0010)
Tidak butuh inferensi; tanpa embedding/rerank/TTS/router — tidak terblokir penyedia.

## 7. Non-goals
- Uang nyata; PII siswa (P4); ubah OCR/koreksi F04/F26; ubah pay F21; multi-supplier per invoice (keputusan: 1=1).

## 8. Open question
- Tampilkan `supplier_id` di `list/get_invoice`? Saat ini hanya via bind (belum diputuskan).

## 9. Verifikasi
- `test_supplier_trace.py` (5 test, seam HTTP TestClient): tambah, ikat-wajib-422, ikat-hantu-404, ikat+bayar-idempoten, susut=3.
- `vite build` owner hijau; primitif App.tsx tetap 1 (sah).

## 10. Pecahan tugas
- [x] Migration + store + endpoint + test (Fase 1)
- [x] UI panel + bind (Fase 2)
- [x] Q-F47-1: `supplier_id` di `list/get_invoice` (fallback kolom-tanpa-migrasi untuk DB lama) + tampil di daftar + Sheet invoice owner
