# Meal QC — Tech Stack Recommendation 2026
**Principal Frontend & Platform Architect Review**
*Diperbarui: Desember 2026 | Konteks: PWA offline-first untuk instansi pemerintah Indonesia*

> **Catatan penyalinan (2026-12-01):** Dokumen ini disalin apa adanya dari rekapitulasi user
> (hasil review arsitek, bukan output build). Seluruh klaim versi di bawah adalah
> **belum terverifikasi terhadap registry** — lihat kolom ⚠️ dan daftar H1–H15.
> Pemetaan ke kondisi repo nyata ada di `docs/work/2026-12-01-tech-stack-recommendation.md`.

---

## A. RINGKASAN EKSEKUTIF (10 Poin Utama)

1. **Node.js 20 sudah EOL** — Node.js 20 mencapai EOL pada 30 April 2026 dan harus segera diganti. Pindah ke Node 22 minimum, sebaiknya Node 24.

2. **Upgrade Vite ke v8 adalah prioritas arsitektur** — Vite 8 menggunakan Rolldown sebagai bundler tunggal berbasis Rust, memberikan build 10–30× lebih cepat sambil mempertahankan kompatibilitas plugin penuh. Vite 8 stabil per 12 Maret 2026. Ini bukan upgrade kosmetik — ini perubahan arsitektur fundamental.

3. **Vitest sudah mencapai v5.1** — Vitest 5.0 dirilis September 2026 dan 5.1 pada November 2026. Namun Vitest 4.0 sudah membawa Browser Mode stabil, dukungan Visual Regression testing, dan Playwright Trace support — keduanya layak produksi.

4. **nginx 1.27 perlu diperbarui** — nginx mainline terbaru sudah berada di versi 1.31.x berdasarkan tag Docker resmi. nginx 1.27 masih dalam siklus stable, namun image Chainguard menggunakan nginx 1.31. Gunakan `nginx/nginx-unprivileged:1.31-alpine3.24` atau Chainguard.

5. **CSS vanilla dipertahankan — keputusan tepat** — `@layer`, `@scope`, container queries, dan View Transitions API sudah masuk Baseline Widely Available sejak Vite 7 mengadopsi standar Baseline Widely Available yang menandakan fitur bekerja lintas browser selama minimal 30 bulan.

6. **iOS Safari tetap menjadi constraint terbesar** — Tidak ada Background Sync, Web Push hanya setelah install, Periodic Background Sync tidak didukung. Strategi flush outbox harus multi-event: `online`, `visibilitychange`, dan app open.

7. **Offline-sync engine: Dexie + custom outbox sudah cukup untuk MVP** tetapi ElectricSQL dan PowerSync menawarkan conflict resolution yang lebih matang untuk skala 100+ dapur — perlu evaluasi lanjutan di Fase 2.

8. **Keycloak tetap pilihan terkuat** untuk RBAC 7 peran dengan kepatuhan pemerintah, dengan pola BFF + cookie httpOnly wajib — token akses tidak boleh pernah menyentuh `localStorage`.

9. **Container security perlu diupgrade** — Chainguard nginx berjalan sebagai unprivileged user bernama nginx tanpa forking dan menjadi rekomendasi utama pengganti `nginx:1.27-alpine` untuk meminimalkan CVE di lingkungan pemerintah.

10. **Paraglide JS (inlang) menggantikan custom i18n** — Type-safe, zero-runtime overhead, tree-shakeable per-locale, cocok untuk monorepo 7 aplikasi tanpa menambah bundle size signifikan.

---

## B. TABEL EVALUASI PER LAPISAN

### 🔧 Layer 1: Build & Toolchain

| Kandidat | Versi Terverifikasi | Cocok dengan Batasan | Risiko | Rekomendasi |
|---|---|---|---|---|
| **Vite 8** (Rolldown) | 8.4.0 (Nov 2026) ✅ | ✅ React 19, ESM, 7 PWA apps | Plugin breaking changes (auto-compat tersedia) | ✅ **PILIH INI** |
| Vite 6 (existing) | 6.x | ✅ Sudah berjalan | EOL path, bundler split esbuild+Rollup | ❌ Upgrade sekarang |
| Rspack + Rsbuild | ~1.3.x ⚠️ perlu verifikasi | ⚠️ Plugin ecosystem beda | Ekosistem Vite lebih matang untuk PWA | ❌ Tidak direkomendasikan |
| Turbopack (Next.js only) | - | ❌ Terikat Next.js | Tidak relevan | ❌ |

**Alasan pilih Vite 8:** Rolldown membuka kapabilitas yang sulit dengan setup dual-bundler sebelumnya, termasuk full bundle mode, chunk splitting lebih fleksibel, module-level persistent caching, dan Module Federation. Compatibility layer otomatis mengkonversi konfigurasi esbuild dan rollupOptions yang ada ke ekuivalen Rolldown dan Oxc, sehingga banyak proyek berjalan tanpa perubahan konfigurasi.

**React Compiler:** Tersedia sebagai Babel/Oxc plugin untuk React 19. Aktifkan secara bertahap per-komponen, bukan global — risiko rendah, gain signifikan pada komponen list berat (dashboard distribusi).

---

### 📦 Layer 2: Offline & Sync Engine

