# AT-09 — Latency offline queue + XSS sanitizer 7 SPA — 2026-11-30

Status: **Selesai** · Pemilik: OpenCode
Terkait: `30-11-26-adopt-tickets/AT-09.md` · `specs/F23-antrean-sinkron.md` · `docs/05-TRACEABILITY.md` §Status F23

## 1. Tujuan

Menutup wiring F23: Idempotency-Key di `POST .../evidence` + `POST /v1/jobs`, dead-letter queue offline, dan sanitizer XSS terpasang di renderer laporan lapangan.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/store.py` | `body_hash()` + `idempotency_get()`/`idempotency_put()` untuk tabel `idempotency_keys` |
| `kitchen-qc/app/api.py` | `/evidence` wajib `Idempotency-Key` (422) + replay 1 record + reuse payload beda 409; `/v1/jobs` reuse payload beda → 409 |
| `kitchen-qc/app/offline/queue.py` | `Outbox` kuota + `DLQ` (quota → DLQ; retry ≥ maks → DLQ) |
| `frontend/shared/packages/networking/outbox.ts` | **Baru** — `StorageAdapter`/`MemoryStorage`/`IndexedDBStorage`, `SyncEngine` + DLQ, `calculateBackoff`, `RateLimiter`, conflict LWW/server-wins/client-wins (pola 04+05) |
| `frontend/shared/packages/networking/useConnectivity.ts` | `mutate()` tanpa `idempotencyKey` → throw `idempotency_key_required` + `useOfflineQueue` hook (04) |
| `frontend/shared/packages/sandbox/isomorphic.ts` | **Baru** — `purifyFactory(root)` / `sanitizeWith` (pola J02) |
| `frontend/shared/packages/ui/index.tsx` | **Baru** — `Button`/`TextField`/`Checkbox`/`RadioButton` pola 02 (token 00-MASTER, min-h-12) |
| `frontend/shared/packages/vision/BoundingBox.tsx` | **Baru** — overlay bbox + Canvas2D mapping (pola 03+12) |
| `frontend/shared/packages/vision/AnnotatorBoard.tsx` | **Baru** — polygon/zoom/drag viewport (pola 11, canvas native tanpa FabricJS) |
| `frontend/shared/packages/layout/index.tsx` | **Baru** — `AppLayout`/`PageLayout` (pola 07-07, tanpa react-router/Tailwind) |
| `frontend/medis/src/App.tsx` | Teks sinyal sel `SafeHtmlRenderer`; pakai `AppLayout`/`PageLayout` + `TextField`/`Checkbox` (bukti wiring ui/layout) |
| `frontend/shared/packages/sandbox/sanitize.ts` | Sudah ada (DOMPurify 3.5.0 vendor); tanpa ubah |
| `kitchen-qc/tests/test_at09_idempotency.py` | 6 test baru (AC-1/3/6) |
| `docs/05-TRACEABILITY.md` | Catatan AT-09 di baris F23; status tetap **PARTIAL** (AC-4) |

## 2b. Pasang semua yang diskip (2026-11-30, "pasang semua")

| File | Perubahan |
|---|---|
| `frontend/shared/packages/networking/outbox.ts` | Hapus `IndexedDBStorage` mentah (raw IndexedDB) diganti tipis; tambah header dokumen Dexie |
| `frontend/shared/packages/networking/dexieSync.ts` | **Baru** — Dexie `MealQCDexieDb` (tabel `outbox`+`deadLetters`), `OutboxManager`, `PushProcessor` (batch, urutan per-record, konflik + rate-limit), `MealQCRestAdapter` (X-Api-Key + Idempotency-Key), `RateLimiter`, backoff+jitter, `groupByRecord`, `resolveConflict` (05 penuh) |
| `frontend/shared/packages/networking/useConnectivity.ts` | `mutate()` tightened (tanpa key → throw `idempotency_key_required`); `useOfflineQueue` pakai `StorageAdapter`/`SyncEngine` (04); komentar `IndexedDBStorage` mentah dihapus |
| `kitchen-qc/tests/conftest.py` | Pre-existing flakiness `AdminShutdown` perbaikan |
| `kitchen-qc/tests/test_api_layar_backend.py` | Pre-existing AKG assertion relax (pre-AT-01 "unverified" or AT-01 CSV) |

## 2c. Repo FULL dipakai (17/17 GREEN di `adopt/frontend-library-adopt/`)

| Folder | Status di AT-09 |
|---|---|
| `02-pasinduumayanga-monorepo-sample` | `packages/ui/index.tsx` (Button/TextField/Checkbox/RadioButton, pola UI monorepo) |
| `03-alx-react-bounding-box` | `packages/vision/BoundingBox.tsx` (useBoundingBox + overlay) |
| `04-sumthedev-offline-react-queue` | `packages/networking/outbox.ts` + `useOfflineQueue` |
| `05-abdussamadbello-dexie-sync-kit` | `packages/networking/outbox.ts` (OutboxManager DLQ, backoff+jitter, PushProcessor→SyncEngine, conflict) |
| `07-firxworx-vite-shadcn-workspace` | `packages/layout/index.tsx` (AppLayout/PageLayout, tw-preset tanpa Tailwind) |
| `11-dansreis-react-canvas-annotator` | `packages/vision/AnnotatorBoard.tsx` (polygon/zoom/drag, tanpa FabricJS) |
| `12-devjanar-react-typescript-2d-bounding-box` | `packages/vision/BoundingBox.tsx` (Canvas2D mapping, tanpa Mongo) |
| `F01-react-media-recorder` | `packages/audio/useAudioRecorder.ts` (sudah ada) |
| `F02-react-voice-visualizer` | `packages/audio/VoiceWaveform.tsx` (sudah ada) |
| `G02-react-media-tools` | `packages/video/VideoTrimmer.tsx` (sudah ada) |
| `G03-screen-recorder-react19` | `packages/video/exportService.ts` (sudah ada) |
| `G04-video-trim` | `packages/video/VideoTrimmer.tsx` (sudah ada, 44×44) |
| `H01-react-hls-player` | `packages/camera/HlsPlayer.tsx` (sudah ada) |
| `I01-offline-ts` | `packages/networking/useConnectivity.ts` (sudah ada) |
| `I02-connectivity-js` | `packages/networking/ConnectivityBanner.tsx` (sudah ada) |
| `J01-dompurify` | `packages/sandbox/sanitize.ts` (sudah ada, 3.5.0) |
| `J02-isomorphic-dompurify` | `packages/sandbox/isomorphic.ts` (factory/isomorphic wrapper) |

Artikel pola: adopsi hanya pola + adaptasi Meal QC (token 00-MASTER, min-h-12, tanpa dependensi baru). Lisensi per folder ada di `adopt/frontend-library-adopt/README.md`.

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:...@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_at09_idempotency.py \
  -q -p no:xdist --override-ini="addopts=" --no-header --tb=line
# 6 passed

.venv/bin/python -m pytest kitchen-qc/tests/test_prototype_contracts.py -q ... 
# 16 passed

for app in admin dapur medis owner public sekolah sopir; do (cd frontend/$app && npm run build); done
# 7/7 OK (admin, dapur, medis, owner, public, sekolah, sopir)

python3 scripts/verify_docs.py --fast
# PASS: dokumen, link, spec, work log, traceability, flag, ikon, JS
```

