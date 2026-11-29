# F05 SPEC — Menu 2-Mingguan Planner (Alergen & Budget)

> **Feature ID** F05 · **Spec** v0.2 · **Spec status** Draft · **Impl status** PARTIAL
> **Owner** TBD · **Diperbarui** 2026-11-27 · **Layar** O03
> **Endpoint** `POST /v1/menu/plan` (target) · **Modul** `app/ml/m4_menu.py`
> **Test** `test_ml_m4_menu` · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & Sasaran
Menu SPPG harus rotasi 10 hari sekolah (2 minggu), memenuhi AKG per porsi, halal, bebas alergen yang dilarang, dan muat di anggaran per porsi — pekerjaan trial-and-error yang cocok diotomasi dengan LLM + perhitungan gizi deterministik.

## 2. Cerita Pengguna
- Sebagai ahli gizi SPPG, saya memasukkan kendala (kalori, budget, alergi) dan menerima 10 menu siap tinjau beserta tabel gizi.
- Sebagai kepala dapur, saya menerima daftar belanja agregat 2 minggu.

## 3. Fungsional & Acceptance Criteria
- FR-1: `POST /v1/menu-plans` (body: `sppg_id`, `kalori_min:550`, `kalori_max:650`, `protein_min_g:20`, `budget_max_rp:15000`, `alergi_dilarang:["kacang"]`, `hari_sekolah:10`) → `menu_plan[]` schema tetap:
  `{day:1..10, nama_hidangan, bahan:[{nama, qty_g}], gizi:{kalori_kkal, protein_g, lemak_g, zat_besi_mg, vit_a_ug, vit_c_mg, kalsium_mg}, estimasi_biaya_rp:int}`
  - Given kendala di atas (dengan database bahan D4 terisi), When generate, Then: **10** menu (day 1–10 semua ada), setiap `gizi.kalori_kkal` antara **550–650**, `protein_g` ≥ **20**, `estimasi_biaya_rp` ≤ **15000**, dan **nol** bahan mengandung "kacang" (uji substring pada semua `bahan[].nama`, case-insensitive).
  - Given 10 menu dihasilkan, Then tidak ada pasangan `nama_hidangan` identik pada hari berurutan; total menu unik = 10.
  - Given database bahan D4 kosong, When generate, Then respons tetap 200 dengan tiap menu berisi `"basis":"estimasi"` (dihitung LLM) — angka gizi tidak boleh dianggap lulus tanpa `OPEN-QUESTION (D4)` selesai.
- FR-2: Perhitungan gizi **deterministik** (bukan teks LLM): jumlah nilai per 100 g × qty_g, dibulatkan 1 desimal. LLM hanya memilih kombinasi bahan.
- FR-3: Output daftar belanja agregat (`shopping_list[]` = jumlah total per bahan untuk 10 hari) dalam respons yang sama. Latency p95 < **60 detik**.

## 4. Data Model
`bahan_lokal(nama pk, per_100g jsonb gizi, harga_per_kg int)` (D4) · `menu_plans(id, sppg_id, created_at, constraints jsonb, menu_plan jsonb, shopping_list jsonb, basis text (hitung|estimasi))`

## 5. Antarmuka
- `POST /v1/menu-plans` (201) · `GET /v1/menu-plans/{id}` · `POST /v1/menu-plans/{id}/export.csv` (format kelas berbagi).

## 6. Pemetaan provider gateway (ADR-0010)
Serverless Inference chat (kombinasi menu) · Managed PostgreSQL (bahan_lokal, riwayat plan).

## 7. Non-Goals
- Resep detail langkah masak. Menu diet medis khusus (diabetes, ginjal). Integrasi POS supplier.

## 8. Open Question
- `D4` AKG per kelompok usia + komposisi bahan (global). `OPEN-QUESTION (D11)` (baru): pembagian usia penerima (SD/SMP/SMA) per SPPG — menentukan target AKG per porsi; asumsi sementara: campuran SD, pakai AKG 1/3 harian usia 7–9 th.

## 9. Verifikasi
Golden set 10 set kendala (termasuk 2 kasus alergi, 2 kasus budget ketat Rp 12.000, 1 kasus DB kosong): kalkulator gizi deterministik dicek ulang dengan spreadsheet (selisih ≤ 0,1 unit); uji larangan kacang 100%; uji jumlah menu = 10 & unik.

## 10. Pecahan Tugas
- [ ] Tabel `bahan_lokal` + kalkulator gizi deterministik (unit test angka)
- [ ] Prompt LLM "pilih kombinasi bahan" + validasi kendala server-side (tolak menu di luar rentang)
- [ ] Generator `shopping_list` agregat
- [ ] Ekspor CSV
- [ ] Golden set 10 kendala + skrip validasi rentang