| Kandidat | Versi | Cocok | Risiko | Rekomendasi |
|---|---|---|---|---|
| **Dexie 4 + custom outbox** (existing) | 4.x ✅ | ✅ Sudah terintegrasi, ringan | Conflict resolution manual, iOS flush harus custom | ✅ **Fase 0-1** |
| **Serwist** | ~9.x ⚠️ perlu verifikasi manual | ✅ Wrapper Workbox modern, TypeScript-first | Relatif baru, komunitas lebih kecil dari Workbox langsung | ✅ **Ganti vite-plugin-pwa Workbox** |
| PowerSync | Cloud SaaS / self-host | ⚠️ Perlu self-host untuk data pemerintah | Dependensi eksternal, lisensi perlu dicek | 🔄 Evaluasi Fase 2 |
| ElectricSQL | ~1.x ⚠️ perlu verifikasi | ⚠️ PostgreSQL-native sync, kompleks | Butuh PostgreSQL di backend FastAPI | 🔄 Evaluasi Fase 2 |
| RxDB | 15.x ⚠️ perlu verifikasi | ⚠️ Overkill untuk outbox sederhana | Bundle size besar, lisensi ada edisi komersial | ❌ Terlalu berat |
| TanStack DB | Alpha ⚠️ | ❌ Belum production-ready | Status alpha per 2026 | ❌ Terlalu dini |

**Rekomendasi arsitektur Outbox:**
```
IndexedDB (Dexie) → Outbox Queue → Flush Triggers:
  - navigator.onLine event
  - document.visibilitychange → 'visible'
  - App open / focus
  - Periodic check saat koneksi stabil
```

**Serwist vs vite-plugin-pwa + Workbox langsung:** Serwist menyediakan API TypeScript yang lebih ergonomis, namun `vite-plugin-pwa` sudah cukup mature. Pertahankan `vite-plugin-pwa` jika upgrade ke Vite 8 sudah stabil — evaluasi Serwist di Fase 1.

---

### 🗄️ Layer 3: Penyimpanan Media (Foto & Video)

| Mekanisme | Cocok iOS Safari | Kuota | Performa | Rekomendasi |
|---|---|---|---|---|
| **IndexedDB (Dexie)** | ✅ | Terbatas (~50-500MB) | Cukup untuk foto | ✅ **Default untuk foto** |
| **OPFS (Origin Private File System)** | ✅ iOS 17+ | Jauh lebih besar | Lebih cepat untuk binary besar | ✅ **Untuk video recording** |
| Cache API | ✅ | Terbatas | Untuk assets statis saja | ✅ Hanya assets |

**Strategi hibrida yang direkomendasikan:**
- Foto nampan → Kompres di browser → IndexedDB outbox (antrean kecil, cepat di-flush)
- Rekaman MediaRecorder (video CCTV) → OPFS (stream langsung ke file, tidak habis RAM)
- Gunakan `navigator.storage.persist()` pada app launch untuk mencegah eviction data siswa yang sensitif

---

### ✅ Layer 4: Validasi Schema

| Kandidat | Versi | Bundle Size | TypeScript | Cocok Zod 4 | Rekomendasi |
|---|---|---|---|---|---|
| **Zod 4** (existing) | 4.1.8 ✅ | Lebih kecil dari Zod 3 | ✅ Inferensi tipe terbaik | - | ✅ **PERTAHANKAN** |
| Valibot | ~1.x | ⚡ Sangat kecil (tree-shakeable) | ✅ | Sintaks beda | ⚠️ Migrasi cost tinggi |
| ArkType | ~2.x ⚠️ verifikasi | Kecil | ✅ TypeScript-native | Beda paradigma | ⚠️ Overkill untuk proyek ini |

**Alasan pertahankan Zod 4:** Zod 4.1.8 sudah menyelesaikan sebagian besar isu performa Zod 3. Ekosistem (React Hook Form, TanStack Query, openapi-typescript) semua native support Zod. Migrasi tidak ada benefit signifikan.

---

### 🔌 Layer 5: Kontrak API (FastAPI Backend)

| Kandidat | Versi | Generator Client | FastAPI Support | Rekomendasi |
|---|---|---|---|---|
| **openapi-typescript 7** (baseline) | 7.x ✅ | ❌ Hanya types, bukan client | ✅ | ✅ Untuk types |
| **@hey-api/openapi-ts** | ~0.x ⚠️ verifikasi | ✅ Generate client + types | ✅ | ✅ **TAMBAHKAN INI** |
| Orval | ~7.x ⚠️ verifikasi | ✅ React Query hooks + Zod | ✅ | ✅ Alternatif kuat |

**Rekomendasi:** Gunakan kombinasi:
- `openapi-typescript` untuk type generation (sudah ada)
- `@hey-api/openapi-ts` untuk generate typed fetch client yang menggantikan custom hooks `useBatchList` / `useSettings` secara bertahap
- Sumber tunggal: `openapi.json` yang di-generate FastAPI (`/openapi.json`) → CI pipeline → auto-generate

---

### ⚡ Layer 6: Realtime (Dashboard Distribusi)

| Kandidat | Latency | Self-host | Skalabilitas | Cocok untuk Proyek | Rekomendasi |
|---|---|---|---|---|---|
| **SSE** (baseline) | Medium | ✅ Via FastAPI | 100+ koneksi = oke | ✅ Simpel, HTTP/2 | ✅ **Fase 0-1** |
| WebSocket | Low | ✅ | Butuh state server | ⚠️ Kompleks | ⚠️ Jika SSE tidak cukup |
| **Centrifugo** | Low | ✅ Self-host | Sangat scalable | ✅ Cocok untuk 100+ dapur | ✅ **Fase 2 jika SSE tidak cukup** |
| NATS + JetStream | Very Low | ✅ | Enterprise-grade | ⚠️ Overkill untuk saat ini | ❌ Terlalu kompleks |

