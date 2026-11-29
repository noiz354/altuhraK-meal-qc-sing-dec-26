# Frontend — Meal QC PWA

Status: **Spec (belum dibangun)** · Terkait: `docs/01-PRODUCT-SPEC.md` (§2 aktor),
`docs/research/TECH-STACK-NOV2026-RECOMMENDATION.md` (§5 Frontend PWA),
`docs/design-system/01-FITUR-DAN-LAYAR.md` (17 layar + AC),
`docs/design-system/00-MASTER.md` (token/komponen), `docs/04-UX-SPEC.md` (kontrak UX).

**Tujuh permukaan.** Setiap folder berisi **satu file spec**: layar, aktor, endpoint
yang dipakai, tech stack PWA folder tersebut, dan AC. Semua folder memakai stack yang
sama (PWA React 19 + Vite + Dexie + Workbox) kecuali dicatat — perbedaannya di layar
dan endpoint.

| Folder | Aktor | Layar |
|---|---|---|
| `frontend/owner/` (spesifikasi di bawah) | Kitchen Owner (desktop/tablet) | O01–O03 |
| `frontend/dapur/` | Chef/kru dapur (Android) | D01–D05 |
| `frontend/sekolah/` | Guru/kepsek/satpam (Android) | SC01–SC06 |
| `frontend/public/` | Orang tua (browser) | X01 + form aduan |
| `frontend/sopir/` | Dispatcher/Sopir (Android) | status antar/jemput |
| `frontend/admin/` | Inspektur + platform admin (desktop) | A01–A02 |
| `frontend/medis/` | Tenaga medis/RS (desktop) | eskalasi insiden |

Siswa: **tanpa aplikasi** — suara lewat foto sisa Q1–Q4 (`docs/01-PRODUCT-SPEC.md:36`, P4).

Tempo: spec selesai dulu; kode PWA menyusul per folder bila diminta.

Bukti backend: `174 passed, 1 skipped` di `DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc`
(host 5433 → container 5432; panduan `docs/DATABASE-ACCESS.md`).

### Peta kerja

| Folder | Status kode | Layar | Lanjut |
|---|---|---|---|
| `frontend/owner/` | **BUILT** (Vite PWA, wire `/v1/batches`+`waste`) | O01–O03 | next: wire decisions → `signals`/`menu-plan`/`redistribute` |
| `frontend/dapur/` | **BUILT** (Vite PWA, wire `qc/photos`+voice+tts) | D01–D05 | next: D03/D04 (APD/timelapse + nota OCR) |
| `frontend/sekolah/` | **BUILT** (Vite PWA, wire `transitions`+`waste`+`pantangan`+`onboarding`) | SC01–SC06 | next: sync nyata db queue |
| `frontend/public/` | SPEC | form aduan | signals/incidents |
| `frontend/sopir/` | SPEC | status antar/jemput | transitions/evidence |
| `frontend/admin/` | SPEC | A01–A02 | inspection/audit/eval |
| `frontend/medis/` | SPEC | eskalasi insiden | incidents/ack |
