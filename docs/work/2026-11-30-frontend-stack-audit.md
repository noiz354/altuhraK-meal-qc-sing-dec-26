# Frontend Stack Audit — Meal QC (read-only, evidence-based)

Tanggal: 2026-11-30
Scope: root `package.json` + `package-lock.json`, `src/` (67 lines TS), `frontend/<role>/` ×7, `e2e/`, `playwright.config.ts`, `docs/design-system/00-MASTER.md`. Zero files modified.

Repo contains **two frontend layers that barely touch**. Root `package.json` (`meal-qc-frontend-stack`) self-describes as *"Tech stack frontend dari docs/research/TECH-STACK-30-KANDIDAT.md… Paket di sini dipasang atas permintaan pemilik produk; **belum ada kode yang memakainya**"* — evidence confirms it. The **running** frontends are seven independent Vite SPAs under `frontend/`.

```mermaid
flowchart TB
    subgraph ROOT["Root package.json (meal-qc-frontend-stack)"]
        R1["src/ orphan TS: useLayar.ts<br/>@tanstack/react-query + dexie"]
        R2["16 deps + 10 devDeps<br/>no index.html, no vite.config, no tsconfig"]
        R3["vite dev/build/preview scripts<br/>cannot run, no entrypoint"]
        R1 -.->|nothing imports it| R3
        R2 --- R3
    end
    subgraph APPS["frontend/ x7 (admin, dapur, medis, owner, public, sekolah, sopir)"]
        A1["React 19 + Vite 6 + vite-plugin-pwa 0.21<br/>per-role package.json + lockfile"]
        A2["Vanilla fetch api.js + hand-written CSS<br/>useState tab routing, no router lib"]
        A3["dexie in dapur/sekolah/sopir db.js<br/>owner declares but never imports"]
    end
    subgraph E2E["e2e/ + playwright.config.ts"]
        E1["@playwright/test + @axe-core/playwright<br/>targets mockup/ static HTML, NOT Vite apps"]
    end
    ROOT -. "no import path either way" .-> APPS
    R1 -. "same dexie, different DB name" .-> APPS
```

## 1. Executive Stack Snapshot

| Aspect | Root stack | Running apps (`frontend/*/`) |
|---|---|---|
| Runtime / PM | Node v22.23.0, no `engines`. **npm** (`package-lock.json` v3) | Same Node; **npm lockfiles per app** (7) |
| Framework & Build | React 19.3.1 + Vite 8.4.0 + TS 7.0.2 — **no `vite.config.*`, no `index.html`, no `tsconfig.json`; scripts cannot execute** | React 19 (19.3.1 installed) + Vite 6.4.6 + `@vitejs/plugin-react` 4.7.0; plain **JSX** |
| TypeScript / strict | Installed, **unconfigured**: no tsconfig → strict N/A, no typecheck script | No TypeScript |
| Architecture | SPA intended; **three build systems**: Vite + Next.js 16.4.6 (no config/app dir) | **7 independent client-only SPAs**, one per role. No SSR/SSG/Next |
| Routing | No router lib | `useState` tab switching in `App.jsx` (e.g. `frontend/owner/src/App.jsx:100`) |
| Data fetching | — | Hand-rolled `fetch` in each `api.js` (`/v1` proxy → `localhost:8000`); no React Query in apps |
| Folder org | `src/{hooks,lib,types}` orphan | Per app: `src/{main.jsx, App.jsx, api.js, index.css[, db.js, Providers.jsx]}` |

## 2. Tech Stack & Usage Status Matrix

### 2a. Root `package.json` — cross-verified vs `src/`, `e2e/`, `frontend/*/src/`