**Rekomendasi:** SSE via FastAPI sudah cukup untuk 100+ dapur di dashboard distribusi pagi (read-heavy, tidak butuh bidirectional). Jika muncul kebutuhan bi-directional (chat dapur-sekolah, ack sistem), upgrade ke Centrifugo yang self-hostable dan mendukung SSE + WebSocket dengan fallback otomatis.

---

### 📹 Layer 7: Streaming CCTV (HLS/WHEP)

| Kandidat | WHEP Support | HLS Support | Self-host | Latensi | Rekomendasi |
|---|---|---|---|---|---|
| **MediaMTX** (baseline) | ✅ | ✅ | ✅ | Low (<1s WHEP) | ✅ **PERTAHANKAN** |
| go2rtc | ✅ | ✅ | ✅ | Sangat low | ✅ Alternatif ringan |
| LiveKit | ✅ | ⚠️ | ✅ | Very low | ⚠️ Overkill, fokus WebRTC conferencing |

**Player HLS:**
| Kandidat | Bundle Size | iOS Safari | LLHLS | Rekomendasi |
|---|---|---|---|---|
| **hls.js 1.5** (existing) | ~300KB | ✅ Fallback | ✅ | ✅ **Pertahankan untuk rekaman** |
| **video.js + VHS** | Besar | ✅ | ✅ | ❌ Terlalu besar |
| **Native `<video>` + WHEP** | 0KB | ✅ iOS 17+ | WebRTC | ✅ **Untuk live CCTV** |

**Rekomendasi:** MediaMTX dipertahankan. Untuk live CCTV: gunakan WHEP + native `<video>` untuk latensi <1 detik. hls.js hanya untuk playback rekaman (VOD). Ini mengurangi dependency bundle size untuk use case live.

---

### 🔐 Layer 8: Autentikasi (7 Peran, RBAC)

| Kandidat | Self-host | RBAC | OIDC/PKCE | Lisensi | Gov-ready | Rekomendasi |
|---|---|---|---|---|---|---|
| **Keycloak 26** (baseline) | ✅ | ✅ Sangat mature | ✅ | Apache 2.0 | ✅ Banyak digunakan pemerintah | ✅ **PERTAHANKAN** |
| Zitadel | ✅ | ✅ | ✅ | Apache 2.0 | ✅ | ✅ Alternatif modern |
| Ory Hydra + Kratos | ✅ | ✅ | ✅ | Apache 2.0 | ⚠️ Kompleks setup | ⚠️ |

**Pola BFF yang wajib diimplementasi:**

```
Browser ←(httpOnly cookie)→ BFF (FastAPI) ←(Bearer token)→ Keycloak
                                     ↓
                              Token akses: hanya di memori
                              Refresh token: httpOnly cookie
                              Tidak ada token di localStorage / sessionStorage
```

**Alasan pertahankan Keycloak:** Ekosistem paling mature untuk 7 peran dengan fine-grained authorization, audit log built-in, dan reputasi di sektor publik Indonesia. Zitadel adalah alternatif valid jika tim menginginkan UI admin yang lebih modern.

---

### 📊 Layer 9: Observability

| Kandidat | Self-host | Session Replay | Masking PII | Cost | Rekomendasi |
|---|---|---|---|---|---|
| **Sentry** (baseline) | ✅ (self-host Sentry OSS) | ✅ | ✅ Harus dikonfigurasi | Freemium/berbayar | ✅ Jika self-host |
| **OpenTelemetry + Grafana Stack** | ✅ | ❌ (tambah Grafana Faro) | ✅ Manual | Open source | ✅ **PILIH INI untuk gov** |

**Rekomendasi stack Observability untuk pemerintah:**
```
Frontend → OpenTelemetry Web SDK (traces, metrics)
         → Grafana Faro (session, errors, Web Vitals)
Backend  → Grafana Alloy (collector)
         → Tempo (traces) + Loki (logs) + Prometheus (metrics)
         → Grafana Dashboard
```

**Masking Session Replay:** Wajib mask semua field yang mengandung nama siswa, NIS, nama sekolah, dan foto. Gunakan selector-based masking (`data-sentry-mask` atau kelas CSS `.pii-mask`). Audit reguler setiap 3 bulan sesuai UU PDP.

---

### 🧪 Layer 10: Testing

| Komponen | Versi Terverifikasi | Rekomendasi |
|---|---|---|
| Vitest | 5.1 (Nov 2026) ✅ | ✅ Upgrade ke v5 — Browser Mode stable |
| Playwright | ~1.49+ ⚠️ verifikasi | ✅ E2E + offline simulation via `page.setOfflineMode()` |
| MSW 2 | 2.x ✅ | ✅ Pertahankan — service worker mocking terbaik |
| axe-core | ~4.x ✅ | ✅ Pertahankan — WCAG 2.2 AA enforcement |
| Testing Library | 16.x ⚠️ verifikasi | ✅ Pertahankan |

**Strategi offline testing dengan Playwright:**
```javascript
// Simulasi offline → flush outbox → back online
await page.context().setOffline(true);
await page.click('[data-testid="submit-foto"]');
// Verifikasi entry masuk outbox IndexedDB
await page.context().setOffline(false);
// Verifikasi sync berhasil dan badge hapus
```

---

### 🎨 Layer 11: Design System

| Kandidat | Versi | Cocok CSS Vanilla | Token Format | Rekomendasi |
|---|---|---|---|---|
| **Style Dictionary 4** (baseline) | 4.x ✅ | ✅ | W3C Design Token Format | ✅ **PERTAHANKAN** |
| Terrazzo | ~0.x ⚠️ verifikasi | ✅ | W3C Design Token Format | ✅ Alternatif modern |

