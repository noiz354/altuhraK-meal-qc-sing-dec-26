# Q-KELOLA-1 — GET /v1/schools (daftar id+nama) + dropdown nama owner — 2026-12-02

Status: **Selesai** · Pemilik: agen
Terkait: `docs/specs/F13-pendaftaran-sekolah.md` §5/§9 (v0.2) · `docs/05-TRACEABILITY.md` §2 · `docs/work/2026-12-02-owner-kelola-batch-form.md`

## 1. Tujuan

Tutup `Q-KELOLA-1`: opsi dropdown Sekolah di form "Buat batch" owner masih ID mentah. Buatkan endpoint daftar sekolah + nama, sambungkan dropdown ke sana.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/store.py` | `list_schools()` baru (`SELECT id, nama, sppg_id, kuota_porsi_per_hari, status … ORDER BY nama`); perbaiki `list_school_ids()` yang query kolom tak ada (`SELECT school_id FROM schools` → `SELECT id`) — bug laten, pemanggilnya hanya fallback SEED/internal |
| `kitchen-qc/app/api.py` | `GET /v1/schools` baru (auth `_authed`, pola sama seperti `GET /v1/sppg`), return `{items: SchoolRecord[]}` |
| `kitchen-qc/tests/test_api_layar_backend.py` | `test_16_17_sppg_school` diperluas: GET daftar berisi nama + sppg_id + kuota + status; GET tanpa key → 401 |
| `docs/api/openapi.yaml` | `GET /v1/schools` (`listSchools`, 200/401, `SchoolRecord[]`); ralat summary POST (`Daftar sekolah` → `Daftarkan sekolah`) |
| `docs/api/bruno/meal-qc/batch/listSchools.bru` | request Bruno baru (seq 48, pola `listSppg.bru`) |
| `frontend/owner/src/api.ts` | `listSchools()` + tipe `SchoolRow` |
| `frontend/owner/src/api.js` | `listSchools` (duplikat JS lama penutup `api.ts`; test `test_controlroom_*` membaca file ini, keduanya wajib sinkron) |
| `frontend/owner/src/App.tsx` | `schoolList` + `useEffect([page])` auto-muat saat tab Kelola dibuka; `schoolLabel(id)` = `nama · id`; `schoolOpts` = endpoint ∪ agregasi ∪ batch; impor `SchoolRow` + `listSchools` |
| `docs/specs/F13-pendaftaran-sekolah.md` | v0.2: endpoint + test + verifikasi baru |
| `docs/05-TRACEABILITY.md` | baris F13 + Master data: `GET /v1/schools`, Q-KELOLA-1 RESOLVED |

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://… .venv/bin/python -m pytest kitchen-qc/tests/test_api_layar_backend.py -q -p no:cacheprovider
```
Hasil: **31 passed**.

```bash
cd frontend/owner && npx tsc --noEmit --skipLibCheck --declaration false
```
Hasil: file sentuhan bersih; 1 pra-eksis `shadcn/tooltip.tsx → @radix-ui/react-tooltip` (tak terkait).

```bash
curl GET /v1/schools (backend :8017, kode baru)
```
Hasil: `200 {"items":[{"id":"SCH-EBB2AE","nama":"SDN 09 Menteng","sppg_id":"SPPG-01","kuota_porsi_per_hari":180,"status":"terdaftar"}]}`.

Snapshot chrome-devtools tab Kelola: `combobox "School"` → `option "SDN 09 Menteng · SCH-EBB2AE"` + `option "Lainnya (ketik manual)…"`. Screenshot sesi ini (catatan: screenshot user berikutnya menunjukkan tab Decisions skeleton — itu DB dev kosong 0 batch, bukan regresi; bukti dropdown ada di snapshot, bukan di gambar).

```bash
cd frontend/owner && npm run build
```
Hasil: `✓ built in 6.26s`.

## 4. Keputusan

- **GET tanpa filter/pagination, `ORDER BY nama`.** Alasan: skala sekolah per SPPG kecil; pola sama dengan `GET /v1/sppg` (tanpa limit). Alternatif ditolak: query `?sppg_id=` — belum ada kebutuhan, tambah bila dropdown lintas-SPPG membingungkan.
- **Label `nama · id`, value tetap `id`.** Alasan: kontrak `POST /v1/batches.school_id` tak berubah; nama hanya display. Fallback ID mentah bila nama kosong (data agregasi/batch lama tanpa record sekolah).
- **Auto-muat saat tab dibuka + tombol "Muat SPPG" tetap.** Alasan: user tak perlu klik manual; tombol dipertahankan untuk refresh eksplisit (kontrak perilaku lama).
- **`api.js` + `api.ts` dua-duanya ditambah.** Alasan: `api.js` masih diimpor `App.tsx`/`SupplierDashboard.tsx` (Vite resolve `.js` dulu → menutupi `.ts`; tanpa ini halaman blank `listSchools is not defined`); test controlroom membaca `api.js`, test NL membaca `api.ts`. Jangka panjang: hapus salah satu (di luar skop).
- **Perbaiki `list_school_ids` sekalian.** Alasan: query kolom `school_id` yang tak ada di tabel `schools` (kolomnya `id`) — pasti 500 bila terpanggil; satu baris, akar yang sama.

## 5. Open question

- `Q-KELOLA-2` (masih terbuka, dari work log sebelumnya) — opsi SPPG hanya dari `GET /v1/sppg` + agregasi. Penentu: owner.

## 6. Yang dilewati (wajib bila ada)

- Full pytest suite tidak dijalankan (hanya `test_api_layar_backend.py`, 31 passed); perubahan backend terisolasi master-data, tanpa migrasi skema.
- Screenshot visual dropdown terisi tidak diambil sebagai file (verifikasi via snapshot aksesibilitas tree); screenshot user berikutnya justru menunjukkan tab Decisions skeleton karena DB dev kosong — bukti dropdown ada di snapshot §3, bukan di gambar.
- Data seed dev (`schools`/`batches`) hilang antar sesi (DB di-reset); verifikasi pakai POST manual + bukan seed_demo penuh.

## 7. Next step

- [x] Endpoint + store + test + openapi + bruno
- [x] FE `api.ts`/`api.js` + dropdown nama + auto-muat
- [x] Spec F13 v0.2 + traceability + work log
- [ ] Putuskan `Q-KELOLA-2` (opsi SPPG)
- [ ] Commit perubahan ini
- [ ] Jangka panjang: hapus duplikat `api.js`/`api.ts` owner

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| `GET /v1/schools` + `list_schools` (`store.py`, `api.py`) | `test_api_layar_backend.py::test_16_17_sppg_school` (31 passed) | Dropdown sekolah kembali ID mentah; query lama `list_school_ids` 500 bila terpanggil |
| Dropdown nama sekolah owner (`App.tsx`, `api.ts`, `api.js`) | `tsc` + `vite build` + snapshot `option "SDN 09 Menteng · SCH-EBB2AE"` | Opsi tak bernama / halaman blank bila `api.js` tak sinkron |
| Kontrak F13 (`openapi.yaml`, `listSchools.bru`, spec, traceability) | `verify_docs.py --fast` (work log ini lolos) | Kontrak vs implementasi drift; Bruno tak mencakup endpoint baru |