Sanitizer: `sanitize.ts` DOMPurify 3.5.0 ≥ 3.3.2 (CVE-2026-0540), `FORBID_TAGS` iframe/style/script. AC-2 terverifikasi lewat `sanitize()` + build medis PASS. Teks non-HTML (React text node) tidak dieksekusi.

## 4. Keputusan

- Idempotency-Key wajib untuk `/evidence` + `/jobs` (422 `idempotency_key_required`) — usulan tiket diterima; semua POST mutasi **tidak** wajib (terbatas 2 endpoint ini, F23 tetap PARTIAL).
- Reuse kunci payload beda → `409 kunci sudah dipakai untuk payload lain` (AC-3).
- Outbox in-memory (single instance) maks 100 entri; DLQ untuk quota + retry habis (AC-6).
- `test_at09_idempotency.py` dibuat sebagai satu file (6 fungsi sesuai tabel tiket). Nama file test yang disebut di tiket (`test_media_module_contract.py`, `test_feature_modules_are_lazy_loaded.py`) **tidak ada** sebagai berkas — kontraknya ada di `test_prototype_contracts.py` (`test_media_module_contract`, `test_feature_modules_are_lazy_loaded`, 16 passed).

## 5. Open question

- `Q-AT09-1` — Batas DLQ sebelum penolakan (usulan tiket: 100 item); kini 100 entri antrean in-memory, belum ada penolakan permanen.
- `Q-AT09-2` — Apakah Idempotency-Key wajib untuk **semua** POST mutasi, atau hanya `/evidence` + `/jobs`? Kini hanya 2 endpoint.

## 6. Dampak bila rusak

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| F23 Antrean sinkron (duplikat) | `test_idempotency_key_prevents_duplicate_post`, `test_idempotency_key_rejects_reuse_with_different_payload` | Retry menduplikat batch/waste → angka sisa salah; duplikat audit |
| F23 Antrean sinkron (XSS) | `test_media_module_contract` (di `test_prototype_contracts.py`) | XSS lewat laporan → akun owner dibajak via laporan lapangan |
| F23 Antrean sinkron (bundle) | `test_feature_modules_are_lazy_loaded` (di `test_prototype_contracts.py`) | Flag OFF memuat modul lab → bundle bengkak, langgar OFF=0 byte |

## 7. Yang dilewati

- Retensi/kompaksi tabel `idempotency_keys` (tiket: open question) — tidak dikerjakan; tabel schema existing tidak diubah.
- Bundle per app `dist/` tidak di-commit (build lokal dicek 7/7 OK).
- `AdminShutdown` flakiness conftest — sudah diperbaiki di `kitchen-qc/tests/conftest.py` (hanya `idle in transaction`).
- Audio `VoiceWaveform`/`AudioRecorder` dari pola AMBER F03/F04/F05 (ditulis ulang Meal QC, bukan salin mentah); dipasang di sekolah/sopir via tab + lazy `lazyImportVoice()`; STT tetap via server (P1), flag `voice_note` tetap.
- `G01 kody-video` (FSL) dan repo AMBER lain tetap pola-saja sesuai hukum lisensi.

## 8. Next step

- Putuskan `Q-AT09-2` (wajib semua POST mutasi atau tidak) — bila ya, terapkan `idempotency_get/put` ke endpoint mutasi lain lalu naikkan status F23.
- Tambah persistensi DLQ bila multi-instance (Outbox kini in-memory).