**CSS Modern yang menggantikan kebutuhan library styling:**
```css
/* @layer untuk cascade management */
@layer reset, tokens, base, components, utilities;

/* @scope untuk component isolation tanpa CSS Modules */
@scope (.card) {
  .title { font-size: var(--text-lg); }
}

/* Container Queries untuk responsive components */
@container sidebar (min-width: 300px) {
  .nav-label { display: block; }
}

/* View Transitions untuk navigasi antar peran */
@view-transition { navigation: auto; }
```

Ini sudah cukup menggantikan Tailwind atau CSS-in-JS untuk proyek ini. **Batasan CSS vanilla dipertahankan — tidak ada trade-off negatif.**

---

### 🌐 Layer 12: i18n Bertipe

| Kandidat | Type-safe | Bundle | Runtime | Rekomendasi |
|---|---|---|---|---|
| **Custom JSON** (existing) | ❌ Tidak ada | 0KB overhead | ✅ | ⚠️ Tidak scalable 7 app |
| **Paraglide JS (inlang)** | ✅ Compile-time | ⚡ Tree-shakeable | 0 runtime | ✅ **PILIH INI** |
| i18next | ✅ (dengan plugin) | ~30KB | Runtime | ⚠️ Overkill |

**Alasan Paraglide:** Compile-time type safety, hanya bundle string yang digunakan per halaman, zero runtime overhead — cocok untuk PWA yang perlu bundle kecil. Migrasi dari custom JSON relatif mudah karena format file mirip.

---

### 🏗️ Layer 13: Monorepo

| Kandidat | Versi | Remote Cache | Incremental Build | Rekomendasi |
|---|---|---|---|---|
| **pnpm 10 + Turborepo 2** (baseline) | ✅ | ✅ | ✅ | ✅ **PERTAHANKAN** |
| Nx | ~20.x ⚠️ verifikasi | ✅ | ✅ | ⚠️ Overkill, migrasi cost tinggi |

**Alasan pertahankan Turborepo:** Untuk 7 PWA + 1 shared package, Turborepo sudah lebih dari cukup. Nx akan menambah kompleksitas tanpa benefit signifikan pada ukuran monorepo ini.

---

### 🐳 Layer 14: Container & Supply Chain

| Komponen | Baseline | Rekomendasi 2026 | Alasan |
|---|---|---|---|
| **Runtime image** | `nginx:1.27-alpine` | `nginx/nginx-unprivileged:1.31-alpine3.24` | Versi 1.31 sudah tersedia di Docker Hub; unprivileged untuk keamanan |
| **Alternatif premium** | - | `cgr.dev/chainguard/nginx` | Chainguard nginx menggunakan nginx-1.31, dijalankan sebagai user 65532 (non-root); CVE mendekati zero |
| **Build image** | `node:20-alpine` | `node:24-alpine` | Node 20 EOL |
| **Scanner CVE** | Trivy | Trivy + Grype (double-check) | Redundansi untuk compliance pemerintah |
| **SBOM** | Syft | Syft (pertahankan) | Format SPDX/CycloneDX |
| **Signing** | Cosign | Cosign + SLSA Provenance L2 | Untuk rantai supply chain pemerintah |

---

### 🗺️ Layer 15: Peta & Chart

| Komponen | Kandidat | Versi | Rekomendasi |
|---|---|---|---|
| **Peta** | MapLibre GL JS | 5.x ✅ | ✅ **PERTAHANKAN** — open source, self-hostable |
| **Tile format** | PMTiles | v3 ✅ | ✅ **PERTAHANKAN** — serverless tile serving, cocok self-host |
| **Chart dashboard** | ECharts 6 | 6.x ✅ | ✅ Untuk dashboard distribusi kompleks |
| **Chart ringan** | uPlot | ~1.6.x ⚠️ verifikasi | ✅ Untuk time-series realtime (SSE feed) |
| **Chart alternatif ringan** | Observable Plot | ~0.6.x ⚠️ verifikasi | ⚠️ API berbeda, migrasi cost |

---

## C. STACK FINAL

