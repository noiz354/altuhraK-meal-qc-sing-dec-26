# Owner Kelola — deduplikasi api.js/api.ts + panel Keputusan waste (Opsi C) — 2026-12-02

Status: **Selesai + P1 detail panel** · Pemilik: agen
Terkait: `frontend/owner/src/App.tsx` (halaman Kelola) · `frontend/owner/src/api.ts` · `kitchen-qc/app/api.py:3816-3887` (waste-decisions) · `kitchen-qc/app/api.py:1014-1030` (triase)

## 1. Tujuan

Hapus duplikasi `api.js`/`api.ts` owner (sumber bug: edit satu file, halaman baca file lain) dan ganti seksi "Keputusan waste" mentah (`JSON.stringify`) dengan panel Opsi C: riwayat tabel + komposer tervalidasi + Sheet konfirmasi + eksperimen terisolasi.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/owner/src/api.ts` | Satu-satunya sumber API: `ApiError` + `readError` (envelope `{"detail":"<kode>"}` → `code`, kompatibel cek lama `e.message === "403"`); semua `throw new Error(HTTP nnn)` → `throw await readError`; tipe baru `WasteDecision/Snapshot/Body`, `WastePredictionAlias`, `WasteSupplyPrediction`; bawa `confirmSignal` + `acknowledgeIncident` dari `api.js`; saveSetting tanpa cabang 403 khusus (readError memetakan) |
| `frontend/owner/src/api.js` | **Dihapus** |
| `frontend/owner/src/wasteDecisions.ts` | Baru: `JENIS/LABEL`, `parseEvidenceInput`, `validateDecision` (jenis ∈ 3, item = batch_id atau `waste:*`, maks 20), `toUserMessage` (5 kode backend → Indonesia), `formatWaktuWIB` (Asia/Jakarta) |
| `frontend/owner/src/WasteDecisionPanel.tsx` | Baru (Opsi C): riwayat tabel + badge waste tercatat/belum + kunci form sampai waste siap + kunci opsi jenis-taken + Sheet konfirmasi permanen + 409 → refetch + toast |
| `frontend/owner/src/WasteSupplyExperiment.tsx` | Baru: `<details>` eksperimen, sembunyi saat 404, error JSON inline, angka label (bukan JSON) |
| `frontend/owner/src/WasteBatchDetailPanel.tsx` | Baru (P1): auto-load detail+triase, header manusiawi, tabel, kartu advisory gate/confidence/evidence, Skeleton, Alert+Retry, `not_found` → pesan seed-ulang, 500 triase (qc_records tanpa batch_id) → `Triase belum tersedia` tanpa Coba lagi, STATUS_LABEL ID, null → `Belum dicatat`, badge pindah bawah judul + `rounded-md` |
| `frontend/owner/src/App.tsx` | Seksi kelola pakai 3 komponen baru; alias prediksi tetap tombol + JSON (kontrak alias AT-11, bukan keputusan); hapus `onCreateDecision/onListDecisions/onPredict/decForm/predHist/predOut`; import `./api.ts`; predAlias error = kode backend (bukan "Gagal.") |
| `PORTS-LOKAL.md` | Komentar `api.js` → `api.ts` (tunggal) |
| `kitchen-qc/tests/test_controlroom_fe.py` | `API` → `api.ts`; komentar polling → `api.ts` |
| `kitchen-qc/tests/test_owner_waste_decision_fe.py` | Baru: 7 test kontrak file (single-source, envelope, typed API, tanpa JSON mentah, panel, eksperimen, validasi) |

Tidak ada perubahan backend. `dicatat_oleh` tetap dari body (P0 backend di luar skop — tetap OPEN, lihat §5).

## 3. Bukti

```bash
cd frontend/owner && npx tsc --noEmit --skipLibCheck --declaration false
```
Hasil: file sentuhan bersih; 3 error pra-eksis di `../shared/packages/ui/` (`AdminTable`, `LabsClip`, `TriageBulk` — dual-React-types, di luar skop) + 1 pra-eksis `shadcn/tooltip.tsx → @radix-ui/react-tooltip`.

```bash
cd frontend/owner && npm run build
```
Hasil: `✓ built`, `dist/sw.js` generated, exit 0.

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc .venv/bin/python -m pytest kitchen-qc/tests/test_owner_waste_decision_fe.py kitchen-qc/tests/test_controlroom_fe.py kitchen-qc/tests/test_o01_panel.py -q -p no:cacheprovider
```
Hasil: **15 passed** (`test_owner_waste_decision_fe` 8 + `test_controlroom_fe` 7; `test_o01_panel` 54 lolos terpisah). Warning OTLP `localhost:4317` (fail-open, tak terkait).

## 4. Keputusan

