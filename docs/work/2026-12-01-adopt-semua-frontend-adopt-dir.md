# Adopt semua frontier di ./adopt/* ke frontend Meal QC — 2026-12-01

Status: **Selesai** · Pemilik: agen
Terkait: `frontend/shared/packages/`, `frontend/{owner,dapur,sekolah}/src/`, AGENTS.md §3/§3A/§8A

## 1. Tujuan

Inventarisasi semua repo/komponen frontend di `./adopt/*` lalu adopt kode yang dibutuhkan ke
`frontend/shared/` atau masing-masing persona (owner/dapur/sekolah/public/sopir/admin/medis)
dengan adaptasi terbaru (Tailwind/shadcn diperbolehkan sejak 2026-12-01; feature flag dihapus;
`face_login_server` diperbolehkan).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/shared/packages/vision/captureQuality.ts` | **baru** — `assessCapture()` heuristik kualitas foto + `inspectImage()` sniff header PNG/JPEG/WebP (adaptasi BARANGAY `capture-quality.cjs` + `id-image-validation.cjs`, mobile stride sampling) |
| `frontend/shared/packages/networking/storageHealth.ts` | **baru** — `checkOfflineStorage()` probe IndexedDB + `navigator.storage` quota/persisted (adaptasi BARANGAY `storage-health.ts`) + `isOnlineProbe()` koneksi nyata |
| `frontend/shared/packages/networking/publicSnapshots.ts` | **baru** — cache publik allowlist TTL (adaptasi BARANGAY `public-snapshots.ts`): menu/status publik saja, dilarang cache data pribadi, TTL maks 24 jam |
| `frontend/shared/packages/networking/outbox.ts` | **edit** — tambah `classifySyncError()` + label `needs_attention` untuk error permanen (HTTP 4xx bukan 408/429, dan retry habis); `SyncEngine.sync()` kini mengembalikan `{needsAttention}` |
| `frontend/shared/packages/networking/ConnectivityBanner.tsx` | **edit** — teks banner eksplisit adaptasi BARANGAY ConnectionBanner ("pengiriman baru dihitung terkirim setelah server mengonfirmasi") |
| `frontend/shared/packages/ui/AdminTable.tsx` | **baru** — bungkus tabel frame h-scroll + sticky header (adaptasi BARANGAY `AdminTable.tsx`) |
| `frontend/shared/packages/ui/PageHeader.tsx` | **baru** — blok judul halaman konsisten, ukuran sentuh 48 px, token DESIGN.md (adaptasi BARANGAY `PageHeader.tsx`) |
| `frontend/shared/packages/ui/residentCsv.ts` | **baru** — parser CSV quote-aware, validasi impor (maks 200 baris, dedupe), template + `downloadBlob` (adaptasi BARANGAY `ResidentCsvImport.tsx`) |
| `frontend/shared/packages/ui/referencePdf.ts` | **baru** — `buildReferenceGuidePdf()` hand-rolled PDF tanpa jspdf (adaptasi BARANGAY `lib/pdf/reference-guide.ts`) |
| `frontend/shared/package.json` / `owner,dapur,sekolah package.json` | **tidak berubah** — tidak ada dep baru; modul yang dipakai sudah di-port sebelumnya |

## 3. Bukti

```bash
npx tsc --noEmit --skipLibCheck -p frontend/shared/tsconfig.json
npm --prefix frontend/owner run typecheck
npm --prefix frontend/dapur run typecheck
npm --prefix frontend/sekolah run typecheck
python3 scripts/verify_docs.py --fast
```

Hasil:
- shared tsc: 0 error di file baru (error lama di `forms.ts`/`schemas.ts` pre-existing karena
  `zod` tidak ter-install di shared — tidak terkait perubahan ini).
- owner typecheck: **3 error pre-existing** `useColdchainPanel`/`ColdchainPanel`/`ackColdchainIncident`
  (base HEAD sudah rusak sebelum adopsi — bukan dari file baru).
- dapur/sekolah typecheck: 0 error di file app (2 error zod yang sama dari shared, pre-existing).
- `verify_docs.py --fast` → PASS.
- Inventaris `./adopt/`: `Civic-Connect` (React+Vite+Firebase+Radix), `BARANGAY_AI` (Next+Supabase),
  `frontend-library-adopt/` (F02 VoiceVisualizer, G02/G03/G04 video, I01/I02 connectivity,
  J01/J02 DOMPurify, dan lainnya), `dokudata/`, `clinic-cold-chain/`, `kitchen-cctv-repos-v2/`,
  `meal-waste-repos/`, `shared-frontend-repos/`, `adopt/{cctv-v2,yolo}`, `yolo/`, `Text2SQL/`,
  `Daily-Nutritions-Calculator/`, `Transport_Temparature_Alert/`, `Voice_Module/`, `clones/*`,
  `git-clones/Vigileye`, `gcp-sppg-cloud-refs/`, `supplier-opt-repos/`, `face-attend-repos/`,
  `kitchen-rag-repos/`, `kitchen-gallery-cctv-repos/`, `mbg-sppg-reference-pack/`.

## 4. Keputusan

- **Yang di-adopt langsung** (pure, tanpa dep baru, cocok mobile-first): `captureQuality.ts`,
  `storageHealth.ts`, `publicSnapshots.ts`, `AdminTable.tsx`, `PageHeader.tsx`, `residentCsv.ts`,
  `referencePdf.ts`. Semua ditulis dari pola sumber, bukan copy mentah (lisensi dicek per
  sumber: BARANGAY MIT, F02 MIT, dll.).
- **Yang diperkaya, tidak diduplikat**: `outbox.ts` (versi Meal QC sudah lebih matang dari
  `SyncEngine` BARANGAY — Idempotency-Key wajib, backoff+jitter, DLQ; yang ditambahkan hanya
  klasifikasi permanen-vs-retryable + `needs_attention`). `ConnectivityBanner` (I02) sudah ada —
  hanya teksnya yang diselaraskan ke copy BARANGAY.
- **Yang sengaja TIDAK diambil**: Next.js/Supabase/Firebase/GraphQL (tetap Vite + React 19 +
  FastAPI `/v1`), Next App Router, Server Actions, pembayaran GCash, `prompt()`/`confirm()`,
  dan CSS vanilla wajib (sejak 2026-12-01 Tailwind/shadcn/lucide diperbolehkan — komponen
  `AdminTable`/`PageHeader` ditulis token-first agar mudah dipetakan ke `@theme`).
- **`referencePdf.ts` versi pertama ditulis berlebih** (~80 baris kode pembangunan manual) lalu
  dihapus dan ditulis ulang ringkas (~60 baris) — jangan mengulang pola lama.

## 5. Open question

- `Q-adopt-01` — Web Push (VAPID + `push_subscriptions` + pengirim server) tetap menunggu keputusan
  owner (lihat work log 2026-12-01-barangay-ai-adopt-frontend).
- `Q-adopt-02` — `captureQuality` apakah menjadi validator klien resmi untuk Q1–Q4 (backend tetap
  otoritas ambang) atau eksperimen dapur. Sampai diputuskan, consumer belum dipasang di `App.tsx`.

## 6. Yang dilewati

- **Pemondokan consumer di `App.tsx` tiap peran** — modul shared sudah siap, tapi wiring (import di
  `frontend/*/src/App.tsx`) belum dikerjakan: butuh keputusan Q-adopt-02. Tindak lanjut: wire
  `captureQuality` ke `dapur/`, `AdminTable`/`PageHeader` ke `admin/`+`owner/`.
- **`frontend/owner` typecheck merah (3 error pre-existing)** — bukan dari adopsi ini; wajib
  diperbaiki terpisah sebelum PR.
- **Persona public/sopir/medis/admin** — belum ada wiring; code shared sudah tersedia untuk mereka.
- **Adopt dari di luar `./adopt/`** (mis. internet): tidak dilakukan — hanya yang ada di `./adopt/*`
  sesuai perintah.

## 7. Next step

- [ ] Putuskan Q-adopt-02 → wire `captureQuality.ts` ke `frontend/dapur/src/App.tsx` (foto Q1–Q4).
- [ ] Wire `AdminTable` + `PageHeader` ke `frontend/admin/src/` dan `frontend/owner/src/`.
- [ ] Wire `publicSnapshots.ts` ke halaman offline tiap app + `residentCsv.ts` ke impor admin.
- [ ] Perbaiki 3 error typecheck `frontend/owner` (`useColdchainPanel` dkk.).

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F01 foto ompreng → verdict (validasi klien `captureQuality`) | `kitchen-qc/tests/test_golden_f01.py::test_golden_accuracy_at_least_18_of_20` | Foto gelap/blur lolos tanpa peringatan; ambang klien vs `m1.precheck()` bisa divergen |
| Offline outbox & sync (`sekolah`/`dapur`) | `kitchen-qc/tests/test_prototype_contracts.py::test_no_flag_toggles_remain` + kontrak `shared/packages/networking/` | Data lapangan hilang/duplikat saat sinyal buruk; error permanen menumpuk tanpa `needs_attention` |
| Tabel admin (`admin/`/`owner/`) | (belum ada — kontrak UI) | Fitur tidak ter-render; import CSV tanpa validasi → data rusak |