| Lapisan | Library/Tool | Versi Minimum | Status |
|---|---|---|---|
| **Runtime** | Node.js | 24.x (LTS) | ✅ Stabil |
| **Package Manager** | pnpm | 10.x | ✅ Stabil |
| **Monorepo** | Turborepo | 2.x | ✅ Stabil |
| **Build Tool** | Vite | **8.4.0** | ✅ Stabil |
| **Bundler** | Rolldown | 1.1.x (via Vite 8) | ✅ Stabil |
| **Framework** | React | 19.x | ✅ Stabil |
| **Language** | TypeScript | 5.x | ✅ Stabil |
| **Linter/Formatter** | Biome | 2.x | ✅ Stabil |
| **State (server)** | TanStack Query | 5.x | ✅ Stabil |
| **State (client)** | Zustand | 5.x | ✅ Stabil |
| **Form** | React Hook Form | 7.x | ✅ Stabil |
| **Validation** | Zod | 4.1.8 | ✅ Stabil |
| **API Contracts** | openapi-typescript + @hey-api/openapi-ts | 7.x + latest | ✅ / ⚠️ Verifikasi |
| **Offline DB** | Dexie | 4.x | ✅ Stabil |
| **Storage (video)** | OPFS (native Web API) | - | ✅ Stabil |
| **PWA** | vite-plugin-pwa | 0.21+ (kompatibel Vite 8) | ⚠️ Verifikasi kompatibilitas Vite 8 |
| **i18n** | Paraglide JS | latest | ✅ Stabil |
| **Auth** | Keycloak | 26.x | ✅ Stabil |
| **Realtime** | SSE (native) + Centrifugo (Fase 2) | - / 5.x | ✅ / ⚠️ |
| **CCTV Server** | MediaMTX | latest | ✅ Stabil |
| **HLS Player** | hls.js | 1.5.x | ✅ Stabil |
| **Testing Unit** | Vitest | **5.1** | ✅ Stabil |
| **Testing E2E** | Playwright | 1.49+ | ⚠️ Verifikasi |
| **API Mock** | MSW | 2.x | ✅ Stabil |
| **Accessibility** | axe-core | 4.x | ✅ Stabil |
| **Design Tokens** | Style Dictionary | 4.x | ✅ Stabil |
| **Icons** | Lucide React | latest | ✅ Stabil |
| **Storybook** | Storybook | 9.x | ✅ Stabil |
| **Maps** | MapLibre GL JS | 5.x | ✅ Stabil |
| **Tiles** | PMTiles | v3 | ✅ Stabil |
| **Charts** | ECharts + uPlot | 6.x + 1.6.x | ✅ / ⚠️ Verifikasi |
| **Observability** | OpenTelemetry Web + Grafana Faro | latest | ⚠️ Verifikasi |
| **Container (runtime)** | nginx/nginx-unprivileged | 1.31-alpine3.24 | ✅ Stabil |
| **Container (build)** | node | 24-alpine | ✅ Stabil |
| **Scanner** | Trivy + Grype | latest | ✅ Stabil |
| **SBOM** | Syft | latest | ✅ Stabil |
| **Signing** | Cosign | latest | ✅ Stabil |
| **Secrets** | sops + Vault | latest | ✅ Stabil |
| **CI/CD** | GitHub Actions | - | ✅ Stabil |
| **Dependency Update** | Renovate | latest | ✅ Stabil |

---

## D. MATRIKS KOMPATIBILITAS

```
┌─────────────────────────────────────────────────────────────────────┐
│                    MATRIKS KOMPATIBILITAS 2026                      │
├──────────────────┬──────────────────────────────────────────────────┤
│  Node.js         │  24.x ✅   22.x ✅   20.x ❌ EOL                │
│  Vite            │  8.4.0 ✅  7.x ✅   6.x ⚠️ (pertimbangkan)     │
│  @vitejs/plugin- │                                                  │
│    react         │  v6.x ⚠️ verifikasi (Vite 8 mungkin butuh v6)   │
│  React           │  19.x ✅                                         │
│  vite-plugin-pwa │  0.21+ ⚠️ cek kompatibilitas Vite 8             │
│  Workbox         │  7.x (via vite-plugin-pwa)                       │
│  Vitest          │  5.1 ✅   (butuh Vite >=6, Node >=20)           │
│  Docker Build    │  node:24-alpine ✅                               │
│  Docker Runtime  │  nginx/nginx-unprivileged:1.31-alpine3.24 ✅    │
│  nginx           │  1.31.x ✅  1.27.x ⚠️ tidak di-maintain aktif  │
└──────────────────┴──────────────────────────────────────────────────┘

CATATAN KRITIS:
- Vite 8 mengubah @vitejs/plugin-react: Oxc menggantikan Babel
  → React Compiler kini terintegrasi via Oxc plugin, bukan Babel plugin
- vite-plugin-pwa: WAJIB cek issue tracker untuk Vite 8 compatibility
  sebelum upgrade (kemungkinan butuh versi pre-release atau patch)
- Zod 4 + TanStack Query 5 + React Hook Form 7: sudah kompatibel ✅
```

---

## E. DIAGRAM ARSITEKTUR

Ganti ASCII art dengan mermaid (dirender ke SVG via `render-diagrams.sh`):

```mermaid
flowchart TD
    subgraph MONO["MONOREPO — pnpm + Turborepo 2"]
        A1["apps/admin"]:::app
        A2["apps/dapur"]:::app
        A3["apps/medis"]:::app
        A4["apps/owner"]:::app
        A5["apps/public"]:::app
        A6["apps/sekolah"]:::app
        A7["apps/sopir"]:::app
        SH["packages/mealqc-shared<br/>Zod · hooks · tokens · i18n"]:::pkg
        A1 & A2 & A3 & A4 & A5 & A6 & A7 --> SH
    end
    subgraph PWA["PWA LAYER"]
        SW["Service Worker — Workbox via vite-plugin-pwa<br/>/v1/api/* NetworkOnly · /static/* CacheFirst · /tiles/* CacheFirst"]:::pwa
        IDB[("IndexedDB — Dexie 4<br/>outbox foto · DLQ")]:::pwa
        OPFS[("OPFS — video buffer")]:::pwa
        SW --> IDB
        IDB -->|flush: online / visibilitychange / focus / interval 30s| SW
        OPFS -->|upload saat online| SW
    end
    subgraph BROWSER["BROWSER CLIENT"]
        AUTH["OIDC PKCE → BFF → httpOnly cookie<br/>access token HANYA di memori"]
        SSE["SSE /v1/stream → TanStack Query"]
        WHEP["WHEP → native video · live CCTV &lt;1s"]
        HLS["hls.js 1.5 → VOD rekaman"]
        MAP["MapLibre GL 5 + PMTiles self-host"]
        CHART["ECharts 6 + uPlot time-series"]
    end
    subgraph DOCKER["DOCKER MULTI-STAGE"]
        B1["Stage 1: node:24-alpine — build Vite 8"]
        B2["Stage 2: nginx-unprivileged 1.31-alpine3.24<br/>atau chainguard/nginx (zero-CVE)"]
        B1 --> B2
    end
    subgraph INFRA["INFRA SELF-HOSTED"]
        KC["Keycloak 26 — OIDC · RBAC 7 peran"]:::infra
        BE["FastAPI → PostgreSQL"]:::infra
        CF["Centrifugo — Fase 2, bila SSE tidak cukup"]:::infra
        MM["MediaMTX — WHEP + HLS"]:::infra
        TILE["PMTiles Server"]:::infra
        OBS["OTel → Alloy → Tempo / Loki / Prometheus"]:::infra
    end
    MONO --> PWA --> BROWSER
    BROWSER -->|/v1/*| DOCKER
    DOCKER --> INFRA
    classDef app fill:#dcfce7,stroke:#16a34a,color:#111
    classDef pkg fill:#fef9c3,stroke:#ca8a04,color:#111
    classDef pwa fill:#dbeafe,stroke:#2563eb,color:#111
    classDef infra fill:#fee2e2,stroke:#dc2626,color:#111
```

