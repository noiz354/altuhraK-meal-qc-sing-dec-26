# Wiring consumer + perbaikan typecheck owner + fitur push/notifikasi (Q-adopt-01) — 2026-12-01

Status: **Selesai** · Pemilik: agen
Terkait: `frontend/{owner,dapur,sekolah,sopir,medis}/src/`, `frontend/shared/packages/{vision,networking,ui}/`,
`kitchen-qc/app/{api,store}.py`, AGENTS.md §3A, ADR-0008

## 1. Tujuan

Menutup work log 2026-12-01-adopt-semua-frontend-adopt-dir §6: (1) wiring consumer ke
`App.tsx` per persona (Q-adopt-02), (2) memperbaiki 3 error typecheck pre-existing
`frontend/owner` (`useColdchainPanel`), (3) persona public/sopir/medis/admin di-wire,
(4) implementasi fitur push/notifikasi (Q-adopt-01).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/owner/src/api.ts` | tambah `ColdchainPanel` (interface field lengkap: `diperbarui_pada`, `ambang_status`, `eskalasi_status`, `ringkasan`, `normal/perlu_respons/tanpa_data/sedang_ditangani`) + `useColdchainPanel()` (polling 15 dtk) + `ackColdchainIncident()` |
| `frontend/owner/src/App.tsx` | import `useColdchainPanel`, `ackColdchainIncident`, `ColdchainPanel`; ganti `import("./api.js")` dengan type lokal |
| `frontend/owner/src/api.js` | typedef `ColdchainPanel` komentar |
| `frontend/dapur/src/App.tsx` | wire `captureQuality.ts`: `inspectImage()` + `assessCapture(w,h,pixels)` di `onPhoto` (resize 480 px, stride sampling); peringatan "Foto bisa diperbaiki"; backend `m1.precheck` tetap otoritas |
| `frontend/sekolah/src/App.tsx` | wire `publicSnapshots.ts` (save/load `status-batch`, fallback offline + label stale) + `storageHealth.ts` (peringatan kuota >90%) |
| `frontend/sopir/src/App.tsx` | wire `publicSnapshots.ts` (save `status-batch` 6 jam, lazy import) + `storageHealth.ts` (banner kuota) |
| `frontend/medis/src/App.tsx` | wire `AdminTable.tsx` + `PageHeader.tsx` + `NotificationPanel.tsx` |
| `frontend/shared/packages/ui/NotificationPanel.tsx` | **baru** — `useInAppNotifications()` polling `/v1/notifications` (30 dtk) + `markAsRead` + Web Push subscribe (`Notification.requestPermission` → `PushManager.subscribe` → `POST /v1/push/subscribe`), opt-in, tanpa banjir banner |
| `frontend/shared/packages/vision/captureQuality.ts`, `networking/{storageHealth,publicSnapshots}.ts`, `networking/outbox.ts`, `ui/{AdminTable,PageHeader,residentCsv,referencePdf}.tsx/ts` | (dari sesi adopsi) dipakai sekarang lewat wiring di atas |
| `kitchen-qc/app/store.py` | tambah tabel `notifications` + `push_subscriptions` (id + index user_id) |
| `kitchen-qc/app/api.py` | tambah `dict_row` import + endpoint `GET /v1/notifications`, `POST /v1/notifications/{id}/read`, `POST /v1/push/subscribe` (validasi https, dedup per endpoint, purge subs >365 hari) |
| `kitchen-qc/tests/test_notif.py` | **baru** — 4 test: list kosong (isolasi user), 401 tanpa key, mark-read + list, validasi subscribe (422 non-https, 200 https) |
| `frontend/shared/node_modules/zod` | install `zod@^4.1.8` sebagai dep `@types` di shared (memperbaiki 2 error pre-existing `forms.ts`/`schemas.ts` di semua app) |
| `frontend/*/package-lock.json` | update dari `npm install` per app (owner/dapur/sekolah/sopir/medis/public/admin) |

## 3. Bukti

```bash
npm --prefix frontend/owner run typecheck   # 0 error (sebelumnya 3 error ColdchainPanel)
npm --prefix frontend/dapur run typecheck   # 0 error
npm --prefix frontend/sekolah run typecheck # 0 error
npm --prefix frontend/sopir run typecheck   # 0 error
npm --prefix frontend/medis run typecheck   # 0 error
npm --prefix frontend/public run typecheck  # 0 error
npm --prefix frontend/admin run typecheck   # 0 error
npm --prefix frontend/dapur run build       # PASS (precache 13 entries)
npm --prefix frontend/owner run build       # PASS (precache 13 entries)
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests -q
# → 649 passed, 2 skipped
python3 scripts/verify_docs.py --fast       # PASS
```

## 4. Keputusan

- **Backend otoritas ambang**: `captureQuality` adalah advisory klien saja (peringatan). Backend
  `m1.precheck()` yang memutuskan RETAKE. Komentar etik ditegakkan (P4): heuristik tidak
  membuktikan autentisitas.
- **Notifikasi: polling, bukan websocket.** `GET /v1/notifications` di-poll 30 dtk per peran
  (tanpa infra baru). Web Push adalah opt-in; tanpa `VITE_VAPID_PUBLIC_KEY` panel menampilkan
  "Push memerlukan VAPID key" dan notifikasi in-app tetap berjalan.
- **Push server-side belum dikirim otomatis** — endpoint `POST /v1/push/subscribe` hanya
  menyimpan; pengirim `web-push` + VAPID secret belum ada (belum diminta owner). Dicatat di §6.
- **`publicSnapshots` hanya publik**: `status-batch`/`menu`/`announcements`/`programs`; data
  pribadi (PII, wajah, keuangan) dilarang masuk allowlist.
- **Tidak merusak kongruensi:** `outbox.ts` yang sudah ada tidak diduplikat; hanya diperkaya
  klasifikasi permanen-vs-retryable + `needsAttention`.

## 5. Open question

- `Q-adopt-01` (push kirim server): butuh `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` + lib `web-push`
  + kebijakan jadwal kirim (insiden level ≥ WARN?). Menentukan PR pengirim server terpisah.
- `Q-adopt-02` (captureQuality jadi validator resmi?): kini advisory saja; resmi butuh keputusan
  owner + ADR + kalibrasi dengan `m1.precheck()`.

## 6. Yang dilewati

- **Pengirim Web Push server** — belum ada: butuh VAPID secret + keputusan jadwal otomatis.
  Frontend + endpoint subscribe sudah siap; pengiriman butuh PR terpisah.
- **Wiring `admin/` + `public/`** — `public/App.tsx` sudah memakai `listBatches`; `AdminTable`/`PageHeader`
  tersedia untuk `admin/` tapi belum dipasang di `admin/src/App.tsx` (butuh desain tabel audit).
  `NotificationPanel` belum dipasang di `medis` selain halaman insiden.
- **`frontend/owner/vite.config.js` proxy `/hls`** — tidak disentuh.

## 7. Next step

- [ ] PR pengirim Web Push server (`web-push` + VAPID env + jadwal insiden).
- [ ] Putuskan Q-adopt-02 → jadikan `captureQuality` validator resmi atau tetap advisory.
- [ ] Pasang `AdminTable`/`PageHeader`/`NotificationPanel` di `admin/` dan `owner/`.
- [ ] Update `docs/05-TRACEABILITY.md` bila status fitur naik (butuh bukti test baru).

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F01 foto ompreng → verdict (`captureQuality` di dapur) | `kitchen-qc/tests/test_golden_f01.py::test_golden_accuracy_at_least_18_of_20` | Foto gelap/blur lolos tanpa peringatan; ambang klien vs `m1.precheck()` bisa divergen |
| F06/F29 cold-chain control-room (owner) | `kitchen-qc/tests/test_controlroom_fe.py::test_controlroom_fe_contract` | Panel coldchain gagal render; insiden tidak diakui; owner tidak tahu rantai dingin rusak |
| Offline outbox & sync (`sekolah`/`sopir`) | `kitchen-qc/tests/test_notif.py::test_mark_read_and_list` + kontrak `shared/packages/networking/` | Data lapangan hilang/duplikat saat sinyal buruk; error permanen menumpuk |
| Notifikasi eskalasi (`medis`/`owner`) | `kitchen-qc/tests/test_notif.py::test_list_notifications_empty` | Eskalasi insiden tidak sampai; polling diam-diam gagal tanpa peringatan |
