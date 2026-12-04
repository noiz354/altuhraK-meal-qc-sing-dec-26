# 2026-12-02 — Audit UI/UX Owner (+ akar masalah Tailwind `@source`)

Status: **audit sebagian + 1 fix terkirim (PR #29)**. Rombak desain belum dimulai.

## 1. Tujuan

Audit UI/UX `frontend/owner` satu per satu fitur, bukti tangkapan layar, lalu rombak
jadi lebih modern di worktree terpisah. Lingkup disepakati: **hanya `frontend/owner`**,
backend tidak disentuh, **layar CCTV dikecualikan**.

## 2. Lingkungan audit (terpisah dari DB kerja)

DB `mealqc` sedang dipakai `pytest` lain saat audit dimulai:

```
pg_stat_activity → application_name = mealqc-tests (≈40 koneksi idle)
pg_stat_user_tables → batches: n_tup_ins 10046, n_tup_del 10046, n_live_tup 1
```

Seed 28 batch langsung terhapus, jadi audit TIDAK memakai DB itu.

| Hal | Nilai |
|---|---|
| DB audit | `mealqc_audit` (dibuat dari `pg_dump --schema-only` DB `mealqc`) |
| API audit | `127.0.0.1:8019`, `ENV=LOCAL`, `DATABASE_URL=.../mealqc_audit` |
| Data | `scripts/seed_demo.py` → `seed ok: 28 batch, 4 sekolah, 4 sinyal` |
| Vite audit | `127.0.0.1:5183` (`VITE_API_TARGET=http://127.0.0.1:8019`) |
| Vite worktree | `127.0.0.1:5184` |
| Chrome | headless `--remote-debugging-port=9227` (sesi MCP lama mati di tengah audit) |

Catatan: `CREATE DATABASE mealqc_audit` + `CREATE EXTENSION vector, pgcrypto` dulu;
`store.connect()` gagal (`type "vector" does not exist`, lalu
`relation "kitchen_logs" does not exist`) bila schema hanya di-CREATE-kan sendiri,
karena `SCHEMA` inline tidak lengkap. Solusi yang dipakai: dump schema dari DB kerja.

## 3. Temuan audit (bukti di `owner-ui-ux-audit/bukti/`)

### 3.1 P0-1 · Tailwind tidak memindai `frontend/shared/packages` — SELESAI

Root Vite di `frontend/owner`, komponen `Card/Badge/Table/Skeleton/Sheet/Tooltip`
hidup di `../shared/packages`. Tailwind v4 hanya memindai root proyek → tidak satu pun
utilitas dari file itu di-generate.

Terukur di DevTools (1440×900, `[data-testid=owner-dashboard]`):

| Properti | Sebelum | Sesudah `@source` |
|---|---|---|
| `[data-slot=card]` borderRadius | `0px` | `14px` |
| `[data-slot=card]` padding | `0px` | `16px` |
| `[data-slot=badge]` border | `1px solid rgb(22,48,42)` | pill |

Perbaikan: `frontend/owner/src/design-tokens.css` + `@source "../../shared/packages";`

### 3.2 P0-2 · Scroll horizontal dari tabel a11y tren — BELUM

`document.scrollWidth 1545` vs `innerWidth 1440` (dan `1038` vs `1024` di tablet).
Penyebab: `table.sr-only` di `frontend/owner/src/trendSvg.tsx:143` berlebar intrinsik
1430 px; `clip-path: inset(50%)` tidak memotong lebar layout. 17 elemen melewati tepi
kanan, semuanya keturunan tabel itu.

### 3.3 P0-3 · JSON mentah tampil ke owner di layar Kelola — BELUM

Klik tombol lalu baca teks yang bertambah (satu per satu, 1,5 dtk jeda):

| Tombol | Yang muncul |
|---|---|
| Muat prediksi waste/prediction | `{"prediksi":null,"alasan":"model_belum_terdaftar"}` |
| Muat agregasi | `[{"school_id":"SCH-01","sppg_id":"SPPG-01",...` |
| Muat insiden | `{"kelompok":"aktif","items":[]}` |
| Muat panel O01 | `{"batch_id":"MBG-2026-12-SCH-09-0","cards":[{"kuadran":"Q1"...` |
| Lihat rute | `Gagal memuat rute.` (GET `/v1/routes/SPPG-01` → 404) |
| Optimize | `Gagal optimize.` (POST → 429) |
| Catat pakai | `Gagal catat pakai (stok kurang?).` (POST → 429) |

Empat dari tujuh menampilkan dump JSON, bukan state yang bisa dibaca.

### 3.4 P0-4 · Satu halaman "Kelola" memuat 14 kartu / 4,6–4,9 layar — BELUM

`bodyH` per langkah stepper: SPPG 4636 px, Menu plan 4739 px, Invoice 4877 px
(viewport 900). Kartu yang selalu tampil di ketiga langkah: Buat batch, QR ikat HP,
Keputusan waste, Prediksi sisa, Rute, Jadwal, Kebutuhan bahan, Eval supplier,
Agregasi, Insiden, Lokasi titik, Panel O01 — **stepper tidak menyembunyikan apa pun**,
hanya menambah panel di atas.

### 3.5 P1-1 · Header sticky terpotong di 768 px — BELUM

`header` `height: 56px` dari `index.css` tapi isinya `min-h-16` (64 px) + nav `56px`
yang wrap: `navBottom 98` > `headerBottom 64` → **34 px nav tumpah ke luar header**,
menutupi judul halaman (`elementFromPoint(60,100)` = `H1.hero-title` di belakang nav).
Klik `Kelola` di 768 px: header 64 px, tombol nav berakhir di y=42, EN/ID di y=99
(di luar header). Tidak ada horizontal scroll di 768 (758 vs 768).

### 3.6 P1-2 · Navigasi tanpa hierarki untuk 14 tujuan — BELUM

`Topbar.tsx:19-26` hanya 4 tab: Keputusan, Kelola, Pengaturan, Pantau dapur.
Semua 14 alat operasional menumpuk di satu tab "Kelola".

### 3.7 P1-3 · Input angka tanpa affordance — BELUM

Layar Pengaturan: `input[type=number]` 205×24 px, `border 0px`, `background
transparent`, `borderRadius 0px`, label + input satu baris (`<label style="display:
block">`), nilai kosong tanpa placeholder. Tidak terlihat bisa diketik.

### 3.8 P1-4 · Bahasa campur EN/ID dalam satu layar

`<html lang="en">`, `localStorage['mealqc.lang']` = null, judul & KPI Inggris
("This morning's decisions", "Recorded deliveries"), isi kartu Indonesia
("Di atas ambang 30%", "1 perlu tinjau hari ini"). Toggle EN/ID ada tapi default
jatuh ke EN sementara copy hardcode ID.

### 3.9 P2 · Console & a11y

- `A form field element should have an id or name attribute (count: 71)`.
- `GET /v1/triage/MBG-2026-12-SCH-09-0` → **500** (4×).
- `GET /v1/batches/{id}/waste-prediction`, `POST /v1/predictors/waste`,
  `GET /v1/routes/SPPG-01` → **404**; `POST .../optimize`, `.../bahan/pakai` → **429**.
- Teks 10 px pada label sumbu tren (11 elemen).

## 4. Perubahan kode

| File | Perubahan |
|---|---|
| `frontend/owner/src/design-tokens.css` | `@source "../../shared/packages";` + komentar alasan |

Worktree: `/home/norman2/.local/share/opencode/worktree/cd6efc/owner-ui-modern`,
branch `feat/owner-ui-modern`, commit `4090945`, PR #29 → base `main`.

Symlink `node_modules` (owner, shared, root) dipasang di worktree untuk dev server;
tidak ikut di-commit (ditambahkan ke `info/exclude` worktree, dan `git add` eksplisit
per file).

## 5. Yang dilewati / belum diverifikasi

| ID | Hal |
|---|---|
| L1 | Layar CCTV tidak diaudit dan tidak akan dirombak (permintaan eksplisit). |
| L2 | Rombak desain belum dimulai; belum ada satu pun layar yang diubah tampilannya. |
| L3 | Uji keyboard-only dan screen reader belum dilakukan; temuan a11y hanya dari console Chrome. |
| L4 | Lighthouse/best-practices belum dijalankan untuk owner (dapur punya angkanya, owner belum). |
| L5 | Data audit sintetis (`seed_demo.py`, P4) — tidak boleh dipakai untuk klaim produksi. |
| L6 | `verify_docs.py` belum dijalankan penuh; commit lewat dengan peringatan hook. |

## 6. Open question

| ID | Pertanyaan | Dampak |
|---|---|---|
| OQ-1 | Apakah 14 alat di "Kelola" boleh dipecah jadi beberapa tab/route? | Menentukan bentuk navigasi baru; butuh keputusan owner produk |
| OQ-2 | Bahasa default owner: ID atau EN? | Menentukan copy mana yang ditulis ulang |
| OQ-3 | Ambang sisa 30% masih hardcode di UI? | Angka keputusan; sumbernya di `SettingsPage`, bukan konstanta UI |

## 7. Next step

1. Perbaiki P0-2 (tabel a11y tren) dan P1-1 (header 768) — keduanya mekanis.
2. Ganti dump JSON (P0-3) dengan state yang bisa dibaca + alasan tindakan.
3. Pecah "Kelola" (P0-4) setelah OQ-1 dijawab.
4. Baru rombak visual.

## 8. Dampak

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Komponen shadcn tampil benar | manual DevTools: `getComputedStyle(card).borderRadius` = `14px` (belum ada test otomatis) | Semua kartu/tabel owner kembali tanpa radius & padding; tampilan terbaca "belum jadi" |
| Kontrak test file-based owner | `kitchen-qc/tests/test_owner_waste_decision_fe.py`, `test_controlroom_fe.py`, `test_nl_ui.py` (dibaca, tidak diubah) | Test membaca `App.tsx`/`api.ts` apa adanya; menghapus string yang di-assert akan menggagalkan suite |

Tidak ada test otomatis untuk `@source` — Tailwind tidak punya test di repo ini, dan
menambah runner CSS baru di luar lingkup. Bukti yang dipakai: pengukuran computed
style sebelum/sesudah di DevTools.
