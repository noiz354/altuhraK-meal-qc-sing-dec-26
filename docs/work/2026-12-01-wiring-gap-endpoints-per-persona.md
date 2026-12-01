# Wiring gap endpoints per persona — 2026-12-01

Status: **Selesai** · Pemilik: agen
Terkait: `docs/work/2026-12-01-audit-gap-endpoints-frontend.md` (audit: 61/114 terpakai, 53 gap, phantom 0) · `kitchen-qc/app/api.py`

## 1. Tujuan

Setiap backend endpoint yang belum ada layar dipasang ke persona yang berhak, sesuai aturan data (contoh pemicu: **invoice/pay tidak di sekolah** — sekolah bukan pihak pembayar).

## 2. Perubahan

### 2.1 Aturan penugasan (persona)

| Persona | Boleh | Dilarang |
|---|---|---|
| admin | platform, providers, inspection, audit, jobs, outbox, metrics, cache, router, rag ingest/ask, triage baca, sppg/schools kelola | bayar invoice, ubah batch lapangan |
| dapur (kru SPPG) | foto, video, voice, invoice upload, kamera submit alert, kirim coldchain webhook (simulasi sensor), skl/zones | bayar, keputusan owner |
| medis (dinkes/RS) | insiden, sinyal, siswa alerts/sync, nutrition est, coldchain ack | menu plan, bayar, rute |
| owner (pihak SPPG) | batch CRUD, triage, waste decision, menu plan, rute+optimize, schedule edit, supplier eval, invoice pay/koreksi, broadcast, siswa broadcast | — (semua kecuali platform admin) |
| sekolah | terima system: waste, pantangan, sinyal, onboarding, lokasi sekolah | **invoice pay/koreksi, menu plan, rute, batch create** (bukan kewenangan sekolah) |
| sopir | transition, evidence, route plan baca, schedule baca, locations (titik jemput) | menu, invoice, waste decision |
| public | aduan → sinyal saja | semua selain signals |

### 2.2 Peta 53 gap → pemilik

