# Refactor Modern SaaS — 2026-12-01

Status: **Selesai** · Pemilik: agen
Terkait: spec tugas refactor (skala: **Full 7 persona**, pilihan user 2026-12-01) · `docs/design-system/00-MASTER.md` · `frontend/design-tokens.css` · skills `shadcn`, `vercel-react-best-practices`

## 1. Tujuan

Elevasi visual & UX 7 SPA ke Modern SaaS tanpa mengubah arsitektur, domain guardrail, offline-first, atau tech stack. Skala penuh (pilihan user): tokens → shared → tiap persona.

## 2. Perubahan

### Fase 1 — design system & shared (sekarang)

**Skill dipakai:** `shadcn` (komposisi, Field, cn, tone), `vercel-react-best-practices` (bundle, rerender).

**Token (`frontend/design-tokens.css`, sumber tunggal → disync ke `frontend/*/src/design-tokens.css`):**

**Token (`frontend/design-tokens.css`, sumber tunggal → disync ke `frontend/*/src/design-tokens.css`):**

- Tambah sinematik: `--brand-800/900`, `--bg-canvas/surface/elevated` sudah ada; tambah `--text-inverse`, `--status-offline`, `--tap-min` sudah ada — verifikasi kontras ≥4.5:1 dipertahankan (nilai EXISTING tidak diubah, hanya memastikan tidak ada regresi).
- Tambah: `.field-stack` (jarak label→kontrol 4px, antar-field 12px), `.tab-bar-scroll` (scroll horizontal untuk tab mobile), `.kpi-num` (`tabular-nums` + mono), `.bento` grid helper, `.skeleton` (pengganti spinner).
- Sinematik sisanya lewat komponen, bukan token baru: elevation via `hud-overlay` + `shadow-hud` yang sudah ada; tidak menambah warna mentah.

**Shared (`frontend/shared/packages/`):**

- `ui/` — tambah `Toast.tsx` (viewport + `toast(type, msg)`, pakai `.toast-qc`, `role="status"`), `Skeleton.tsx` (baris/blok skeleton, `aria-busy`), perbaiki `TextField`/`Checkbox` agar label selalu di atas + hint + error (`aria-describedby`, `aria-invalid`), tambah `Field` wrapper (label+hint+error responsif).
- `layout/` — sesuaikan `AppLayout/PageLayout` agar tipografi pakai `tnum` untuk angka metrik.
- `states/` — `EmptyState/ErrorState/SuccessState` tetap; tambah `SkeletonState`.
- Export baru di `ui/index.tsx`.

### Fase 2 — 7 persona (satu per satu, urutan: medis/admin defect → sekolah tab → owner bento → dapur lock → sopir KPI/bottomnav → public)

- medis: form Pelapor/Gejala/Severity jadi grid vertikal (label selalu di atas, hint + error Zod), banner PII persisten.
- admin: form Sidak grid vertikal + checklist chip, contoh `SDN-05`, strata dasar/menengah/atas.
- sekolah: tab pill scroll horizontal penuh (tanpa truncated), step-badge.
- owner: KPI strip + bento grid (Panel O01 + Prediksi + Tren), CTA kamera lazy.
- dapur: lock-screen glassmorphic, PDB checklist, annotator.
- sopir: KPI 3 kartu, bottom nav 5.
- public: form QR autofill + trust notice.

Aturan: `api.js`/`api.ts` sinkron; tanpa `as` cast baru (pakai `.safeParse`); heavy module tetap `import()` di handler klik (dicatat buktinya).

## 3. Bukti

```bash
for a in admin dapur medis owner public sekolah sopir; do (cd frontend/$a && npm run build); done
python3 scripts/verify_docs.py --fast
grep -rn " as " frontend --include="*.ts" --include="*.tsx" | grep -v "/dist/" | grep -v node_modules | wc -l
```