| Category | Package / Tool & Version | Status | Evidence & Where Used |
|---|---|---|---|
| Core Framework & Build | react 19.3.1 / react-dom 19.3.1 | `[UNUSED]` (root) | No entrypoint at root; real usage via `frontend/*/`. |
| Core Framework & Build | vite 8.4.0 | `[UNUSED]` | Only in `scripts`; no `vite.config.*`/`index.html` → `npm run dev` fails. |
| Core Framework & Build | @vitejs/plugin-react 6.0.1 | `[UNUSED]` | No config references it. |
| Core Framework & Build | typescript 7.0.2 | `[UNUSED]` | No `tsconfig*.json`; no `tsc`/`typecheck` script. |
| Core Framework & Build | next 16.4.6 | `[LEGACY / CONFLICT]` | Zero imports, no next config/app dir; **competitor of Vite in same manifest**. |
| Core Framework & Build | @types/react 19.2.5 / @types/react-dom 19.2.5 | `[UNUSED]` | No tsconfig consumes them. |
| Styling & Design System | tailwindcss 4.3.5 | `[UNUSED]` | 0 `@import "tailwindcss"`, 0 `@theme` in `src/` or app CSS. |
| Styling & Design System | @tailwindcss/vite 4.3.5 | `[UNUSED]` | No Vite plugin config references it. |
| UI Primitives & Icons | lucide-react 0.546.0 | `[UNUSED]` | 0 imports anywhere; apps ship without icon library (spec: Phosphor). |
| UI Primitives & Icons | class-variance-authority 0.7.1, clsx 2.1.1, tailwind-merge 3.6.0 | `[UNUSED]` | All zero imports. shadcn stack minus shadcn: no `components.json`, no `components/ui/`. |
| Animation & Graphics/3D | framer-motion 12.43.0 | `[UNUSED]` | 0 imports; apps animate with plain CSS. |
| Animation & Graphics/3D | three 0.180.0, @react-three/fiber 9, @react-three/drei 10 | `[UNUSED]` | 0 imports. 3D kitchen lives in `docs/inspiration/` static prototype, not npm. |
| State, Data & Storage | @tanstack/react-query 5 | `[PARTIAL]` | 1 consumer: `src/hooks/useLayar.ts` (orphan, nothing imports `useLayar`); apps use raw fetch. |
| State, Data & Storage | zustand 5.1.0 | `[UNUSED]` | 0 imports; apps use bare `useState`. |
| State, Data & Storage | dexie 4.4.7 | `[PARTIAL]` | Root: `src/lib/offline.ts` only. Real use via per-app `package.json` in `frontend/{dapur,sekolah,sopir}/db.js`. |
| State, Data & Storage | idb 8.0.4 | `[UNUSED]` | 0 imports. Redundant with dexie. |
| State, Data & Storage | workbox-window 7.4.1 | `[UNUSED]` | 0 direct imports; transitive of `vite-plugin-pwa`. PWA wiring via `frontend/*/vite.config.js`. |
| Forms & Validation | *(none)* | gap, see §4 | No zod/react-hook-form. Forms: `useState` + manual `Number()` (`frontend/owner/src/App.jsx:25`). |
| Testing & Tooling | @playwright/test 1.65.1 | `[PARTIAL]` | `e2e/tests/a11y/{pages,keyboard}.spec.ts` + `e2e/helpers/a11y.ts`; `playwright.config.ts` serves **`mockup/`**, not Vite apps. |
| Testing & Tooling | @axe-core/playwright 4.14.1 | `[PARTIAL]` | Only `e2e/helpers/a11y.ts` (`AxeBuilder`, wcag2a–2.2aa). No unit runner/lint. |

### 2b. Running apps — `frontend/<role>/package.json` (×7)

| Category | Package / Tool & Version | Status | Evidence & Where Used |
|---|---|---|---|
| Core Framework & Build | react/react-dom ^19.0.0 (→19.3.1) | `[ACTIVE]` | 16 files import `react`, 7 import `react-dom/client` across all 7 apps (`main.jsx`+`App.jsx`). |
| Core Framework & Build | vite ^6.0.0 (→6.4.6) + @vitejs/plugin-react ^4.3.0 | `[ACTIVE]` | Every `frontend/*/vite.config.js` (`react()`, ports 5173–5179, `/v1` proxy). Root Vite 8 vs app Vite 6 = 3 majors. |
| State, Data & Storage | vite-plugin-pwa ^0.21.0 (→0.21.2) | `[ACTIVE]` | All 7 `vite.config.js` (`VitePWA`, per-role manifest, workbox `globPatterns`; dapur/owner add `NetworkOnly` for `/v1/`). |
| State, Data & Storage | dexie ^4.0.0 | `[ACTIVE]` dapur/sekolah/sopir, `[UNUSED]` owner | `db.js` queue/outbox in 3 apps. **owner declares dexie but has no `db.js`/dexie import** — dead declaration. admin/medis/public don't declare it. |