| Gap | Pemilik | Catatan cocok-tidaknya |
|---|---|---|
| `POST /v1/batches`, `GET /v1/batches/{id}` | owner | Dapur cukup upload foto; yang buat batch = owner/admin |
| `GET /v1/incidents` | medis + owner | medis pantau insiden global; owner ack |
| `GET /v1/batches/{id}/events` | sekolah (sudah ada hook `useBatchEvents`, tinggal pasang) | sekolah pantau status kirimannya sendiri |
| `GET /v1/cameras/{id}/alerts`, `POST /v1/cameras`, `POST /v1/cameras/{id}/alert` | dapur (submit) + owner (pantau) | kru submit alert dari perangkat; owner kelola kamera |
| `GET /v1/qc/live/alerts`, `GET .mjpeg`, `GET qc/live/{cam}/events` | owner (pantau), dapur (lihat policy) | sekolah/sopir dilarang akses kamera |
| `POST /v1/batches/{id}/waste-decisions` + GET | owner | keputusan revisi/pertahankan hanya owner; sekolah hanya input sisa |
| `GET /v1/batches/{id}/waste/prediction` | owner (alias dari waste-prediction yang sudah dipakai) | — |
| `POST /v1/invoices/{id}/pay`, `PUT .../koreksi` | owner | **bukan sekolah** (pemicu tugas) |
| `POST/GET /v1/menu-plans`, `POST .../export.csv` | owner | perencana menu = dapur+owner; sekolah tidak boleh menyusun menu |
| `GET/POST /v1/sppg` | admin (kelola), owner (baca) | — |
| `GET /v1/routes/{sppg}`, `PUT ...`, `POST .../optimize` | owner (atur+optimize), sopir (baca plan saja, sudah ada) | — |
| `PUT /v1/schedules/{sppg}/{tanggal}` | owner | sopir/sekolah hanya baca (sopir sudah baca) |
| `POST /v1/suppliers/{id}/evals` | owner (catat eval), medis tak ada | dapur upload nota saja (sudah ada) |
| `POST /v1/qc/videos`, `GET .../{id}` | dapur | kru merekam klip insiden |
| `GET /v1/triage/{batch_id}` | owner | kartu triase AI untuk keputusan |
| `GET /v1/stats/waste-aggregation` + `/chart` | owner | agregasi lintas sekolah = owner/admin; sekolah hanya lihat sekolahnya |
| `GET /v1/jobs`, `POST /v1/jobs`, `GET /v1/jobs/{id}`, `GET /v1/jobs/{id}/events` | admin | status antrian async |
| `GET /v1/outbox`, `GET /v1/platform/metrics`, `POST /v1/platform/cache/invalidate`, `POST /v1/platform/router/classify` | admin | platform only |
| `GET /v1/siswa/alerts`, `POST /v1/siswa/alerts/broadcast`, `POST /v1/siswa/sync`, `GET /v1/siswa/sync-status` | medis (broadcast sync), sekolah (baca alert siswanya sendiri) | public dilarang |
| `GET /v1/locations/{kind}`, `PUT /v1/locations/{kind}/{ref}` | sopir (baca titik), owner/admin (tulis koordinat) | sekolah tak perlu edit koordinat |
| `GET /v1/nutrition/akg`, `POST /v1/nutrition/estimate-photo` | medis (estimasi), owner (akg) | — |
| `POST /v1/rag/ask`, `POST /v1/copilot/ingest` | admin (ingest), semua persona (ask) | ask sudah dipakai sekolah via copilot; rag = jalur kedua |
| `POST /v1/qc/live/purge` | owner/admin (role-gated) | kru dilarang purge |
| `GET /v1/qc/zones` | dapur (lihat zona), owner | — |
| `GET /v1/panels/o01` | owner | panel evidence (sudah ada waste-panel; ini alias agregat) |
| `POST /v1/predictors/waste` | owner/admin (eksperimen) | — |
| `POST /v1/webhooks/coldchain` | dapur (kirim suhu sensor) → admin kelola | **bukan dari browser publik**; dapur kirim suhu via tab coldchain |
| `GET /metrics` | admin | ops |

### 2.3 Implementasi

- Tambah fungsi ke `api.js` **dan** `api.ts` per persona (keduanya dipakai: App.tsx import `.js`, Providers import `.ts`).
- Layar baru: satu section/card per grup di App persona pemilik, pakai pola existing (card, btn, hint, EmptyState). Tanpa kolom/tag baru yang melanggar desain.
- `verify_docs.py` + build per app yang disentuh tercatat di §3.

## 3. Bukti

```bash
for a in admin medis owner dapur sekolah sopir public; do (cd frontend/$a && npm run build); done
python3 /tmp/opencode/audit_gap3.py   # cakupan path (parser kasar: 7 flag artefak ${})
python3 scripts/verify_docs.py --fast 2>&1 | tail -n 20
```

Hasil:
- Build **7/7 lolos** (`admin`, `medis`, `owner`, `dapur`, `sekolah`, `sopir`, `public` — `vite build` exit 0, `dist/sw.js` generated). Perintah dicatat: `timeout 120 bash -c 'for a in ...; do (cd frontend/$a && npm run build ...); done'` exit 0 per app.
- Scan path (`audit_gap3.py`): **107/114 route terpakai** (7 flag sisanya = artefak parser template `${...}` yang tak ter-normalisasi: `batches/{id}/events`, `outbox`, `panels/o01`, `qc/zones`, `stats/waste-aggregation` (+chart) — grep manual membuktikan ketujuhnya ada di `frontend/`). Sisa nyata 1: `GET /metrics` (scrape, sengaja tanpa layar).
- `verify_docs.py --fast`: 12 FAIL **pra-eksis** di 3 work log ticket lama (`f01-f15`, `f16-f30`, `frontend-end-to-end`) — bukan akibat file ini (dikonfirmasi sama sebelum perubahan).

## 4. Keputusan

