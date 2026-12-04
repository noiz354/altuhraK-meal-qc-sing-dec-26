# Evaluasi Frontend Library — Klaim Terbaik & Mempermudah Development

Status: **Riset (belum diimplementasi)** · Tanggal: 2026-12-03
Terkait: `frontend/README.md`, `frontend/design-tokens.css`, `frontend/Dockerfile.frontend`,
`frontend/owner/package.json`, `frontend/shared/package.json`, `docs/design-system/00-MASTER.md`

> Dependensi yang SUDAH ada (jangan diusulkan ulang kecuali upgrade): `tailwindcss@4.3.5`,
> `lucide-react@1.85`, `zod@4.x`, `dexie@4`, `hls.js@1.5`, `vite-plugin-pwa@0.21`,
> `class-variance-authority`, `clsx`, `tailwind-merge`.
> Token: `frontend/design-tokens.css` (OKLCH dark-teal, Tailwind v4 `@theme inline`).

## Tabel perbandingan

| Library | Klaim + Bukti | Kompatibilitas | Kustomisasi Token | A11y | Bundle | Maintenance | Kekurangan | Cocok untuk peran apa? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **1. shadcn/ui + Radix UI Primitives** (`@radix-ui/react-*`) | Komponen *copy-paste* ke `shared/packages/ui` tanpa runtime CSS baru; langsung memakai `tailwindcss@4`, `cva`, `clsx`, `tailwind-merge`, `lucide-react` yang sudah terpasang. Bukti: [Docs Tailwind v4](https://ui.shadcn.com/docs/tailwind-v4), [Docs React 19](https://ui.shadcn.com/docs/react-19). | React 19, Vite 6, TS strict, ESM murni, *tree-shaking* per file komponen. Aman berdampingan dengan `dexie@4`, `hls.js@1.5`, dan `vite-plugin-pwa@0.21`. | Langsung memakai utilitas `@theme inline` (`bg-surface`, `text-status-ok`) dan variabel OKLCH dari `design-tokens.css` tanpa fork. | WAI-ARIA lengkap (focus trap, Escape/Arrow key, `aria-invalid`). Mendukung `motion-reduce:transition-none` & `min-h-12` (48px). | Modular per primitif Radix yang diimpor; angka min+gzip eksak: `UNKNOWN` ([Bundlephobia](https://bundlephobia.com)). | Lisensi MIT. Rilis 6 bln terakhir & open issue kritis: `UNKNOWN` ([GitHub Releases](https://github.com/shadcn-ui/ui/releases)). | Bukan paket npm tunggal; butuh disiplin sinkronisasi `shared/packages/ui` via `scripts/sync_pwa_shared.py`. | Semua 7 peran (`owner`, `dapur`, `sekolah`, `public`, `sopir`, `admin`, `medis`). |
| **2. React Hook Form + Resolvers** (`react-hook-form` + `@hookform/resolvers`) | Manajemen form *uncontrolled* berbasis ref sehingga input panjang tidak memicu re-render satu halaman di Android kelas menengah. Bukti: [Docs RHF](https://react-hook-form.com/), [Resolvers Repo](https://github.com/react-hook-form/resolvers). | React 19, Vite 6, TS strict, ESM. **Wajib** `@hookform/resolvers` v5+ (Standard Schema) agar kompatibel dengan `zod@4.x` yang sudah terpasang. | 100% headless; state `errors` dan `dirtyFields` dipetakan langsung ke kelas token `design-tokens.css`. | Auto-focus ke field error pertama (`shouldFocusError`), mengikat `aria-invalid` & `aria-describedby` tanpa animasi bawaan. | Zero UI dependencies, hanya masuk ke chunk rute form; angka min+gzip eksak: `UNKNOWN` ([Bundlephobia RHF](https://bundlephobia.com/package/react-hook-form)). | Lisensi MIT. Rilis 6 bln terakhir & open issue kritis: `UNKNOWN` ([RHF Releases](https://github.com/react-hook-form/react-hook-form/releases)). | Resolvers v3/v4 gagal pada tipe internal `zod@4.x` saat `tsc --noEmit`; wajib mengunci versi v5+. | `public` (aduan), `sekolah` (pantangan), `admin` (inspeksi), `medis` (eskalasi), `dapur` (input QC). |
| **3. TanStack Table** (`@tanstack/react-table`) | Engine tabel 100% headless untuk sorting, multi-filter, pagination, dan *row selection* (bulk action) tanpa mengunci markup HTML. Bukti: [TanStack Table Docs](https://tanstack.com/table/latest). | React 19, Vite 6, TS strict (`ColumnDef<TData, TValue>`), ESM murni, *tree-shaking* per *row model*. Menerima data langsung dari `dexie@4` (`useLiveQuery`). | 100% headless; markup `<table>` desktop maupun *stacked card* mobile memakai token OKLCH & kelas `.tnum` (`JetBrains Mono`). | Mendukung `aria-sort`, checkbox seleksi massal berlabel ARIA, serta kontrol paginasi `min-h-12` (48px). | Modular per *row model* (`getSortedRowModel`, dll.); angka min+gzip eksak: `UNKNOWN` ([Bundlephobia TanStack Table](https://bundlephobia.com/package/@tanstack/react-table)). | Lisensi MIT. Rilis 6 bln terakhir & open issue kritis: `UNKNOWN` ([TanStack Releases](https://github.com/TanStack/table/releases)). | Tidak menyediakan UI atau layout responsif bawaan; butuh komponen pembungkus desktop `<table>` + mobile card. | `owner` (tabel sisa ompreng Q1–Q4 + bulk action) dan `admin` (audit). |
| **4. uPlot** (`uplot`) | Grafik Canvas 2D *time-series* berkinerja tinggi dengan zero dependencies untuk tren historis + garis prediksi putus-putus, jauh lebih ringan dari SVG chart di Android. Bukti: [uPlot Repo & Benchmarks](https://github.com/leeoniya/uPlot). | Framework-agnostic (aman di React 19 tanpa isu peer-dep `react-is`), Vite 6, TS strict (bawaan `uPlot.d.ts`), ESM. | Membaca variabel OKLCH dari `design-tokens.css` via `getComputedStyle(document.documentElement)` pada opsi `stroke` / `fill`. | Canvas tidak mengekspos node DOM per titik secara default; perlu tabel ringkasan/ARIA live region pendamping + mematikan transisi untuk `prefers-reduced-motion`. | Zero dependencies, wajib dimuat via dynamic `import('uplot')`; angka min+gzip eksak: `UNKNOWN` ([Bundlephobia uPlot](https://bundlephobia.com/package/uplot)). | Lisensi MIT. Rilis 6 bln terakhir & open issue kritis: `UNKNOWN` ([uPlot Releases](https://github.com/leeoniya/uPlot/releases)). | Butuh ~35 baris wrapper `useEffect` + `ResizeObserver` di React dan konversi warna OKLCH ke format Canvas jika browser lama tidak mendukung `oklch()` di Canvas 2D. | `owner` (tren sisa ompreng & prediksi) dan `admin` (tren audit). |
| **5. Mozilla PDF.js** (`pdfjs-dist`) | Renderer & ekstraktor teks PDF standar industri berbasis HTML5 `<canvas>` + Web Worker lokal tanpa server eksternal maupun `<script>` CDN. Bukti: [Mozilla PDF.js Repo](https://github.com/mozilla/pdf.js). | Framework-agnostic (aman di React 19), Vite 6 (bundling worker lokal via `import.meta.url`), TS strict, ESM. Membaca `Blob` offline langsung dari `dexie@4`. | Core engine headless; toolbar halaman/zoom dan status verifikasi nota D04 memakai utilitas `design-tokens.css`. | Menyediakan `TextLayer` di atas canvas agar teks PDF bisa diseleksi dan dibaca screen reader; tombol navigasi dibuat `min-h-12` (48px). | Engine + worker besar, **wajib** dynamic `import('pdfjs-dist')` + `React.lazy`; angka min+gzip eksak: `UNKNOWN` ([Bundlephobia pdfjs-dist](https://bundlephobia.com/package/pdfjs-dist)). | Lisensi Apache-2.0. Rilis 6 bln terakhir & open issue kritis: `UNKNOWN` ([PDF.js Releases](https://github.com/mozilla/pdf.js/releases)). | Konfigurasi `GlobalWorkerOptions.workerSrc` di Vite 6 dan aturan precache Workbox (`vite-plugin-pwa`) harus eksplisit agar bekerja offline. | `dapur` (verifikasi nota OCR D04) dan `owner` (pratinjau laporan). |

## Ringkasan Evaluasi Kriteria (1–9)

### 1. shadcn/ui + Radix UI Primitives (`shared/packages/ui`)

1. *Klaim & Bukti:* Komponen UI teraksesibilitas tinggi tanpa lock-in dependensi monolitik, selaras dengan arsitektur Tailwind v4 CSS variables (`https://ui.shadcn.com/docs/tailwind-v4`).
2. *Kompatibilitas:* React 19, Vite 6, `tsc --noEmit`, ESM, tree-shaking per primitif `@radix-ui/*`; aman dengan `dexie@4`, `hls.js@1.5`, `vite-plugin-pwa@0.21`.
3. *Kustomisasi:* Langsung memakai `@theme inline` di `design-tokens.css` (`--status-ok` → `border-status-ok/35 bg-status-ok/15 text-status-ok`).
4. *A11y:* WAI-ARIA penuh (Dialog, Sheet, Select, Checkbox), navigasi keyboard, `motion-reduce:transition-none`, target sentuh `min-h-12` (48px).
5. *Form & Validasi:* Wrapper `<Field>`/`<Form>` mengikat `react-hook-form` + `zod@4` dengan `aria-invalid` otomatis.
6. *Data-heavy UI:* `<Sheet>` untuk detail baris di layar Android, `<Checkbox>` untuk *bulk action*, dan `<Skeleton>` yang dipetakan ke `.skeleton-bar`.
7. *Bundle:* Hanya primitif yang dipakai tiap surface (`ARG APP=...`) yang masuk bundle; min+gzip eksak `UNKNOWN`.
8. *Maintenance:* MIT; rilis 6 bln & open issue `UNKNOWN` (`https://github.com/shadcn-ui/ui/releases`).
9. *DX:* Satu bahasa komponen untuk desktop (`owner`/`admin`) dan Android lapangan (`dapur`/`sopir`/`sekolah`).

### 2. React Hook Form + `@hookform/resolvers` (`shared/packages/forms`)

1. *Klaim & Bukti:* Isolasi state berbasis DOM ref untuk mencegah re-render masif saat mengetik di perangkat mobile (`https://react-hook-form.com/`).
2. *Kompatibilitas:* React 19, Vite 6, TS strict, ESM; wajib `@hookform/resolvers` v5+ untuk antarmuka Standard Schema `zod@4.x`. Terhubung mulus ke `dexie@4` untuk auto-save draft offline.
3. *Kustomisasi:* Headless; kelas validasi dipetakan ke `design-tokens.css` (`--status-ok` → `border-status-ok text-status-ok`).
4. *A11y:* Auto-focus pada input invalid pertama dan pengikatan `aria-describedby` tanpa animasi paksa.
5. *Form & Validasi:* Menyatukan validasi lintas surface (`public` aduan, `sekolah` pantangan, `admin` inspeksi, `medis` eskalasi) dari `shared/packages/schemas`.
6. *Data-heavy UI:* `useFieldArray` menangani form inspeksi/item >10 baris sebelum sinkronisasi ke IndexedDB.
7. *Bundle:* Zero UI dependencies, diisolasi di rute form; min+gzip eksak `UNKNOWN`.
8. *Maintenance:* MIT; rilis 6 bln & open issue `UNKNOWN` (`https://github.com/react-hook-form/react-hook-form/releases`).
9. *DX:* Tipe TS otomatis dari `z.infer<typeof Schema>`, pesan error Bahasa Indonesia terpusat.

### 3. TanStack Table (`@tanstack/react-table`)

1. *Klaim & Bukti:* Engine datagrid headless untuk state sorting, filtering, pagination, dan row selection (`https://tanstack.com/table/latest`).
2. *Kompatibilitas:* React 19, Vite 6, TS strict, ESM, tree-shakeable; sumber data langsung dari `dexie@4` atau API.
3. *Kustomisasi:* Merender elemen HTML dengan kelas `design-tokens.css` (`--status-ok` → `text-status-ok bg-status-ok/15`) dan `.tnum` pada kolom angka Q1–Q4.
4. *A11y:* `aria-sort` pada header kolom, checkbox seleksi massal aksesibel, tombol pagination `min-h-12` (48px).
5. *Form & Validasi:* Parameter filter & payload *bulk action* divalidasi dengan `zod@4`.
6. *Data-heavy UI:* Mendukung >10 hingga ribuan baris, *bulk selection*, baris loading `.skeleton-bar` (bukan spinner), serta render ganda: `<table>` untuk `owner`/`admin` desktop dan *stacked cards* untuk Android.
7. *Bundle:* Tree-shakeable per *row model*; min+gzip eksak `UNKNOWN`.
8. *Maintenance:* MIT; rilis 6 bln & open issue `UNKNOWN` (`https://github.com/TanStack/table/releases`).
9. *DX:* Type-safe penuh pada definisi kolom (`accessorKey`) saat `tsc --noEmit`.

### 4. uPlot (`uplot`)

1. *Klaim & Bukti:* Library chart Canvas 2D *time-series* zero-dependency yang dirancang untuk performa tinggi dan jejak memori rendah (`https://github.com/leeoniya/uPlot`).
2. *Kompatibilitas:* React 19 (tanpa konflik `react-is`), Vite 6, TS strict (`uPlot.d.ts`), ESM.
3. *Kustomisasi:* Warna garis seri membaca token CSS dari `design-tokens.css` (`--status-ok` untuk aktual, `--status-scanning` dengan `dash: [6, 4]` untuk prediksi).
4. *A11y:* Mendukung interaksi sentuh/keyboard scrub; animasi dinonaktifkan total saat `prefers-reduced-motion` aktif dan didampingi ringkasan teks `.tnum` bagi screen reader.
5. *Form & Validasi:* Filter rentang tanggal Q1–Q4 divalidasi dengan `zod@4`.
6. *Data-heavy UI:* Menangani ratusan titik data historis + proyeksi tanpa lag di Android, dengan `.skeleton-bar` selama chunk dimuat.
7. *Bundle:* Zero dependency, wajib diisolasi lewat dynamic `import('uplot')`; min+gzip eksak `UNKNOWN`.
8. *Maintenance:* MIT; rilis 6 bln & open issue `UNKNOWN` (`https://github.com/leeoniya/uPlot/releases`).
9. *DX:* Ringkas dibungkus dalam satu komponen `<TrendForecastChart/>` di `shared/packages/ui` untuk `owner` dan `admin`.

### 5. Mozilla PDF.js (`pdfjs-dist`)

1. *Klaim & Bukti:* Parsing dan rendering PDF client-side berbasis `<canvas>` + Web Worker tanpa layanan pihak ketiga (`https://github.com/mozilla/pdf.js`).
2. *Kompatibilitas:* React 19, Vite 6 (worker lokal `new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url)`), TS strict, ESM, dan mendukung `Blob` offline dari `dexie@4`.
3. *Kustomisasi:* Kontainer viewer dan badge status OCR memakai `design-tokens.css` (`--status-ok` → `border-status-ok text-status-ok`).
4. *A11y:* `TextLayer` menjaga teks PDF tetap dapat dibaca screen reader; tombol kontrol halaman `min-h-12` (48px).
5. *Form & Validasi:* Hasil ekstraksi teks nota D04 dipetakan ke form `react-hook-form` + `zod@4` untuk koreksi operator dapur.
6. *Data-heavy UI:* Render halaman bertahap (*on-demand per page*) agar tidak menghabiskan RAM Android, dengan `.skeleton-bar` saat merender halaman.
7. *Bundle:* Berat (core + worker), wajib via dynamic `import('pdfjs-dist')` hanya pada rute nota D04 & laporan `owner`; min+gzip eksak `UNKNOWN`.
8. *Maintenance:* Apache-2.0; rilis 6 bln & open issue `UNKNOWN` (`https://github.com/mozilla/pdf.js/releases`).
9. *DX:* Berfungsi penuh dalam mode offline PWA bila file worker didaftarkan di cache Workbox.

## Rekomendasi Top 2

1. **shadcn/ui + Radix UI Primitives (`frontend/shared/packages/ui`)**
   - Langsung memanfaatkan 5 paket yang sudah ada (`tailwindcss@4.3.5`, `lucide-react@1.85`, `class-variance-authority`, `clsx`, `tailwind-merge`) tanpa menambah runtime stylesheet baru.
   - Membaca variabel OKLCH dan utilitas `@theme inline` dari `frontend/design-tokens.css` secara native, lalu terdistribusi bersih ke ke-7 aplikasi melalui `scripts/sync_pwa_shared.py`.
   - Menutup kebutuhan primitif aksesibel WAI-ARIA (Dialog, bottom Sheet Android, Select, Checkbox bulk-action) dengan target sentuh 48px dan kepatuhan `prefers-reduced-motion`.

2. **TanStack Table (`@tanstack/react-table` di `frontend/shared/packages/ui`)**
   - Menjawab kebutuhan operasional terberat pada role `owner` (tabel sisa ompreng Q1–Q4 + bulk action) dan `admin` (log audit) dengan satu engine logika yang bisa dirender sebagai `<table>` desktop maupun kartu mobile Android.
   - Terintegrasi mulus dengan `dexie@4` untuk data offline-first dan kelas `.tnum` (`JetBrains Mono`) tanpa mengorbankan performa render.
   - 100% headless dan *tree-shakeable* sehingga tidak membawa CSS pihak ketiga yang menabrak `design-tokens.css`.

> Catatan: Untuk kebutuhan QR presensi/paket & Web Push offline, gunakan `qr-scanner` via dynamic `import()` karena memanfaatkan `BarcodeDetector` native Android + worker fallback, serta `workbox-window` yang sudah dibundel bersama `vite-plugin-pwa@0.21` dipadukan dengan `PushManager` API standar browser agar tidak menambah dependensi push pihak ketiga.

## Yang TIDAK Direkomendasikan + Alasannya

- **Material UI (MUI) / Ant Design / Mantine:** Menyuntikkan runtime styling / stylesheet global besar yang bertabrakan dengan Tailwind v4 `@theme inline` di `design-tokens.css`, memaksa *override* warna OKLCH berlapis, dan membengkakkan *initial bundle* PWA di perangkat Android lapangan.
- **Recharts v2:** Memiliki friksi *peer dependency* `react-is` pada React 19 serta merender banyak node DOM SVG yang lebih berat dibanding Canvas (`uPlot`) saat dipakai di ponsel Android kelas menengah.
- **AG Grid Enterprise / MUI DataGrid Pro:** Fitur *bulk action* / grouping lanjutan terkunci di balik lisensi komersial berbayar dan membawa sistem theming sendiri yang sulit diselaraskan dengan token OKLCH dark-teal.
- **Formik:** Pembaruan ekosistem jauh melambat, memiliki gesekan tipe pada React 19 + TS strict, dan memicu re-render seluruh form pada setiap ketikan (*controlled state*).

## Langkah Instalasi Minimal untuk Pemenang #1 (`shadcn/ui` + Radix Primitives di `shared/packages/ui`)

### 1. Perintah `npm`

Karena `tailwindcss@4.3.5`, `lucide-react@1.85`, `class-variance-authority`, `clsx`, dan `tailwind-merge` sudah ada, cukup pasang primitif Radix yang dibutuhkan komponen dasar di `shared/packages/ui`:

```bash
npm install @radix-ui/react-slot @radix-ui/react-dialog @radix-ui/react-checkbox @radix-ui/react-select
```

### 2. Contoh Mapping Token `--status-ok` dari `design-tokens.css`

```tsx
// frontend/shared/packages/ui/src/status-badge.tsx
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./utils";

const statusBadgeVariants = cva(
  "inline-flex min-h-12 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors motion-reduce:transition-none",
  {
    variants: {
      status: {
        ok: "border-status-ok/35 bg-status-ok/15 text-status-ok",
        warn: "border-status-warn/35 bg-status-warn/15 text-status-warn",
        alert: "border-status-alert/35 bg-status-alert/15 text-status-alert",
        scanning: "border-status-scanning/35 bg-status-scanning/15 text-status-scanning",
      },
    },
    defaultVariants: {
      status: "ok",
    },
  }
);

export interface StatusBadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof statusBadgeVariants> {}

export function StatusBadge({ className, status, ...props }: StatusBadgeProps) {
  return (
    <span
      className={cn(statusBadgeVariants({ status }), className)}
      style={
        status === "ok"
          ? { boxShadow: "0 0 12px color-mix(in oklch, var(--status-ok) 25%, transparent)" }
          : undefined
      }
      {...props}
    />
  );
}
```

### 3. Contoh Dynamic `import()` untuk Modul Berat (isolasi dari *initial bundle* + fallback `.skeleton-bar`)

```tsx
// frontend/shared/packages/ui/src/lazy-heavy-module.tsx
import { lazy, Suspense } from "react";

// Modul berat (contoh: viewer PDF nota D04 / chart uPlot / live-monitor HLS / dapur 3D)
// Tidak pernah diimpor di top-level agar initial bundle PWA tetap kecil
const HeavyPdfViewer = lazy(async () => {
  const [{ getDocument, GlobalWorkerOptions }, workerUrlMod] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  GlobalWorkerOptions.workerSrc = workerUrlMod.default;
  const viewerMod = await import("./pdf-canvas-renderer");
  return { default: viewerMod.createPdfRenderer(getDocument) };
});

export function LazyNotaPdf({ blob }: { blob: Blob }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-3 rounded-lg bg-surface p-4" aria-busy="true" aria-label="Memuat dokumen PDF">
          <div className="skeleton-bar h-6 w-1/3" />
          <div className="skeleton-bar h-64 w-full" />
        </div>
      }
    >
      <HeavyPdfViewer blob={blob} />
    </Suspense>
  );
}
```

## Open Question / Risiko yang Belum Terverifikasi

1. **Resolusi `node_modules` setelah penyalinan oleh `scripts/sync_pwa_shared.py`:** Saat komponen dari `frontend/shared/packages/ui` disalin ke masing-masing folder dari 7 aplikasi (`ARG APP=...`), pastikan seluruh sub-app me-resolve `@radix-ui/*` dan `react` ke satu `node_modules` root yang sama (tidak ada `node_modules` ganda per sub-app) untuk mencegah error *duplicate React context* saat runtime.
2. **Dukungan `oklch()` pada Canvas 2D di WebView Android lama (`uPlot`):** Tidak semua versi Chromium/WebView Android lawas mem-parsing string `oklch(...)` secara langsung pada `CanvasRenderingContext2D.strokeStyle`. Jika `uPlot` dipakai, baca `getComputedStyle(document.documentElement).getPropertyValue('--status-ok')` lalu konversi ke `rgb(...)` (melalui elemen probe DOM sementara) bila browser tidak mendukung `CSS.supports('color', 'oklch(0.7 0.15 160)')`.
3. **Batas ukuran precache Workbox (`vite-plugin-pwa@0.21`) untuk `pdf.worker.min.mjs`:** Worker `pdfjs-dist` berukuran relatif besar sehingga berpotensi melewati batas default `maximumFileSizeToCacheInBytes` Workbox; perlu penyesuaian konfigurasi `workbox` di `vite.config.ts` agar verifikasi nota D04 tetap jalan saat dapur offline total.
4. **Ketersediaan `BarcodeDetector` pada PWA Android lapangan:** Untuk pemindaian QR (`sopir` / `sekolah` / `dapur`), perilaku API `BarcodeDetector` bawaan Chrome Android bervariasi antar OEM; jika menggunakan `qr-scanner`, pastikan file worker WASM-nya ikut di-*precache* oleh `vite-plugin-pwa` agar pemindaian QR tetap berfungsi tanpa koneksi internet.