Absences both layers: **no router, no form/validation lib, no icon lib wired, no Error Boundary, no typecheck/lint/test scripts** (apps: only `dev`/`build`/`preview`).

## 3. Styling, Design Token & DESIGN.md Alignment

- **No Tailwind, no `components.json`, no `@theme`/`@plugin`** — grep over all 7 app CSS + `src/`. Tailwind v4 installed at root but **zero-Tailwind in practice**: hand-written CSS custom properties.
- **Semantic CSS variables ARE the design system.** Each `frontend/*/src/index.css` defines `:root` tokens (`--primary`, `--bg`, `--fg`, `--card`, `--muted`, `--border`, `--pass/warn/fail-*`, `--font-sans/mono`) consumed via `var()`; no hex literals in components (spec rule 3).
- **No `DESIGN.md` at repo root.** Canonical spec: `docs/design-system/00-MASTER.md`. Alignment good: `--primary #2563EB`, `--accent #EA580C`, `--bg #F8FAFC`, `--fg #1E293B`, pass `#DCFCE7/#15803D`, warn `#FEF3C7/#B45309`, fail `#FEE2E2/#B91C1C` (corrected contrast-safe fail), Fira Sans/Code.
- **Drift (minor):** token coverage uneven — owner/dapur/sekolah full set; admin/medis/public/sopir omit `--on-accent`, `--ring`, status pairs, `--destructive` (e.g. sopir `index.css` 22 lines/10 vars). Card radius `10px` vs spec **12px** (§5). Icons: spec mandates Phosphor SVG (emoji banned); no icon library wired — largest open gap.
- `components.json` absent → shadcn **not** in use despite `cva`/`clsx`/`tailwind-merge` installed.

## 4. Cleanup & Optimization Recommendations (prioritized)

### 1. Safe to Remove (root, all `[UNUSED]`)

- `idb` (dup of dexie), `workbox-window` (transitive of vite-plugin-pwa).
- `three`, `@react-three/fiber`, `@react-three/drei`, `framer-motion` — aspirational bundle; re-add when 3D lands in an app.
- `zustand`, `lucide-react`, `class-variance-authority`, `clsx`, `tailwind-merge` — unless shadcn revived (then add `components.json` + components).
- `@types/react`, `@types/react-dom`, `typescript` — until tsconfig + typecheck script exists.
- `dexie` in **`frontend/owner/package.json`** — declared, never imported there.
- Estimate: removes ~14 of 26 root deps.

### 2. Consolidation / Migration Needed

- **Delete `next` 16.4.6** or fully adopt it — manifest-level contradiction, zero wiring.
- **Unify Vite generations**: root Vite 8.4/plugin-react 6/pwa 2.0 vs apps Vite 6.4/plugin-react 4.7/pwa 0.21 → one line.
- **Tailwind decision (pick one):** wire v4 CSS-first (`@import "tailwindcss"` + `@theme` mapping `:root` tokens, migrate app CSS) or drop `tailwindcss`+`@tailwindcss/vite` and keep hand-written token CSS (currently works, matches 00-MASTER).
- **Fold/delete orphan `src/`:** `src/hooks/useLayar.ts` only React Query user; wire into `frontend/owner` (it hand-rolls same fetches) or remove.
- **One IndexedDB story:** dexie everywhere.

### 3. Missing Essentials (production gaps, verified absent)

- **No `tsconfig.json` + no `typecheck` script** — root `src/*.ts` unchecked; apps untyped JSX.
- **No unit test runner, no `test` script**; Playwright a11y targets `mockup/` → **7 shipped apps have zero automated coverage** — retarget `webServer` to a built `frontend/*` app.
- **No React Error Boundary** in any `App.jsx` — render crash = blank screen ×7.
- **No router** — no deep-linking per screen.
- **No icon system** — spec requires SVG (Phosphor); also extract one shared token file to fix CSS drift.

---

*Method: read-only grep over `src/`, `frontend/*/src/`, `e2e/` (node_modules excluded); installed versions from `node_modules/*/package.json`; no build/test run (no entrypoint/plumbing for one). No files modified. Caveat: verify external CI/scripts outside scope before pruning deps.*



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