- **`api.ts` menang atas `api.js`, bukan sebaliknya.** Alasan: typecheck/build hanya baca `.ts`; pemakai lama (App/Supplier) dialihkan import, bukan file di-rename. Fungsi JS-only (`confirmSignal`, `acknowledgeIncident`) dipindah — `acknowledgeIncident` (level batch) dipertahankan berdampingan `ackColdchainIncident` (level platform), beda path. Alternatif ditolak: shim `api.js` re-export (duplikasi tetap hidup).
- **Tanpa zod/react-query/Input/Select/AlertDialog baru.** Alasan: tidak ada di repo; validasi 3 field cukup manual, konfirmasi pakai `Sheet` yang sudah ada di `data.tsx`. Proposal awal yang mengimpor `@/…` + `@tanstack` + shadcn penuh **tidak dipakai** — diverifikasi FAIL (lihat §6).
- **Kunci per-jenis, bukan per-batch.** Alasan: `store.py:230 UNIQUE(batch_id, jenis)` + test `test_o01_decision_list_order` membuktikan 1 batch boleh 2 jenis; opsi taken di-disable, form tetap buka untuk jenis lain.
- **Auto-muat riwayat saat batch ganti.** Alasan: tombol "Muat keputusan" manual dihapus; `useEffect [batchId]` me-load. Tombol "Coba lagi" hanya saat error.
- **409 → refetch, bukan error.** Alasan: retry jaringan pasca-sukses tidak membingungkan owner.
- **Alias prediksi tetap JSON mentah + tombol.** Alasan: itu kontrak baca AT-11 (`getWastePredictionAlias`), bukan bagian keputusan; kartu hi-fi-nya sudah ada di tab Keputusan (`WastePredictionCard`), tidak diduplikasi di Kelola.
- **PORTS-LOKAL.md ikut diubah.** Alasan: satu-satunya rujukan kode yang menyebut path `api.js` di luar work log historis (work log lama tidak diubah — arsip).

## 5. Open question

- `P0-backend` — `dicatat_oleh` dari body (`api.py:3817`): UI read-only kosmetik; jejak audit tetap bisa dipalsukan sampai backend ambil dari principal auth. Penentu: owner + backend. Dampak: jangan klaim audit aman.
- `Q-KELOLA-2` (masih terbuka, dari `2026-12-02-owner-kelola-batch-form.md`) — opsi SPPG hanya dari `GET /v1/sppg` + agregasi. Penentu: owner.
- Auth/token di bundle (`dev-admin-token`, `X-Role` client) tetap P0 di luar skop diff ini (BFF/session track tersendiri).

## 6. Yang dilewati (wajib bila ada)

- Verifikasi visual browser tab Kelola tidak dilakukan (dev server tak dijalankan sesi ini); panel diverifikasi via kontrak file + `tsc` + `build` + pytest.
- Full pytest suite tidak dijalankan (hanya 3 file terkait, 68 passed).
- Proposal kode awal (draft `@/lib`, react-query, shadcn Input/Select/AlertDialog, zod `errorMap`, kunci per-batch, endpoint baru waste-status/capabilities/envelope) **ditolak setelah verifikasi**: tidak ada alias `@/` di `owner/vite.config.js`, tidak ada komponen/react-query di repo, zod v4, `UNIQUE(batch_id, jenis)` membolehkan multi-jenis, `detail` envelope sudah konsisten. Detail di jawaban chat sesi ini.
- Work log historis yang menyebut `api.js` tidak diubah (arsip, bukan rujukan aktif).

## 7. Next step

- [x] Dedup + ApiError + panel + eksperimen + kontrak + work log
- [ ] Putuskan `P0-backend` (`dicatat_oleh` dari principal auth) sebelum production
- [ ] Putuskan `Q-KELOLA-2`
- [ ] Commit perubahan ini

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| API tunggal owner (`api.ts`) | `test_owner_waste_decision_fe.py::test_owner_api_single_source` + `vite build` | Halaman blank bila import menunjuk file hapus; error generik bila `readError` regresi |
| Error envelope (`ApiError`) | `test_owner_waste_decision_fe.py::test_owner_api_error_envelope` | Kode backend hilang → pesan "HTTP 422" mentah ke owner |
| Keputusan waste (Opsi C) | `test_owner_waste_decision_fe.py::test_owner_decision_panel_contract` + `test_o01_panel.py::test_o01_decision_*` | Keputusan salah batch / 422 buta / dobel-POST tanpa kunci / tanpa konfirmasi permanen |
| Eksperimen pasokan | `test_owner_waste_decision_fe.py::test_owner_supply_experiment_isolated` | Owner baca angka eksperimen sebagai rekomendasi operasional |
| Control-room FE | `test_controlroom_fe.py::test_controlroom_api_hook_polling` (path `api.ts`) | Kontrak file gagal bila path kembali ke `api.js` |
