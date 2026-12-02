# F05 SPEC — Menu 2-Mingguan Planner (Alergen & Budget)

> **Feature ID** F05 · **Spec** v0.3 · **Spec status** Draft · **Impl status** PARTIAL
> **Owner** TBD · **Diperbarui** 2026-11-30 · **Layar** O03
> **Endpoint** `POST /v1/menu/plan` (target) · `GET /v1/nutrition/akg` (AT-01) · `POST/GET /v1/bahan` · `GET/PUT/DELETE /v1/bahan/{kode}` · `POST/GET /v1/makanan` (+`?kuadran=`) · `GET/PUT/DELETE /v1/makanan/{id}` · `PUT /v1/makanan/{id}/komposisi` · **Modul** `app/ml/m4_menu.py` + `app/store.py`
> **Test** `test_ml_m4_menu` + `test_bahan_makanan_crud` (4 test) · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`
> Ticket: `30-11-26-adopt-tickets/AT-01.md` (menu 1 porsi; menu 2 minggu tetap di spec ini)

## 1. Masalah & Sasaran
Menu SPPG harus rotasi 10 hari sekolah (2 minggu), memenuhi AKG per porsi, halal, bebas alergen yang dilarang, dan muat di anggaran per porsi — pekerjaan trial-and-error yang cocok diotomasi dengan LLM + perhitungan gizi deterministik.

## 3. Fungsional & Acceptance Criteria

**Dipisah dari AT-01 (menu 2 minggu ≠ menu 1 porsi):**

- **FR-0a (AT-01 — menu 1 porsi):** menu 1 porsi = daftar bahan (kode TKPI + gram). Golongan umur + jenis kelamin adalah input eksplisit. Keaktifan output AT-01 memuat per zat: `aktual`, `akg`, `selisih` (= aktual − akg), `capaian_pct` (= aktual/akg × 100). **Status kepatuhan = `null` + "ambang belum diputuskan" sampai ambang diputuskan** (CSV `akg.csv` terverifikasi; status tidak dicek tanpa D4/D11 final). Angka contoh (ilustrasi) ada di AT-01 § Technical Notes.
  - Given 10 bahan + golongan 9–12 th + jenis kelamin, When menilai, Then nilai aktual/akg/selisih/capaian hadir (selisih 0 vs fixture), bukan teks "unverified".
  - `status: null` menjadi nilai hanya setelah ambang diputuskan; sebelum itu layar menampilkan "ambang belum diputuskan".
- **FR-1 (menu 2 minggu — tiket terpisah):** `POST /v1/menu-plans` (body: `sppg_id`, `kalori_550–650`, `protein_min_g:20`, `budget_max_rp:15000`, `alergi_dilarang:["kacang"]`, `hari_sekolah:10`) → `menu_plan[]` schema tetap:
  `{day:1..10, nama_hidangan, bahan:[{nama, qty_g}], gizi:{kalori_kkal, protein_g, lemak_g, zat_besi_mg, vit_a_ug, vit_c_mg, kalsium_mg}, estimasi_biaya_rp:int}`
  - Given kendala di atas (database bahan D4 RESOLVED 2026-11-30: `akg.csv`+`tkpi.csv` terverifikasi), When generate, Then: **10** menu (day 1–10 semua ada), setiap `gizi.kalori_kkal` antara **550–650**, `protein_g` ≥ **20**, `estimasi_biaya_rp` ≤ **15000**, dan **nol** bahan mengandung "kacang" (uji substring pada semua `bahan[].nama`, case-insensitive).
  - Given 10 menu dihasilkan, Then tidak ada pasangan `nama_hidangan` identik pada hari berurutan; total menu unik = 10.
  - (Riwayat: `basis:"estimasi"` + `OPEN-QUESTION (D4)` berlaku selama D4 terbuka; sejak RESOLVED 2026-11-30 gizi dihitung deterministik dari `tkpi.csv`, status kepatuhan `null` sampai ambang diputuskan.)
- FR-2: Perhitungan gizi **deterministik** (bukan teks LLM): jumlah nilai per 100 g × qty_g, dibulatkan 1 desimal. LLM hanya memilih kombinasi bahan.
- FR-3: Output daftar belanja agregat (`shopping_list[]` = jumlah total per bahan untuk 10 hari) dalam respons yang sama. Latency p95 < **60 detik**.

## 4. Data Model
`bahan_lokal(nama pk, per_100g jsonb gizi, harga_per_kg int)` (sumber: `tkpi.csv` TKPI 2017, D4 RESOLVED — tetap sumber gizi, tidak diubah) · `menu_plans(id, sppg_id, created_at, constraints jsonb, menu_plan jsonb, shopping_list jsonb, basis text (hitung|estimasi))`
- **Bahan baku operasional (migrasi `0003`):** `bahan_baku(kode PK, nama, satuan g|kg|ml|L|pcs|sdm|sdt, isi_per_kemasan, satuan_kemasan, harga_per_satuan, konversi_ke_gram>0, sumber)` · `makanan(id PK, nama, kuadran Q1–Q4)` · `makanan_komposisi(makanan_id, bahan_kode, qty>0, satuan, PK(makanan_id,bahan_kode); FK bahan RESTRICT, FK makanan CASCADE)`
- **Kebutuhan per SPPG (migrasi `0004`):** `sppg_bahan(sppg_id FK CASCADE, bahan_kode, qty>=0, satuan, sumber manual|plan:<id>, plan_id, PK(sppg_id,bahan_kode))` — tanpa FK bahan (kode TKPI belum tentu terdaftar); impor menimpa baris plan itu saja.

## 5. Antarmuka
- `POST /v1/menu-plans` (201) · `GET /v1/menu-plans/{id}` · `POST /v1/menu-plans/{id}/export.csv` (format kelas berbagi).
- Bahan baku: `POST /v1/bahan` (409 `kode_sudah_ada`) · `GET /v1/bahan` · `GET/PUT/DELETE /v1/bahan/{kode}` (409 `has_komposisi` bila dipakai).
- Makanan per kuadran: `POST /v1/makanan` (body `nama, kuadran Q1–Q4, komposisi[]`; 404 bila bahan tidak ada) · `GET /v1/makanan?kuadran=Q1` · `GET/PUT/DELETE /v1/makanan/{id}` · `PUT /v1/makanan/{id}/komposisi` (ganti seluruh: bahan mana + qty + satuan; maks 50 baris; bahan ganda ditolak).
- Kebutuhan bahan SPPG: `GET /v1/sppg/{id}/bahan` (manual + impor plan) · `PUT .../bahan` (manual, ganti seluruh baris manual) · `POST .../bahan/import-plan` (body `plan_id`; salin `shopping_list`: kode dikenal → satuan bahan via `konversi_ke_gram`, tak dikenal → gram + `warnings[]`; 404 sppg/plan hilang; 422 `plan_beda_sppg`; idempoten per plan).
- Kartu stok (migrasi `0004`, tabel `sppg_pemakaian`): `POST .../bahan/pakai` (catat pemakaian; 422 bila melebihi sisa) · `GET /v1/sppg/{id}/stok` (`butuh/terpakai/sisa` per bahan+satuan, status `aman|menipis (<20%)|habis`).

## 6. Pemetaan provider gateway (ADR-0010)
Serverless Inference chat (kombinasi menu) · Managed PostgreSQL (bahan_lokal, riwayat plan).

## 7. Non-Goals
- Resep detail langkah masak. Menu diet medis khusus (diabetes, ginjal). Integrasi POS supplier.

## 8. Open Question
- `D4`/`D11` **RESOLVED 2026-11-30**: AKG per kelompok usia + komposisi bahan dari CSV resmi (`akg.csv` Permenkes 28/2019 + `sumber/tkpi.csv` TKPI 2017); golongan dipilih eksplisit per menu, tanpa asumsi campuran. **Tersisa OPEN:** ambang per porsi untuk status kepatuhan (AT-01) — `status: null` + "ambang belum diputuskan" sampai diputuskan.

## 9. Verifikasi

Golden set 10 set kendala (termasuk 2 kasus alergi, 2 kasus budget ketat Rp 12.000, 1 kasus DB kosong): kalkulator gizi deterministik dicek ulang dengan spreadsheet (selisih ≤ 0,1 unit); uji larangan kacang 100%; uji jumlah menu = 10 & unik.

Detail AT-01 (tabel test per AC, selisih 0 vs fixture, capaian toleransi 0,1) ada di `30-11-26-adopt-tickets/AT-01.md` § Verification. `verify_docs.py --fast` harus PASS.

## 10. Pecahan Tugas
- [ ] Tabel `bahan_lokal` + kalkulator gizi deterministik (unit test angka)
- [x] `GET /v1/nutrition/akg` + `m4_menu` pakai `akg.csv` nyata (AT-01 slice 1-2, stub `akg unverified` dihapus)
- [ ] Kartu AKG O03 (AT-01 slice 3)
- [ ] Prompt LLM "pilih kombinasi bahan" + validasi kendala server-side (tolak menu di luar rentang)
- [ ] Generator `shopping_list` agregat
- [ ] Ekspor CSV
- [ ] Golden set 10 kendala + skrip validasi rentang
