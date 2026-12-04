# Owner Invoice pengajuan pemerintah — hitung bahan + status/janji bayar — 2026-12-02

Status: **Selesai** · Pemilik: agen
Terkait: `kitchen-qc/app/api.py` (hitung + pengajuan) · `kitchen-qc/app/store.py` (`invoice_pengajuan`) · `frontend/owner/src/App.tsx` (langkah Invoice) · skills `flow-forms`, `flow-sharing`, `ponytail-review`

## 1. Tujuan

Invoice bukan nota supplier mentah: pengajuan ke pemerintah dihitung dari harga bahan (total bahan x porsi x hari), plus pilihan status bayar instansi (sudah dibayar / janji bayar tanggal tertentu). Nota foto tetap sebagai bukti belanja + rekap + daftar + drawer + cetak sesi sebelumnya.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/store.py` | Tabel `invoice_pengajuan` (invoice_id PK, status_bayar diajukan/dibayar/janji_bayar, janji tanggal, catatan); `list_invoices/get_invoice` sertakan `status_bayar/janji/catatan`; `save_pengajuan` (janji wajib tanggal; dibayar sinkron ke `pay_invoice`; audit `pengajuan:*`) |
| `kitchen-qc/app/api.py` | `GET /v1/pengajuan/hitung` (harga dari `settings.harga_bahan` + kode `bahan_lokal`; tanpa harga = 422; bahan = harga>0 saja); `PUT /v1/invoices/{id}/pengajuan` (404 bila nota hilang; 422 pesan `store.save_pengajuan`) |
| `kitchen-qc/migrations/0003-invoice-pengajuan.sql` | Baru: tabel `invoice_pengajuan` idempoten (ADR-0016) |
| `frontend/owner/src/api.ts` | `hitungPengajuan/sppg,hari,porsi` + `simpanPengajuan`; `InvoiceSummary/Detail` tambah `status_bayar/janji/catatan` |
| `frontend/owner/src/App.tsx` | Langkah Invoice diawali `Pengajuan ke pemerintah`: dapur read-only + hari + porsi + `Hitung pengajuan` → tabel bahan + `per porsi/total/basis` → `Status bayar instansi` (diajukan/dibayar/janji) + tanggal janji + catatan + `Simpan status`; badge daftar `Dibayar/Janji <tgl>/Diajukan` |
| `frontend/owner/src/lang.js` | ~20 entri EN pengajuan |
| `kitchen-qc/tests/test_invoice_pengajuan.py` | Baru: 5 test (hitung benar, tanpa harga 422, janji wajib tanggal, dibayar sinkron, daftar memuat status) |
| `kitchen-qc/tests/test_owner_kelola_stepper.py` | Tambah `test_pengajuan_pemerintah_dari_harga_bahan` (10 test total) |

Tidak ada perubahan skema `invoices/invoice_payments` (hanya baca). Harga satu sumber `settings.harga_bahan` (sama dengan planner F05).

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  OTEL_SDK_DISABLED=true .venv/bin/python -m pytest kitchen-qc/tests/test_invoice_pengajuan.py \
  kitchen-qc/tests/test_owner_kelola_stepper.py kitchen-qc/tests/test_invoice_correction.py -q -p no:cacheprovider
```
Hasil: 22 passed.

```bash
env ... .venv/bin/python -m pytest kitchen-qc/tests/test_ui_i18n_contracts.py -q -p no:cacheprovider --noconftest -k owner
```
Hasil: 8 passed.

```bash
cd frontend/owner && npx tsc --noEmit --skipLibCheck --declaration false 2>&1 | grep -E "App.tsx|api.ts|lang.js"
```
Hasil: kosong (file sesi ini bersih).

## 4. Keputusan

- **Pengajuan = hitung baru, bukan total nota.** Alasan: user eksplisit — pengajuan ke pemerintah berdasarkan harga bahan; nota supplier hanya bukti belanja + rekap koreksi. Rumus `per_porsi (4 bahan pertama/100g) x porsi x hari`, pola `m4_menu._harga_per_100g`.
- **Status 3 nilai + janji wajib tanggal.** Alasan: user minta pilihan sudah dibayar vs janji waktu bayar; `janji_bayar` tanpa tanggal = 422 server + validasi client. `dibayar` sinkron ke `pay_invoice` agar badge daftar jujur satu sumber.
- **Harga dari settings, bukan kolom bahan_lokal.** Alasan: `seed_bahan_lokal` ON CONFLICT tidak update harga (kolom tetap 0); settings satu-satunya sumber harga yang diisi admin. Bahan tampil hanya yang harga>0; tanpa harga = 422 + pesan hubungi admin.
- **Migrasi 0003 terpisah (ADR-0016).** Alasan: SCHEMA inline tetap untuk bootstrap; tabel baru lewat `migrations/` agar deploy cloud ikut.
- **Drawer + cetak sesi lalu dipertahankan**, daftar kini badge `Dibayar/Janji/Diajukan` dari `status_bayar`.

## 5. Open question

- `Q-PENGAJUAN-1` — Bobot 4 bahan pertama/100g per porsi cocok untuk semua jenjang? Rumus paket ala `m4_menu`; bila porsi TKPI resmi beda per golongan, perlu tabel porsi per jenjang. Penentu: ahli gizi/BGN.
- `Q-PENGAJUAN-2` — Apakah pengajuan per SPPG per periode (bukan per nota)? Kini status menempel per nota agar jejak audit utuh; rekap periode = jumlah manual. Penentu: finance/pemerintah.
- OQ-1 (GET list/detail) dari agen flow — TERJAWAB sesi ini (`GET /v1/invoices` + `GET /v1/invoices/{id}` sudah ada sejak sesi lalu, kini diperkaya status pengajuan).
- OPEN-QUESTION kanonis AGENTS.md §8 tidak tersentuh.

## 6. Yang dilewati (wajib bila ada)

- Cetak pengajuan (bukan cetak nota) belum ada — tombol Cetak di drawer masih rekap nota; bila pemerintah butuh dokumen pengajuan resmi, perlu template cetak terpisah.
- Uji foto nota sungguhan + vision terdaftar tidak dilakukan (test pakai byte fiktif jalur estimasi).
- `npm run build` + screenshot tidak dijalankan (pohon kerja masih kotor file adopt/data).
- Full pytest + `verify_docs.py` penuh tidak dijalankan (hanya 22 + 8 test terkait).

## 7. Next step

- [x] Hitung pengajuan dari harga bahan + status/janji bayar + daftar badge
- [x] 5 backend + 10 kontrak FE + 8 i18n hijau, tsc bersih
- [ ] Putuskan Q-PENGAJUAN-1/2 (bobot porsi, pengajuan per periode vs per nota)
- [ ] Template cetak pengajuan resmi bila diminta pemerintah
- [ ] Screenshot + build bersih

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Hitung pengajuan (`GET /v1/pengajuan/hitung`) | `test_invoice_pengajuan.py::test_hitung_pengajuan_dari_harga_bahan` | Angka pengajuan 0/karangan; dana salah ajukan |
| Status pengajuan (`PUT pengajuan` + store) | `test_pengajuan_janji_bayar_wajib_tanggal`, `test_pengajuan_dibayar_sinkron_ke_pembayaran` | Janji tanpa tanggal lolos; badge daftar bohong |
| UI pengajuan + badge (`App.tsx` Invoice) | `test_owner_kelola_stepper.py::test_pengajuan_pemerintah_dari_harga_bahan` | Owner salah baca status bayar instansi |