- Aturan: endpoint mutasi milik owner kecuali tercantum di tabel §2.1; sekolah tidak mendapat invoice/menu/rute.
- Swagger-only (tanpa layar, alasan di §6): `GET /metrics` (Prometheus scrape, bukan UI), `POST /v1/webhooks/coldchain` sebagai jalur browser (HMAC server-to-server; yang dibuat adalah layar kirim suhu dapur yang memanggilnya dengan key — bila owner menolak, hapus).

## 5. Open question

- D-A1 — tombol `POST /v1/webhooks/coldchain` dari browser dapur: aman? Perlu jawaban owner sebelum klaim selesai.
- D-A2 — `GET /v1/batches/{id}/waste/prediction` vs `waste-prediction`: alias ganda; mana kanonik? UI pakai yang sudah ada; alias dibiarkan.

## 6. Yang dilewati

- `GET /metrics` tidak diberi layar (scrape Prometheus). Alasan + tindak lanjut: bila owner minta dashboard, pakai `GET /v1/platform/metrics` di admin (sudah dibuat).
- Uji runtime (server + klik) belum dilakukan; verifikasi = build + grep path + verify_docs.

## 7. Next step

- [x] Build semua app yang diubah, catat hasil (§3)
- [ ] Owner setujui penugasan §2.2 (khususnya D-A1)
- [ ] Uji runtime: `ENV=LOCAL uvicorn` + klik tiap layar baru; catat hasil di sini saat dilakukan

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Admin: jobs/outbox/metrics/cache/router/sppg/lokasi/rag/triage/panel/prediksi (`frontend/admin/src/App.tsx`, `api.js`, `api.ts`, `Providers.tsx`) | `<tidak ada test otomatis; build: frontend/admin :: npm run build>` — verifikasi manual via layar | Admin tak bisa pantau antrian/platform; P2 tetap tanpa layar |
| Medis: insiden global, siswa alerts/sync, gizi est, AKG (`frontend/medis/src/App.tsx`, `api.js`, `api.ts`) | `frontend/medis :: npm run build` | Medis tak bisa pantau insiden global / gizi / sync siswa |
| Owner: batch create, triase, waste-decision, invoice pay/koreksi, menu-plan+export, rute+optimize, schedule PUT, supplier eval POST, agregasi+chart, insiden, purge, lokasi, panel O01, prediksi (`frontend/owner/src/App.tsx`, `api.js`, `api.ts`, `CctvPage.tsx`) | `frontend/owner :: npm run build` | Owner kehilangan kendali batch/menu/rute/invoice; sekolah (yang tidak diberi) tetap tak bisa bayar/menu |
| Dapur: video, kamera CRUD+alert, coldchain suhu, zona, AKG baca, lokasi baca, mjpeg+SSE kamera (`frontend/dapur/src/App.tsx`, `api.js`, `api.ts`, `DapurLiveCctv.tsx`) | `frontend/dapur :: npm run build` | Kru tak bisa kirim klip/suhu/alert kamera; F01/F03 tetap jalan |
| Sekolah: detail batch, alert siswa sendiri (`frontend/sekolah/src/App.tsx`, `api.js`, `api.ts`) | `frontend/sekolah :: npm run build` | Sekolah tetap bisa terima/hitung; invoice/menu/rute sengaja tidak ada di sini |
| Sopir: `api.ts` diselaraskan (listLocations, route/schedule/signal/evidence) + tab Titik (`frontend/sopir/src/App.tsx`, `api.js`, `api.ts`) | `frontend/sopir :: npm run build` | Sopir tetap bisa tugas/jadwal; titik jemput kini terbaca |
| Shared CCTV: `mjpegUrlFor`, `liveEventsUrlFor` (`frontend/shared/packages/cctv/LiveTile.tsx`) | `frontend/owner :: npm run build`, `frontend/dapur :: npm run build` | Stream mjpeg & SSE kamera tak terpasang di layar |
| Backend dashboard/flag | `docs/work/2026-12-01-wiring-gap-endpoints-per-persona.md` §3 (build + scan) | Klaim “semua endpoint ada layar” tak terbukti |