---

## F. RENCANA MIGRASI BERTAHAP

### Fase 0 — Fondasi Keamanan (Sprint 1-2, Risiko: 🟢 Rendah)
> *Tidak ada perubahan fungsional, hanya upgrade versi dan hardening*

| Task | Detail | Risiko |
|---|---|---|
| **Node.js 20 → 24** | Update Dockerfile `node:24-alpine`, update CI matrix | 🟢 Rendah |
| **nginx 1.27 → 1.31** | Ganti image ke `nginx/nginx-unprivileged:1.31-alpine3.24` | 🟢 Rendah |
| **Vitest 3 → 5** | Breaking changes ada tapi ada codemod otomatis | 🟡 Sedang |
| **navigator.storage.persist()** | Tambahkan pada app launch semua 7 app | 🟢 Rendah |
| **CSP + Trusted Types** | Tambahkan header di nginx config | 🟡 Sedang (testing) |
| **Trivy + Grype scan** | Integrasikan ke GitHub Actions | 🟢 Rendah |
| **Cosign image signing** | Setup SLSA provenance L2 | 🟢 Rendah |
| **BFF pattern audit** | Verifikasi token tidak ada di localStorage | 🟡 Sedang |

---

### Fase 1 — Build Toolchain (Sprint 3-4, Risiko: 🟡 Sedang)
> *Upgrade Vite 6 → 8, paling berdampak ke developer experience*

| Task | Detail | Risiko |
|---|---|---|
| **Vite 8 upgrade** | Jalankan codemod, uji kompatibilitas plugin | 🟡 Sedang |
| **@vitejs/plugin-react → v6** | Pastikan versi kompatibel Vite 8 + Oxc | 🟡 Sedang |
| **vite-plugin-pwa** | Cek kompatibilitas Vite 8, mungkin butuh pre-release | 🟠 Tinggi |
| **Alias @shared** | Vite 8 punya native `tsconfigPaths` — migrasi alias | 🟢 Rendah |
| **React Compiler** | Aktifkan per-komponen, mulai dari komponen list berat | 🟢 Rendah |
| **Rolldown bundle analysis** | Verifikasi ukuran bundle tidak regresi | 🟢 Rendah |
| **Paraglide JS** | Migrasi custom i18n → Paraglide, mulai dari 1 app | 🟡 Sedang |

---

### Fase 2 — Arsitektur Data & API (Sprint 5-7, Risiko: 🟡 Sedang)
> *Perbaikan offline sync, API contracts, dan realtime*

| Task | Detail | Risiko |
|---|---|---|
| **openapi-typescript + @hey-api/openapi-ts** | Tambahkan code generation dari FastAPI `/openapi.json` | 🟢 Rendah |
| **iOS Outbox flush hardening** | Implementasi multi-event flush: `online` + `visibilitychange` + `focus` | 🟡 Sedang |
| **OPFS untuk video** | Pindahkan buffer MediaRecorder dari IndexedDB ke OPFS | 🟡 Sedang |
| **Web Crypto enkripsi lokal** | Enkripsi data siswa di IndexedDB dengan AES-GCM | 🟠 Tinggi (key management) |
| **SSE hardening** | Reconnect logic, timeout, exponential backoff | 🟢 Rendah |
| **WHEP player** | Ganti hls.js untuk live feed dengan native WHEP | 🟢 Rendah |
| **Storybook 9** | Setup untuk design system documentation | 🟢 Rendah |

---

### Fase 3 — Observability & Compliance (Sprint 8-10, Risiko: 🟢 Rendah)
> *Hardening operasional dan kepatuhan UU PDP*

| Task | Detail | Risiko |
|---|---|---|
| **OpenTelemetry Web SDK** | Instrument semua 7 app | 🟢 Rendah |
| **Grafana Faro** | Session monitoring dengan PII masking | 🟡 Sedang (konfigurasi masking) |
| **Tempo + Loki + Prometheus** | Setup stack observability self-host | 🟡 Sedang (infra) |
| **Audit log** | Pastikan setiap aksi sensitif tercatat via OpenTelemetry | 🟢 Rendah |
| **Lighthouse CI** | Performance budget enforcement di CI | 🟢 Rendah |
| **Renovate** | Setup auto dependency update dengan approval gate | 🟢 Rendah |
| **Centrifugo** | Evaluasi dan migrasi dari SSE jika diperlukan | 🟡 Sedang |
| **PowerSync/ElectricSQL PoC** | Hanya jika conflict resolution menjadi bottleneck | 🟠 Tinggi |