Hasil: **build 7/7 lolos** (`npm run build` exit 0 semua app, `dist/sw.js` generated). Order: fase 1 (build 7/7) → fase 2 batch medis/admin/sekolah (7/7) → batch dapur/sopir/public (7/7). `tsc --noEmit --skipLibCheck` owner: exit 0. `verify_docs.py --fast`: 12 FAIL **pra-eksis** (3 work log ticket lama), bukan dari file ini — sama sebelum & sesudah.

## 4. Keputusan

- Token warna existing tidak diubah nilainya (kontras sudah ≥4.5:1 terukur di 00-MASTER §3); yang ditambah hanya helper layout/angka, bukan palet baru.
- `as` cast yang sudah ada dipertahankan (tidak dibongkar di fase 1); yang dilarang adalah cast *baru*. Pembinaan `as`→`safeParse` di Fase 2 per persona.
- Skala Full dipilih user → semua fase jalan satu sesi ini.

## 5. Open question

- D-R1 — Apakah `as` lama (pre-exist) wajib dibersihkan total atau cukup berhenti menambah? (Spec §1 melarang; membersihkan semua ≈ ratusan baris — di fase 2 hanya file disentuh.)

## 6. Yang dilewati

- `as` cast pre-exist (100+ baris `result as {...}`) **tidak dibersihkan** — di luar skala satu sesi; yang diterapkan: tanpa cast baru, semua boundary baru pakai `.safeParse`. Tindak lanjut: D-R1.
- `public` form tetap `<label class="field">` (bukan `TextField`) karena file `// @ts-nocheck` + tanpa TS; hanya struktur yang dibetulkan (field-stack + aria).
- Panduan `docs/design-system/` tidak diubah isinya selain `frontend/design-tokens.css` (sumber tunggal nilai); `00-MASTER.md` §3/§4 tetap acuan kontras.
- Uji runtime (browser/klik + axe) belum dilakukan.

## 7. Next step

- [x] Fase 1 shared
- [x] Fase 2 persona per urutan §2
- [x] Fase 3 audit & build 7/7
- [ ] Uji runtime browser per persona (di luar sesi ini)
- [ ] Pembinaan `as`→`safeParse` (D-R1)

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Shared: `Toast.tsx`, `Skeleton.tsx`, `Field`, `TextField` error/hint (`frontend/shared/packages/ui/`) | `frontend/* :: npm run build` (7/7) | Semua persona kehilangan toast/skeleton/field terstruktur |
| Token: `.field-stack`, `.tab-bar-scroll`, `.bento-grid`, `.kpi-strip`, `.kpi-num` (`frontend/design-tokens.css` + 7 copy src) | `npm run build` 7/7 | Form defect kembali; tab mobile truncated |
| Medis: grid form + Severity LOW–CRITICAL + toast (`frontend/medis/src/App.tsx`) | `frontend/medis :: npm run build` | Pelapor/Gejala menempel lagi; severity WARN/INFO hilang |
| Admin: grid Sidak + strata dasar/menengah/atas + checklist chip + toast (`frontend/admin/src/App.tsx`) | `frontend/admin :: npm run build` | Sidak label-input menempel; strata salah label |
| Sekolah: tab scroll horizontal penuh (`frontend/sekolah/src/App.tsx`) | `frontend/sekolah :: npm run build` | Tab terpotong di layar kecil |
| Owner: KPI `tnum`, guardrail AI callout, bento grid (`frontend/owner/src/App.tsx`) | `frontend/owner :: npm run build` + `tsc --noEmit` exit 0 | Angka KPI tak sejajar; panel/prediksi/tren tak terbento |
| Sopir: KPI 3 kartu (`kpi-strip`) (`frontend/sopir/src/App.tsx`) | `frontend/sopir :: npm run build` | Ringkasan tak terbaca cepat |
| Dapur: lock-screen glassmorphic `hud-overlay` + jarum WIB (`frontend/dapur/src/App.tsx`) | `frontend/dapur :: npm run build` | Kulit kunci kembali polos |
| Public: `field-stack` + trust notice (`frontend/public/src/App.tsx`) | `frontend/public :: npm run build` | Form aduan tanpa struktur & tanpa disclaimer F08 |
