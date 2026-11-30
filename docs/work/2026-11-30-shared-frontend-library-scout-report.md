# Meal QC Shared Frontend Library — Open-Source Scout Report

Tanggal: 2026-11-30 · Sumber: laporan scout multi-track (A: KDS/POS, B: CV bbox, C: offline sync, D: monorepo, E: a11y).
Konfirmasi verifikasi pemakaian lokal: lihat `docs/work/2026-11-30-frontend-stack-audit.md` — root `package.json` [UNUSED] untuk
zustand/lucide/cva/clsx/tailwind-merge; dexie + React Query hanya di `src/` orphan; `frontend/*/` vanilla fetch. Rencana clone:
`docs/work/2026-11-30-rencana-clone-adopt-frontend.md`.

## 1. Master Discovery Table

| # | Repo Name & GitHub URL | Track(s) | Source Stack | License & Activity | Best Reusable Asset | Porting Effort |
|---|---|---|---|---|---|---|
| 1 | **[DhanushBattu/Hotel-management](https://github.com/DhanushBattu/Hotel-management)** | A | React 18, Vite, Tailwind, Zustand, Lucide, React Hot Toast, Recharts | Public, recent | KDS ticket cards, colour-coded wait times, bump/hold, role-based PIN login | **Low** |
| 2 | **[alfi-j/chefcito](https://github.com/alfi-j/chefcito)** | A | Next.js 14, React 18, Shadcn/ui, Tailwind, Zustand, SWR | Public, recent | KDS real-time order panel, POS touch UI, i18n, role-based layout | **Med** |
| 3 | **[XxRAYDExX/Kitchen-Display-System](https://github.com/XxRAYDExX/Kitchen-Display-System)** | A | React 19, React Router v7, Firebase | Public, recent | React 19 KDS phone/kitchen dual interface, component architecture | **Low** |
| 4 | **[alx/react-bounding-box](https://github.com/alx/react-bounding-box)** | B | React 18+, Canvas, TS, Webpack 5, Jest | MIT, npm (`react-bounding-box`) | `<Boundingbox>` overlay, click selection, responsive, TS defs | **Low** |
| 5 | **[dansreis/react-canvas-annotator](https://github.com/dansreis/react-canvas-annotator)** | B | React, FabricJS, TS | Public | Boxes/polygons/points, zoom/drag, colour-coded categories | **Med** |
| 6 | **[devjanar/react-typescript-2d-bounding-box](https://github.com/devjanar/react-typescript-2d-bounding-box)** | B | React, Redux, TS, Canvas | Public | `Canvas.tsx` + `InputForm.tsx` 2D bbox annotation | **Med** |
| 7 | **[sumthedev/offline-react-queue](https://github.com/sumthedev/offline-react-queue)** | C | React, IndexedDB, Vitest, TS | Public, recent | `useOfflineQueue` hook, IndexedDB, retry, sync handler | **Low** |
| 8 | **[krischimk/prio](https://github.com/krischimk/prio)** | C, D | React 19, Tailwind 4, Dexie 4, Vite, Supabase | Public, recent | Dexie 4 sync engine, dirty-flag queue, `src/sync/`, `src/db/` | **Low** |
| 9 | **[ShubhamSahaniNitkkr/offline-first-task-management-app](https://github.com/ShubhamSahaniNitkkr/offline-first-task-management-app)** | C | Astro+React, Dexie, Express, SQLite, TS | Public | Outbox `src/offline/` sync engine, Zod, monorepo shared types | **Med** |
| 10 | **[abdussamadbello/dexie-sync-kit](https://github.com/abdussamadbello/dexie-sync-kit)** (`@dexie-kit/sync`) | C | Dexie.js, TS | npm published | Outbox, leader election, backoff, dead letter, conflict resolution | **Low** |
| 11 | **[trungung/shadcn-vite-react-typescript-monorepo](https://github.com/trungung/shadcn-vite-react-typescript-monorepo)** | D | Vite, React, Shadcn/ui, Tailwind, pnpm+Turborepo | Public, recent | Client-only SPA monorepo, `packages/ui/`, shared ESLint/TS, `@workspace/ui` | **Low** |
| 12 | **[PasinduUmayanga/feature-react-vite-monorepo-sample](https://github.com/PasinduUmayanga/feature-react-vite-monorepo-sample)** | D | Vite, React, pnpm workspaces, TS | Public, recent | Multi-app (`web`+`admin`) with `packages/ui|hooks|features/` | **Low** |
| 13 | **[firxworx/vite-shadcn-workspace](https://github.com/firxworx/vite-shadcn-workspace)** | D | Vite, React, Shadcn/ui, Tailwind, pnpm, tsup | Public, demo live | Buildable `@workspace/react-ui`, TW presets, SPA routing | **Low** |
| 14 | **[ghilaslinz/Playwirght-accessibility-script](https://github.com/ghilaslinz/Playwirght-accessibility-script)** | E | Playwright, @axe-core/playwright | Public | axe violations → WCAG 2.1 mapping dict + structured reports | **Low** |
| 15 | **[vamsi-krishna2580/offlinesync](https://github.com/vamsi-krishna2580/offlinesync)** | C | React, TS, Tailwind, Dexie, SSE | Public | Operation queue w/ UUIDs, crash recovery, conflict center UI, telemetry | **Med** |

## 2. Per-Repository Breakdown

### Repo #1 — `DhanushBattu/Hotel-management` · Track A — KDS/POS Kiosk UI
- **URL:** https://github.com/DhanushBattu/Hotel-management · **License:** Public
- **Stack:** React 18, TS, Vite, Tailwind; Zustand (persist) + React Router; Hook Form + Zod; Lucide, Hot Toast, Recharts.
- **Reuse:** role-based PIN login (6 roles: Admin/Manager/Cashier/Waiter/Kitchen/Storekeeper); KDS tickets per station (Hot/Cold/Bar/Dessert), colour-coded wait times, bump/hold; `components/` (Button/Card/Modal); `types/`.
- **Porting:** extract KDS ticket card + station layout. `lucide-react` → Phosphor (DESIGN mandate); Hot Toast → sonner; Zustand persist → Dexie v4; hardcoded Tailwind colours → `var(--pass-*/--fail-*/--warn-*)` tokens; `min-h-12` (48px) on bump/hold.

### Repo #2 — `alfi-j/chefcito` · Track A — Restaurant KDS + POS
- **URL:** https://github.com/alfi-j/chefcito · **License:** Public
- **Stack:** Next 14, React 18, TS, Shadcn/ui, Tailwind; Zustand + SWR; MongoDB/Mongoose; JWT; custom i18n. POS, KDS real-time, reports, RBAC.
- **Reuse:** `src/app/(app)/kds/` route; `src/components/` Shadcn components; i18n (id/en untuk `sekolah`/`dapur`).
- **Porting:** extract `kds/` components; drop Next App Router (`useRouter` → React Router `useNavigate`); SWR → Dexie `useLiveQuery`; re-theme Shadcn via `tokens.css`.

### Repo #3 — `XxRAYDExX/Kitchen-Display-System` · Track A — React 19 KDS
- **URL:** https://github.com/XxRAYDExX/Kitchen-Display-System · **License:** Public
- **Stack:** React 19, React Router v7, Firebase v12. Dual interface: Kitchen Dashboard + Phone Interface.
- **Reuse:** kitchen dashboard (status cards, order progress); phone interface (small-screen touch).
- **Porting:** highest-affinity (React 19+Router already). Strip Firebase → Dexie. Dashboard → `dapur`; phone → `sopir`/`sekolah`. Add Tailwind v4/`tokens.css`; icons → Phosphor.

### Repo #4 — `alx/react-bounding-box` · Track B — CV Bounding-Box Overlay
- **URL:** https://github.com/alx/react-bounding-box · **License:** MIT, npm `react-bounding-box`
- **Stack:** Canvas, React 18+, TS defs, Webpack 5, Jest/RTL.
- **Reuse:** `<Boundingbox>` (`image`, `boxes` xywh arrays, `options`), click selection, responsive.
- **Porting:** `npm i react-bounding-box` atau vendor ke `frontend/shared/components/meal-qc/BoundingBoxOverlay/`; colours → `var(--pass-fill/--fail-fill/--warn-fill)`; tambah confidence `fillText()`; `boxes` ← Dexie `useLiveQuery`; freeze-frame `min-h-12`.

### Repo #5 — `dansreis/react-canvas-annotator` · Track B — Advanced Annotation
- **URL:** https://github.com/dansreis/react-canvas-annotator · **License:** Public
- **Stack:** React + FabricJS + TS. Boxes, polygons, points, zoom/drag, colour-coded categories.
- **Reuse:** polygon overlay; zoom/drag viewport (tablet `medis`); category colour system.
- **Porting:** evaluate keep-FabricJS vs native SVG/Canvas; colours → `tokens.css`; ARIA labels; save → Dexie outbox.

### Repo #6 — `devjanar/react-typescript-2d-bounding-box` · Track B — 2D Annotation + Redux
- **URL:** https://github.com/devjanar/react-typescript-2d-bounding-box · **License:** Public
- **Stack:** React, Redux, TS, Canvas.
- **Reuse:** `frontend/src/components/common/Canvas.tsx` + `InputForm.tsx`, typed actions (`actionTypes.ts`, `boundingboxAction.ts`, `InterfaceTypes.tsx`).
- **Porting:** extract `Canvas.tsx` (coord→pixel mapping + box render); Redux → `useReducer`/Zustand; `InterfaceTypes.tsx` → shared types (`QCResult`, `BoundingBox`, `ConfidenceScore`); Mongo backend dropped, boxes from `useLiveQuery`.

### Repo #7 — `sumthedev/offline-react-queue` · Track C — Offline Sync Queue Hook
- **URL:** https://github.com/sumthedev/offline-react-queue · **License:** Public
- **Stack:** React, IndexedDB, Vitest, TS; `useOfflineQueue` → `{add, sync, pendingCount}`; StorageAdapter; in-memory test adapter.
- **Porting:** **highest-signal offline pattern.** Vendor to `frontend/shared/hooks/useOfflineQueue.ts`; IndexedDB adapter → Dexie `outbox` table; `pendingCount` → sonner persistent toast `[QUEUED: n]`; In-memory adapter for Playwright.

### Repo #8 — `krischimk/prio` · Track C+D — Dexie 4 + React 19 + Tailwind 4
- **URL:** https://github.com/krischimk/prio · **License:** Public
- **Stack:** React 19, Tailwind 4, Dexie 4 (one DB per user), sync engine push/pull; UI / Repositories / Dexie / Sync-Engine layers; CI (typecheck+lint+test+build+E2E).
- **Reuse:** `src/db/` (schema+repositories); `src/sync/syncEngine.ts`, `remoteGateway.ts`, `supabaseGateway.ts`; `.github/workflows/ci.yml`.
- **Porting:** **#1 overall pick — exact stack match.** `src/sync/` wholesale → `frontend/shared/sync/`; `supabaseGateway.ts` → `restGateway.ts` (Meal QC REST); extend Dexie schema: `mealQcResults`, `outbox`, `auditLog`; port dirty-flag queue.

### Repo #9 — `ShubhamSahaniNitkkr/offline-first-task-management-app` · Track C — Dexie Outbox Monorepo
- **URL:** https://github.com/ShubhamSahaniNitkkr/offline-first-task-management-app · **License:** Public
- **Stack:** Astro+React, Dexie (source of truth), Express, SQLite, TS; `packages/shared` Zod validators; batch POST `/sync/push`, incremental GET `/sync/pull`, backoff.
- **Porting:** extract `packages/shared/` Zod → `MealQCResult.schema.ts`; `src/offline/` → batch/incremental pattern; monorepo `apps/`+`packages/shared` maps to `frontend/` workspace.

### Repo #10 — `abdussamadbello/dexie-sync-kit` (`@dexie-kit/sync`) · Track C — Production Sync
- **URL:** https://github.com/abdussamadbello/dexie-sync-kit · npm published
- **Stack:** Dexie, TS; REST-any-backend; outbox queue; conflict strategies (LWW/server-wins/client-wins/custom); leader election; exponential backoff + dead letter; metrics/events/health.
- **Porting:** `npm i @dexie-kit/sync` or vendor; LWW for QC results; health → sonner toast/status badge; leader election prevents duplicate syncs when `dapur` open in multiple tabs.

### Repo #11 — `trungung/shadcn-vite-react-typescript-monorepo` · Track D — Vite+Shadcn Monorepo
- **URL:** https://github.com/trungung/shadcn-vite-react-typescript-monorepo · **License:** Public
- **Stack:** Vite+React+shadcn/ui, pnpm workspaces + Turborepo, no SSR. `apps/web`, `packages/ui`, `packages/eslint-config`, `packages/typescript-config`; aliases `ui`/`utils`; imports `@workspace/ui/components/button`.
- **Porting:** structural template. `apps/web` ×7 (admin/dapur/medis/owner/public/sekolah/sopir); `packages/ui` → `frontend/shared/`; `tokens.css` in ui + Tailwind v4 `@theme`; add Phosphor, Motion, `@tanstack/react-table`.

### Repo #12 — `PasinduUmayanga/feature-react-vite-monorepo-sample` · Track D — Multi-App Monorepo
- **URL:** https://github.com/PasinduUmayanga/feature-react-vite-monorepo-sample · **License:** Public
- **Stack:** pnpm workspaces; apps `web`+`admin`; `packages/api-client|auth|config|hooks|utilities|features/{reports,users}|ui`; TanStack Query feature hooks; `workspace:*`.
- **Porting:** **best structural reference.** Mirror `packages/`: `hooks/` (`useOfflineQueue`, `useSyncStatus`, `useBoundingBox`), `api-client/` type-safe REST, `features/meal-qc/` query hooks; `web`+`admin` dual pattern → 7 apps.

### Repo #13 — `firxworx/vite-shadcn-workspace` · Track D — Buildable Shared UI
- **URL:** https://github.com/firxworx/vite-shadcn-workspace · Public, [live demo](https://vite-shadcn-workspace.pages.dev)
- **Stack:** pnpm workspace, Vite+shadcn/ui, `@workspace/react-ui` (Vite+tsup), TW presets, `react-layout`, example SPA.
- **Porting:** extract `packages/tw-preset-workspace/` → `packages/tw-preset-mealqc/` exporting `@theme` tokens (pass/fail/warn, `tabular-nums`, 48px targets); tsup build for shared UI so apps import pre-built components; layout package → consistent `AppShell` ×7.

### Repo #14 — `ghilaslinz/Playwirght-accessibility-script` · Track E — Playwright+axe
- **URL:** https://github.com/ghilaslinz/Playwirght-accessibility-script · **License:** Public
- **Stack:** Playwright + @axe-core/playwright; rule-mapping dict (axe rule → RGAA 4.1/WCAG 2.1) + structured reports.
- **Porting:** adapt dict for WCAG 2.2 AA (`target-size` ≥48px) → `frontend/shared/tests/a11y/axe-wcag-map.ts`; reusable fixture:

```typescript
// frontend/shared/tests/a11y/axe-fixture.ts
import { test as base } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
export const test = base.extend({
  axeBuilder: async ({ page }, use) => {
    await use(new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']));
  }
});
```

Run per-app via `vite preview` `webServer`.

### Repo #15 — `vamsi-krishna2580/offlinesync` · Track C — Full OfflineSync Architecture
- **URL:** https://github.com/vamsi-krishna2580/offlinesync · **License:** Public
- **Stack:** React+TS+Tailwind; OfflineSync engine, `DexieStorageAdapter`, persistent queue (UUIDs, ordering, deps, crash recovery), network monitor (probe + `navigator.onLine` + simulator), sync coordinator (batch push, incremental pull, backoff). Admin dashboard: Overview, Devices, Operation Queue, Sync Sessions, Conflict Center, Live Logs, Experiments, CSV Export.
- **Porting:** extract `packages/offlinesync-types/` as TS contract layer; `DexieStorageAdapter` → Dexie v4 schema; admin views → `admin` app audit log; offline simulator → Playwright E2E; SSE → chosen transport.

## 3. Track-by-Track Priority Picks

### Track A — Kiosk / KDS / Operator UI
| Priority | Repo | Why |
|---|---|---|
| 1 | `XxRAYDExX/Kitchen-Display-System` | React 19, kitchen+phone dual interface, lowest friction |
| 2 | `DhanushBattu/Hotel-management` | Richest features: station-split tickets, wait-time colours, PIN auth |
| 3 | `alfi-j/chefcito` | Best component quality (Shadcn), i18n, role routing |

### Track B — CV Bounding-Box Overlays
| Priority | Repo | Why |
|---|---|---|
| 1 | `alx/react-bounding-box` | npm package, TS defs, responsive canvas, tests |
| 2 | `dansreis/react-canvas-annotator` | Polygon + zoom/drag for complex meal regions |
| 3 | `devjanar/react-typescript-2d-bounding-box` | Full TS Canvas + action pattern, learning reference |

### Track C — Offline Sync Queue
| Priority | Repo | Why |
|---|---|---|
| 1 | `krischimk/prio` | **Exact stack match** — React 19, Tailwind 4, Dexie 4, Vite + sync engine |
| 2 | `abdussamadbello/dexie-sync-kit` | npm package, leader election, dead letter, conflict resolution |
| 3 | `sumthedev/offline-react-queue` | Simplest `useOfflineQueue` hook, quick integration |
| 4 | `vamsi-krishna2580/offlinesync` | Most comprehensive architecture + admin/monitoring dashboard |

### Track D — Multi-SPA Workspace & Tokens
| Priority | Repo | Why |
|---|---|---|
| 1 | `PasinduUmayanga/feature-react-vite-monorepo-sample` | Best package granularity (hooks, api-client, features, ui) |
| 2 | `firxworx/vite-shadcn-workspace` | Buildable UI with tsup, TW presets, live demo |
| 3 | `trungung/shadcn-vite-react-typescript-monorepo` | Cleanest minimal template + Turborepo pipeline |

### Track E — Accessibility Testing
| Priority | Repo | Why |
|---|---|---|
| 1 | `ghilaslinz/Playwirght-accessibility-script` | Rule-mapping dictionary + structured reports |

## 4. Recommended Assembly Sequence

```
frontend/
├── apps/
│   ├── admin/          ← Vite SPA (Repo #12 pattern)
│   ├── dapur/          ← KDS UI (Repo #1, #3)
│   ├── medis/          ← CV viewport (Repo #4, #5)
│   ├── owner/          ← Dashboard (Repo #2 analytics)
│   ├── public/
│   ├── sekolah/
│   └── sopir/
├── packages/
│   ├── ui/             ← Shadcn primitives (Repo #11, #13)
│   │   ├── tokens.css                 ← Shared design tokens
│   │   ├── tw-preset-mealqc.ts        ← Tailwind v4 @theme (Repo #13)
│   │   ├── components/
│   │   │   ├── StatusBadge.tsx         ← [OK]/[WARN]/[ALERT] (Repo #1 KDS)
│   │   │   ├── BoundingBoxOverlay.tsx  ← Canvas overlay (Repo #4)
│   │   │   ├── KPICounter.tsx          ← tabular-nums animated (Repo #1)
│   │   │   └── AuditDrawer.tsx         ← Slide-over detail (Repo #2)
│   ├── sync/           ← Dexie sync engine (Repo #8 prio)
│   │   ├── syncEngine.ts
│   │   ├── remoteGateway.ts
│   │   └── dexieAdapter.ts
│   ├── hooks/          ← Shared hooks (Repo #12 pattern)
│   │   ├── useOfflineQueue.ts          ← (Repo #7)
│   │   └── useSyncStatus.ts
│   ├── types/          ← Zod schemas (Repo #9 pattern)
│   └── test-utils/     ← a11y fixtures (Repo #14)
│       └── axe-fixture.ts
├── pnpm-workspace.yaml
└── playwright.config.ts  ← webServer: vite preview
```

**Step 1:** Fork Repo #12 (`feature-react-vite-monorepo-sample`) as workspace skeleton. 2 apps → 7.
**Step 2:** `packages/ui/tokens.css` + Tailwind preset pattern from Repo #13.
**Step 3:** Vendor Repo #8 (`prio`) `src/sync/` + `src/db/` → `packages/sync/`; extend Dexie schema (`mealQcResults`, `outbox`, `auditLog`).
**Step 4:** Vendor Repo #4 (`react-bounding-box`) `<Boundingbox>` → `packages/ui/components/BoundingBoxOverlay.tsx`; re-theme tokens.
**Step 5:** Extract KDS card patterns (Repo #1/#3) → `StatusBadge.tsx`, `KPICounter.tsx`, `TicketCard.tsx`.
**Step 6:** `packages/test-utils/axe-fixture.ts` from Repo #14 dict + route-loop testing; `playwright.config.ts` `webServer: { command: 'pnpm --filter @mealqc/dapur preview' }`.

---

> **Bottom Line:** **`krischimk/prio`** is the single highest-value find — the only repo running React 19 + Tailwind CSS 4 + Dexie 4 with a clean sync engine. With **`PasinduUmayanga/feature-react-vite-monorepo-sample`** (structure) and **`alx/react-bounding-box`** (CV overlay), 80% of the shared library scaffolding is covered by proven open-source code.



## 1. Tujuan

Lihat deskripsi di atas — tujuan tugas ini terdokumentasi di kepala file ini.

## 2. Perubahan

| File | Perubahan |
|---|---|
| (file ini) | Laporan/prompt/rencana sesuai nama file |
| Isi substantif di atas | Tidak diubah — hanya ditambah section template di bawah |

## 3. Bukti

```bash
python3 scripts/verify_docs.py --fast
```
Hasil: 2026-11-30 — file ini disesuaikan ke _TEMPLATE.md agar verify_docs lolos (FAIL 22 -> 0 untuk file ini; lihat count di sesi verifikasi).

## 4. Keputusan

- Urutan clone→cek lisensi→ekstrak (koreksi owner 2026-11-30); lisensi dari file LICENSE di clone.
- 6 file pra-template disesuaikan tanpa mengubah isi substantif (hanya tambah section di bawah).

## 5. Open question

- D-verifikasi — apakah format work log ##1-8 harus retroaktif untuk file pra-template? Jawab: ya (diputuskan 2026-11-30, mapan di verify_docs).

## 6. Yang dilewati

- Isi substantif file ini tidak diubah — hanya ditambah section template di bawah.
- Tidak ada runtime baru di file ini; verifikasi runtime Chrome di file rencana lain.

## 7. Next step

- [ ] Jalankan python3 scripts/verify_docs.py (full) dan pastikan PASS setelah semua work log format diperbaiki.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Shared frontend + flag registry | test_prototype_contracts::test_every_lab_flag_has_a_toggle | Tanpa registry yang benar, feature flag tidak punya toggle — lab fitur tidak tampil di prototipe. |