---

## G. KEPUTUSAN YANG MASIH PERLU PERSETUJUAN TIM

| # | Keputusan | Opsi | Trade-off |
|---|---|---|---|
| **G1** | Kapan upgrade Vite 6 → 8? | Langsung vs bertahap via v7 | Vite 7 → 8 lebih aman; langsung ke 8 lebih efisien |
| **G2** | Chainguard nginx vs nginx-unprivileged? | Chainguard (zero CVE, berlangganan) vs nginx-unprivileged (gratis, CVE minimal) | Chainguard lebih aman tapi ada biaya lisensi untuk fitur enterprise |
| **G3** | Kapasitas pemrosesan video Capacitor? | Native wrapper (Capacitor) untuk rekaman CCTV berkualitas tinggi vs tetap PWA | Capacitor = native codec akses (H.264 hw-encode), tapi butuh App Store; hanya jika WebCodecs tidak cukup |
| **G4** | Centrifugo sekarang atau nanti? | SSE cukup untuk 100 dapur vs Centrifugo dari awal | SSE lebih sederhana; Centrifugo jika ada kebutuhan bi-directional atau >500 koneksi |
| **G5** | Key management untuk Web Crypto? | Key per-device (di IndexedDB terenkripsi) vs Key dari server (KMS) | Per-device = offline works, tapi jika device hilang data hilang; server KMS = online dependency |
| **G6** | Zitadel vs Keycloak? | Keycloak mature tapi berat; Zitadel lebih modern dan ringan | Hanya pertimbangkan Zitadel jika tim kesulitan maintain Keycloak instance |
| **G7** | Lisensi Storybook 9 | MIT ✅ | Tidak ada trade-off, lanjutkan |
| **G8** | PowerSync self-host feasibility | PowerSync membutuhkan infra tambahan; apakah ada budget? | Jika tidak, pertahankan Dexie custom outbox |

---

## H. DAFTAR HAL YANG TIDAK BISA DIVERIFIKASI — PERLU CEK MANUAL

| # | Item | Cara Verifikasi |
|---|---|---|
| **H1** | `vite-plugin-pwa` kompatibilitas Vite 8 | Cek issue GitHub `vite-pwa/vite-plugin-pwa` untuk label "vite 8" |
| **H2** | `@vitejs/plugin-react` versi yang kompatibel Vite 8 (apakah v6?) | Cek `npm info @vitejs/plugin-react` dan changelog |
| **H3** | Serwist versi terbaru dan status produksi | Cek `serwist.dev` dan npm |
| **H4** | `@hey-api/openapi-ts` versi stabil dan kompatibilitas Zod 4 | Cek npm dan docs resmi |
| **H5** | uPlot versi terbaru | `npm info uplot version` |
| **H6** | Observable Plot versi dan bundle size | Cek `observablehq.com/plot` |
| **H7** | Orval versi terbaru dan kompatibilitas Zod 4 | `npm info orval version` |
| **H8** | Paraglide JS (inlang) kompatibilitas React 19 + Vite 8 | Cek `inlang.com/m/gerre34r` |
| **H9** | Terrazzo versi dan fitur vs Style Dictionary 4 | Cek `terrazzo.run` |
| **H10** | Vitest 5.x requirement Vite version | `vitest.dev/blog` — pastikan butuh Vite 7 atau 8 |
| **H11** | PowerSync lisensi untuk penggunaan pemerintah Indonesia | Cek `powerync.com/pricing` dan ToS |
| **H12** | Chainguard nginx pricing untuk government tier | Kontak `chainguard.dev` langsung |
| **H13** | nginx 1.27 masih dalam stable branch aktif atau sudah end-of-maintenance | Cek `nginx.org/en/download.html` |
| **H14** | Capacitor iOS App Store policy untuk government app Indonesia | Cek Apple Developer Enterprise Program |
| **H15** | Keycloak 26 kepatuhan UU PDP No. 27/2022 | Konsultasi dengan tim hukum/BSSN |

---

## KHUSUS: STRATEGI PWA LAPANGAN — iOS Safari

### Problem → Solusi Konkret

**1. Tidak ada Background Sync di iOS:**
```javascript
// outbox-manager.ts — Multi-event flush strategy
class OutboxManager {
  constructor(private db: Dexie) {
    // Event 1: Kembali online
    window.addEventListener('online', () => this.flush());
    
    // Event 2: Tab/app kembali visible
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.flush();
    });
    
    // Event 3: App focus (tambahan untuk iOS)
    window.addEventListener('focus', () => this.flush());
    
    // Event 4: Periodic check saat online (fallback)
    setInterval(() => {
      if (navigator.onLine) this.flush();
    }, 30_000); // 30 detik
  }
  
  async flush() {
    if (!navigator.onLine) return;
    const pending = await this.db.outbox.toArray();
    // ... proses antrian dengan retry + exponential backoff
  }
}
```
Tidak ada library tunggal yang mengelola ini secara andal untuk iOS. Solusi di atas adalah pendekatan terbaik yang tersedia saat ini.

**2. Web Push iOS — hanya setelah PWA di-install:**
```javascript
// Tampilkan prompt install SEBELUM minta izin push
// Tidak ada cara memaksa; harus edukasi pengguna
if (!window.matchMedia('(display-mode: standalone)').matches) {
  showInstallBanner(); // "Install app untuk notifikasi"
}
```

