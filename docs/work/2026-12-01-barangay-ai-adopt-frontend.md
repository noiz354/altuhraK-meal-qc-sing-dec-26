# Bedah BARANGAY_AI → Adopsi ke Frontend Meal QC — 2026-12-01

Status: **Selesai** · Pemilik: agen
Terkait: `frontend/` (7 PWA peran + `shared/`), sumber clone: `adopt/BARANGAY_AI` (commit `f98b7e2`, PR #196)

## 1. Tujuan

Clone `git@github.com:Chis132060/BARANGAY_AI.git` ke `./adopt/BARANGAY_AI/` dan bedah **satu per satu** apa yang bisa dibawa (adopt) ke frontend Meal QC yang ada di `frontend/` (React 19 + Vite 6 + Dexie + Workbox, tanpa Next.js/Supabase/Tailwind).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `adopt/BARANGAY_AI/` | Clone dangkal (`--depth 1`, commit `f98b7e2`); artefak riset, tidak masuk `git add` Meal QC |
| `docs/work/2026-12-01-barangay-ai-adopt-frontend.md` | Laporan bedah adopt ini (tidak mengubah kode frontend) |

Catatan clone: direktori `./adopt/` sudah ada dan terisi repo riset lain, jadi clone dilakukan ke `adopt/BARANGAY_AI/` (bukan menimpa `./adopt/`).

## 3. Bukti

```bash
git clone --depth 1 git@github.com:Chis132060/BARANGAY_AI.git ./adopt/BARANGAY_AI
git -C ./adopt/BARANGAY_AI log --oneline -3
find ./adopt/BARANGAY_AI/apps ./adopt/BARANGAY_AI/components ./adopt/BARANGAY_AI/packages -not -path '*/node_modules*'
```

Hasil: `f98b7e2 Merge pull request #196 ...`; struktur frontend sumber = 2 app Next.js 14 (`apps/admin-portal`, `apps/resident-pwa`) + `components/layout/Sidebar.tsx` (1 file) + `packages/shared-types`. Tiga eksplorasi baca-penuh selesai: 22 file PWA offline/kamera/push (3.685 baris), 19 file admin portal (3.985 baris), inventarisasi kamera/QR/PDF/push/library (73 file `lucide-react`, `recharts`/`date-fns` 0 import, `@tanstack/react-query` hanya provider).

## 4. Keputusan — matriks adopt

Legenda: **ADOPT** = bawa pola/kode (port, bukan copy mentah) · **BAGIAN** = ide/pola saja · **TOLAK** = tidak cocok (stack/domain/keamanan).

```mermaid
flowchart TB
  subgraph B["BARANGAY_AI (Next 14 + Supabase)"]
    OFF["Offline: ConnectionBanner, OfflineStatusCenter, OfflineSyncRunner, public-snapshots, document-drafts, storage-health, outbox (doc/support/reads/intents)"]
    CAM["CameraCapture + capture-quality.cjs + id-image-validation.cjs"]
    QR["QRScanner (html5-qrcode)"]
    PDF["pdfjs-dist + mammoth dynamic import, reference-guide.ts hand-rolled PDF"]
    PUSH["NotificationOnboarding + subscribe route + worker push handler"]
    UI["AdminTable, PageHeader, Sidebar/Header, CertificateTemplateModal, ResidentCsvImport, RequestsTable workflow"]
    VAL["registration-validation.cjs, request-receipt.ts, id-text-classification.cjs"]
    STT["useSTT (Web Speech), useTTS (server dulu, lalu speechSynthesis)"]
  end
  subgraph K["Frontend Meal QC (Vite + React 19)"]
    SH["shared/packages: networking/outbox, dexieSync, useConnectivity, audio/useAudioRecorder, camera/HlsPlayer, ui, states, layout, forms, schemas"]
    APP["7 app peran: owner/dapur/sekolah + public/sopir/admin/medis (SPEC)"]
  end
  OFF -->|sudah ada, selaraskan| SH
  CAM -->|ADOPT ke shared/camera| SH
  QR -->|TOLAK layar dapur| APP
  PDF -->|ADOPT parsial| APP
  PUSH -->|ADOPT pola, backend dulu| APP
  UI -->|BAGIAN| APP
  VAL -->|ADOPT logika| SH
  STT -->|sudah ada MediaRecorder, tambah fallback| SH
```

### 4.1 ADOPT langsung (portabel, deps kecil)

| Sumber | Tujuan | Catatan port |
|---|---|---|
| `resident-pwa/lib/capture-quality.cjs` (23 baris, pure CJS) — `assessCapture()` heuristik gelap/terang/blur/resolusi, eksplisit "peringatan saja" | `frontend/shared/packages/camera/` (baru) untuk foto sisa Q1–Q4 di `dapur/` | Tanpa deps; panggil `getImageData` setelah resize, tampilkan warning tapi tetap izinkan kirim. **Sudah sejalan** dengan prinsip "foto bukan bukti" (P4). |
| `resident-pwa/lib/id-image-validation.cjs` (38 baris) — sniff header PNG/JPEG/WebP → dimensi, tanpa library gambar | Validasi klien di `dapur/` sebelum `POST /v1/qc/photos` (8 MB limit backend §6) | Tukar `Buffer` → `Uint8Array`/`FileReader`; batas `min 640×400, max 40 MP` tinggal diselaraskan dengan `m1.precheck()` (jangan dua sumber kebenaran untuk ambang — backend tetap otoritas). |
| `resident-pwa/lib/registration-validation.cjs` (41 baris) — `registrationFieldErrors` step-scoped, `validateIdFile`, pola PH mobile `^09\d{9}$`, DOB round-trip check | `frontend/shared/packages/forms.ts` sudah ada — tambah validator `id/phone/dob` untuk onboarding `sekolah/` + form aduan `public/` | Pola regex `unicode \p{L}` dan step-scoping bisa dicopy; ganti `Purok [1-7]` → label domain SPPG. |
| `resident-pwa/lib/request-receipt.ts` — `formatRequestReference()` (UUID→label `TS12-…`, invalid→"Pending server confirmation"), `isValidIdRequirement()` | Receipt/klip insiden `dapur/` + bukti redistribution `owner/` | Murni, tanpa deps. Jaga komentar "label, bukan nomor resmi". |
| `admin-portal/components/ui/AdminTable.tsx` (12 baris) + `components/ui/PageHeader.tsx` (46 baris) | `frontend/shared/packages/ui/` (sudah ada) — tambah `.admin-table-frame` + header halaman konsisten | Murni React; sejak 2026-12-01 Tailwind/shadcn/lucide diperbolehkan (AGENTS.md §3) — pakai token shadcn langsung, petakan ke `design-tokens.css` via `@theme`. |
| `admin-portal/app/(dashboard)/residents/components/ResidentCsvImport.tsx` — parser CSV quote-aware + validasi header persis + dedupe + template `Blob` | `sekolah/` (daftar siswa/porsi) atau `admin/` (impor master) bila dibutuhkan | Parser portabel penuh; endpoint import harus lewat `X-Api-Key` FastAPI, bukan Server Action. |
| `admin-portal/lib/pdf/reference-guide.ts` (125 baris, hand-rolled PDF, tanpa `jspdf`) | Ekspor panduan/SOP `owner/`/`admin/` | Tanpa deps sama sekali; cocok untuk bundle PWA kecil. |
| PWA `next.config.js` runtime caching (4 aturan) + `RESIDENT_PWA_OFFLINE_CACHE.md` | `vite.config.js` (Workbox) di semua app | Idenya sudah benar di Meal QC (`/v1/` = `NetworkOnly`); dari audit BARANGAY ambil daftarnya: CacheFirst `/_next/static/`, SWR media publik, **kecualikan** rute auth/`/api/`/data pribadi. Meal QC sudah precache `js/css/html/png/svg` — tinggal tambah aturan media + cap nyata. |
| `app/~offline/page.tsx` (86 baris) + `lib/offline/public-snapshots.ts` (allowlist key, TTL ≤24 jam, stale-label) | Halaman fallback offline di semua app + snapshot publik (menu, status batch) | Meal QC belum punya halaman offline; **allowlist pola** (hanya data publik, dilarang cache data pribadi) wajib dipertahankan. |
| `components/offline/ConnectionBanner.tsx` (22 baris) + `TopBar.tsx` status pill | `shared/packages/networking/` — sudah ada `useConnectivity`; tambah banner opt-in per layar lapar | Copy teksnya relevan ("request dihitung terkirim hanya setelah server konfirmasi"). |

### 4.2 ADOPT pola, backend dulu (frontend saja tidak cukup)

| Sumber | Tujuan | Prasyarat |
|---|---|---|
| `lib/offline/*` outbox per-entitas: `document-outbox` (cap 20/user, eksponen `min(15 mnt, 30 dtk·2^attempt)`, klasifikasi error permanen → `needs_attention`), `support-outbox` (idempotency via `client_operation_id` + deteksi `23505` duplikat), `document-drafts`, `storage-health` probe, `OfflineSyncRunner` (probe auth nyata, bukan `navigator.onLine` — komentar: captive portal) | Meal QC **sudah punya** ekuivalennya: `shared/packages/networking/outbox.ts` + `dexieSync.ts` + `useConnectivity.ts` (Idempotency-Key wajib, backoff) | Yang **bisa dibawa**: (a) klasifikasi error permanen vs retryable, (b) probe koneksi nyata sebelum sync, (c) probe `navigator.storage.persisted()/estimate()` untuk warning penyimpanan, (d) aturan "draft terpisah dari outbox", (e) pemisahan DB per jenis (`-v1` per modul). **Jangan** diduplikat — extend `outbox.ts` yang ada. |
| `components/onboarding/NotificationOnboarding.tsx` + `app/api/notifications/subscribe/route.ts` + `worker/index.ts` (push→`showNotification`, tap→focus/open) | Notifikasi eskalasi ke `owner/`/`medis/` (F06/F29), status antar `sopir/` | Aplikasi butuh: tabel `push_subscriptions` + endpoint subscribe di FastAPI + VAPID key + pengirim server (`web-push`) — **tidak ada satu pun hari ini**. Frontend `NotificationOnboarding` portabel setelah backend ada. ⚠️ Di sumbernya `lib/push.ts` **orphan** (0 importer) — jangan tiru: pengirim server wajib ditulis dan dites. |
| `useTTS` dua-tingkat (server `/api/tts` dulu → `speechSynthesis` fallback; penanganan iOS autoplay `blocked` vs `failed`) | F03 FR-2 (TTS konfirmasi 2 kalimat) di `dapur/` — saat ini **PARTIAL** (adaptor ada, butuh model TTS pada gateway aktif, P1) | Degradasi ke suara browser boleh sebagai fallback UX, tapi labelnya harus jujur (bukan klaim TTS model). iOS silent-refusal timeout 2,8 dtk layak dicopy. |
| `InboundFormCard`-style: satu server action idempoten dipakai ulang (komentar: hindari multi-insert yang bisa partial) + `crypto.randomUUID()` per form + cegah double-submit | Alur keputusan `owner/` (revisi menu, redistribusi, eskalasi) | Backend FastAPI sudah punya pola idempotency sebagian (`flowGuard.ts` di frontend); pola "satu entry-point idempoten per aksi" bisa ditegakkan juga di endpoint keputusan. |

### 4.3 BAGIAN — ide saja, jangan copy struktur

| Sumber | Ide yang diambil | Yang tidak diambil |
|---|---|---|
| `hooks/useSTT.ts` (Web Speech `SpeechRecognition`, hanya hasil final, pemetaan bahasa `ceb→fil-PH`) | Fallback STT lokal gratis di `dapur/` bila gateway STT tak tersedia (P1: model lokal boleh bila owner setuju — catat di work log + ADR) | Jalur utama tetap gateway; Web Speech = keterbatasan konfigurasi, bukan klaim built. |
| `admin-portal` `Sidebar` + `Header` (nav terfilter permission, badge antrean live, pencarian `Ctrl+K`, notifikasi turunan) | Pola badge/antrean untuk `admin/`/`medis/` | Seluruh data dari Supabase Realtime — Meal QC pakai polling/`fetch` + cache; struktur `hasPermission` portabel, sumber data tidak. |
| `DashboardRealtime` (subscribe→`router.refresh()`) | Pola "subscribe lalu invalidate" | `router.refresh()` = Server Components Next — tidak ada padanan Vite; pakai hook `refresh()` manual seperti `useSettings` yang sudah ada. |
| `RequestsTable` (687 baris) — state machine pembayaran + gate biaya + modal pickup | Pola "tai state machine eksplisit + modal sebelum aksi berbiaya" untuk alur redistribusi/keputusan owner | Jangan bawa: pembayaran GCash, kolom `form_data`, `prompt()` untuk alasan penolakan (anti-pattern), pemakaian `confirm()/alert()`. |
| `CertificateTemplateModal` + print | Pola preview→print untuk laporan owner | Selalu lewat PDF/export resmi, bukan template HTML BARANGAY. |
| `nav-badges` (`NAV_BADGES_CHANGED`, hitung aktif vs tak terlihat, perfahankan angka terakhir saat error) | Badge bottom-nav/tab di `sekolah/`/`sopir/` (tombol aksi cepat) | Realtime Supabase — Meal QC tanpa realtime harus polling ringan; simpan "last confirmed" seperti pola ini. |
| Ditolak: Next App Router, Server Actions, `middleware.ts`, `next/link` | — | Tetap Vite + React 19 + nginx (§8A / `frontend/Dockerfile.frontend`). **Tailwind/shadcn/lucide diperbolehkan** (keputusan owner 2026-12-01, AGENTS.md §3): pola komponen, `PageHeader`, `AdminTable`, helper `cn()` dan utility Tailwind dari BARANGAY boleh dibawa; token tetap dari `docs/design-system/` via `@theme`. |
| Supabase (`lib/supabase/*`, PostgREST, Storage, Realtime, cookies SSR) | — | Backend Meal QC tetap FastAPI + PostgreSQL/psycopg. Tidak ada yang dibawa kecuali pola "client/server/admin terpisah". |
| `lib/push.ts` (orphan), `@tanstack/react-query` (provider tanpa query), `recharts`/`date-fns` (0 import), `id-text-classification.cjs` (orphan), `@barangay/shared-types` (0 import) | Pelajaran: jangan bawa dead code/dep | Meal QC tidak butuh keempatnya; `zod` kita sudah cukup. |

### 4.4 Catatan bug/kelemahan yang ditemukan di sumber (jangan ditiru)

- `lib/push.ts` tidak punya importer — push UI mati secara efektif.
- `BottomNav`/`QRScanner` `useEffect` bergantung pada identitas `onScan`/`refresh` — risiko restart loop bila callback tidak stabil (Meal QC: `useCallback` untuk handler yang diteruskan ke `shared/`).
- `RequestsTable` memakai `prompt()` untuk alasan penolakan GCash dan `confirm()/alert()` untuk aksi destruktif — tidak sesuai kontrak UX Meal QC (`04-UX-SPEC.md`: state eksplisit, konfirmasi terstruktur).
- Tabel ikon push `worker/index.ts` menunjuk path yang tidak ada di `public/icons/` — placeholder yang belum sinkron.

## 5. Open question

- `Q-adopt-01` — Apakah Web Push (VAPID + tabel `push_subscriptions` + pengirim server `web-push`) mau dimasukkan sebagai fitur resmi (dengan flag + lab?) atau cukup notifikasi in-app untuk eskalasi `medis/`? Menentukan apakah `NotificationOnboarding` diimplementasikan di frontend atau ditunda sampai backend ada.
- `Q-adopt-02` — Apakah `capture-quality` + `id-image-validation` versi port boleh menjadi validator klien resmi untuk foto Q1–Q4 (backend tetap otoritas ambang), atau cukup eksperimen di `dapur/`? Menentukan lokasi (`shared/packages/camera/` vs ad-hoc di `dapur`).
- `Q-adopt-03` — Untuk impor CSV masal (siswa/porsi/menu), apakah ada kebutuhan nyata hari ini? Fitur ini diusulkan **ditunda** sampai endpoint impor backend ada — tanpa backend, parser CSV tidak ada gunanya.

## 6. Yang dilewati

- **Implementasi kode adopt** — tugas ini hanya bedah + laporan. Alasan: adopt memerlukan keputusan owner (Q-adopt-01..03) dan perubahan API; kode tanpa keputusan = menebak. Tindak lanjut: pilih baris §4.1 yang disetujui → implementasi + test mengikuti pola `verify_docs.py §8`.
- **Bedah `apps/api` (Python FastAPI/GraphQL) dan `services/ai` BARANGAY** — di luar lingkup "frontend". Tindak lanjut: tugas terpisah bila backend BARANGAY ingin dievaluasi terhadap `kitchen-qc/`.
- **`lib/ai/*` (policy grounding, Sora agent, conversation memory), middleware auth, dan audit/verification dari admin-portal** — backend/Supabase-coupled; dicatat ringkas di §4.3 tanpa bedah penuh.
- **Menjalankan/build aplikasi BARANGAY** — tidak diverifikasi bisa build; laporan berbasis baca file penuh. Tindak lanjut: `npm ci && npm run build:admin` bila perlu bukti runtime.

## 7. Next step

- [ ] Putuskan Q-adopt-01..03 dengan owner.
- [ ] Implementasi §4.1 yang dipilih sebagai satu PR per item (mulai `capture-quality` → `shared/packages/camera/`), dengan test di `kitchen-qc/tests/test_prototype_contracts.py` untuk kontrak JS.
- [ ] Extend `shared/packages/networking/outbox.ts` dengan klasifikasi permanen-vs-retryable + probe koneksi + `storage-health` dari §4.2, bukan duplikasi modul baru.
- [ ] Update `docs/05-TRACEABILITY.md` + work log implementasi bila ada adopt yang disetujui (status fitur naik hanya dengan bukti test).

## 8. Dampak per fitur

Tidak ada kode frontend yang diubah pada tugas ini, jadi tidak ada fitur yang disentuh. Tabel ini mencatat dampak **bila adopt diimplementasikan** (calon baris untuk work log implementasi):

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F01 foto ompreng → verdict (validasi klien `capture-quality`/`inspectImage`) | `kitchen-qc/tests/test_golden_f01.py::test_golden_f01` + kontrak JS `test_prototype_contracts.py` | Foto gelap/blur lolos tanpa peringatan → verdict AI tidak andal; ambang klien vs `m1.precheck()` bisa divergen |
| Offline outbox & sync (`sekolah`/`dapur`) | `kitchen-qc/tests/test_prototype_contracts.py::test_offline_contract` (dicari saat implementasi) | Data lapangan hilang/duplikat saat sinyal buruk; pengguna mengira sudah terkirim |
| Web Push eskalasi (`owner`/`medis`) | (belum ada — butuh endpoint backend dulu) | Eskalasi insiden tidak sampai ke yang bertugas tepat waktu |
| CSV import (`admin`) | (belum ada) | Data siswa/porsi salah impor tanpa validasi → laporan owner keliru |