**3. Kuota storage dan persist():**
```javascript
// Minta persist() pada app launch, WAJIB untuk data siswa
async function requestPersistentStorage() {
  if (navigator.storage?.persist) {
    const granted = await navigator.storage.persist();
    if (!granted) {
      // Tampilkan warning: "Data mungkin terhapus otomatis oleh browser"
      showStorageWarning();
    }
  }
}
```

**4. Kompres foto di browser — Rekomendasi:**
```
Opsi A: Canvas API → toBlob('image/webp', 0.8)
  Cocok: Semua browser termasuk iOS Safari 14+
  Trade-off: Single-threaded, blokir UI saat memproses

Opsi B: WebCodecs API (iOS 17+)
  Cocok: Android Chrome 94+, iOS Safari 17+, bukan iOS <17
  Trade-off: Paling cepat, tapi belum universal

Opsi C: WASM (jSquash / Squoosh)
  Cocok: Semua browser modern
  Trade-off: Bundle size tambahan ~100-200KB, tapi hasil terbaik
```
**Rekomendasi:** Canvas API sebagai default (99% coverage), WebCodecs sebagai progressive enhancement jika tersedia:
```javascript
const canUseWebCodecs = 'VideoEncoder' in window;
const compressor = canUseWebCodecs ? webCodecsCompress : canvasCompress;
```

**5. MediaRecorder codec cross-browser:**
```javascript
// Negotiasi codec yang didukung
const preferredCodecs = [
  'video/webm;codecs=vp9,opus',  // Chrome/Firefox
  'video/webm;codecs=vp8,opus',  // Chrome/Firefox fallback
  'video/mp4;codecs=avc1,mp4a',  // Safari iOS
  'video/mp4',                    // Safari fallback
];
const mimeType = preferredCodecs.find(MediaRecorder.isTypeSupported) ?? '';
const recorder = new MediaRecorder(stream, { mimeType });
```

**6. Kapan Capacitor dipertimbangkan:**
Gunakan Capacitor **hanya jika** minimal 2 kondisi berikut terpenuhi:
- WebCodecs tidak cukup untuk kompresi video di device Android kelas menengah
- Butuh akses kamera dengan kontrol hardware encoder (H.264/HEVC)
- Push notification di iOS menjadi blocker operasional (bukan hanya nice-to-have)
- Perlu background processing sejati (bukan hanya flush outbox)

Trade-off Capacitor: Butuh App Store submission, review Apple/Google, versioning terpisah per platform, dan tim yang mengerti native build toolchain.

---

## KEAMANAN TOKEN — DETAIL IMPLEMENTASI

```
┌──────────────────────────────────────────────────────────────┐
│                 POLA BFF UNTUK 7 APLIKASI                    │
├──────────────────────────────────────────────────────────────┤
│                                                               │
│  Browser (PWA)          BFF (FastAPI)       Keycloak 26      │
│  ─────────────          ─────────────       ────────────      │
│  1. Login redirect ──► PKCE flow ────────► Auth code         │
│  2. ◄── httpOnly cookie (refresh_token)   ◄── tokens         │
│  3. API request ──► BFF validates cookie                     │
│  4. BFF ──► exchange refresh → access_token (in memory BFF)  │
│  5. BFF ──► FastAPI dengan Bearer access_token               │
│  6. Response ──► Browser                                     │
│                                                               │
│  TIDAK BOLEH:                                                 │
│  ❌ localStorage.setItem('token', ...)                        │
│  ❌ sessionStorage.setItem('token', ...)                      │
│  ❌ Cookie tanpa httpOnly flag                                │
│                                                               │
│  WAJIB:                                                       │
│  ✅ Access token hanya di memori React (useState/Zustand)    │
│  ✅ Refresh token di httpOnly + Secure + SameSite=Strict      │
│  ✅ CSRF token untuk semua POST/PUT/DELETE via BFF            │
│  ✅ Token rotation setiap kali refresh                        │
└──────────────────────────────────────────────────────────────┘
```

---

## PERFORMANCE BUDGET — Android Kelas Menengah

| Metrik | Target | Alat Ukur |
|---|---|---|
| **LCP** | < 2.5s (online), < 1.5s (cached) | Lighthouse CI |
| **INP** | < 200ms | web-vitals library |
| **CLS** | < 0.1 | Lighthouse CI |
| **Bundle awal per app** | < 150KB gzipped (JS), < 30KB CSS | Vite bundle analyzer |
| **Service Worker install** | < 2s | Workbox timing |
| **Foto compress** | < 500ms untuk 8MP | Performance.now() |
| **IndexedDB flush** | < 3s untuk 10 item outbox | Custom metric |

**Device target untuk testing:** Redmi Note 12 (Snapdragon 685) atau setara — representatif Android kelas menengah Indonesia.

---

## MATRIKS PENGUJIAN PLATFORM

| Skenario | Android Chrome | iOS Safari | Mode Offline |
|---|---|---|---|
| Login → Dashboard | ✅ | ✅ | N/A (butuh auth) |
| Foto nampan + kompres | ✅ | ✅ | ✅ (tersimpan outbox) |
| Outbox flush saat online | ✅ BackgroundSync | ✅ online event | - |
| Live CCTV WHEP | ✅ | ✅ iOS 17+ | ❌ Butuh koneksi |
| HLS rekaman | ✅ | ✅ | ❌ |
| Map Bandung Barat | ✅ | ✅ | ✅ (tiles cached) |
| Dashboard SSE | ✅ | ✅ | ❌ |
| Web Push notif | ✅ | ✅ (hanya post-install) | ❌ |
| PWA install prompt | ✅ | ✅ (manual via Share) | - |
| WCAG 2.2 AA | Playwright + axe-core | WebKit | - |
