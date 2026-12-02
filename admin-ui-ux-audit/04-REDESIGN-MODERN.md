# 04 — Rombak UI/UX Modern (dikerjakan)

Worktree: `feat/admin-ui-modern` (`~/.local/share/opencode/worktree/cd6efc/admin-ui-modern`).
Cakupan: **hanya `frontend/admin/`** (+ satu baris token di `frontend/shared/packages/ui/NotificationPanel.tsx`).
Backend tidak disentuh; semua temuan backend hanya dilaporkan di `03-BUG-REPRODUKSI.md`.

## Arah desain

Keluhan utama bukan "kurang cantik" — admin ini tidak punya **informasi arsitektur**. Arah
rombak karena itu bukan ganti tema, melainkan:

1. **Navigasi persisten + URL per layar.** 12 seksi bertumpuk → 6 tujuan dengan `#/route`.
2. **Satu batch aktif global.** Menghapus instruksi "pakai batch yang dipilih di A02 di atas".
3. **Umpan balik di tempat aksi.** Satu komponen `Feedback` (`role="status"`/`role="alert"`,
   warna status, sebab + langkah berikutnya) dirender tepat di bawah tombol pemicu.
4. **Data terstruktur, bukan JSON.** Panel Q1–Q4 jadi kartu, triase jadi tag + daftar bukti,
   eval jadi KPI, router jadi tag, job jadi tabel yang bisa diklik.
5. **Empty state + konfirmasi.** Tidak ada tabel kosong tanpa penjelasan; aksi destruktif
   ("Bersihkan cache") minta konfirmasi inline.

## Struktur sesudah

```mermaid
flowchart LR
    subgraph Shell
        SB["Sidebar / bar tab mobile<br/>6 tautan + aria-current"]
        TB["Topbar<br/>judul layar + pemilih batch global"]
    end
    SB --> R["#/ringkasan<br/>KPI, kesiapan layanan, aksi cepat"]
    SB --> S["#/sidak<br/>A01 sidak + A02 rantai audit"]
    SB --> A["#/ai<br/>Q1-Q4, triase, eval, router, prediksi, korpus"]
    SB --> G["#/galeri<br/>SegmentGallery (lazy)"]
    SB --> O["#/operasional<br/>metrik, job+SSE, outbox, providers"]
    SB --> M["#/master<br/>SPPG, sekolah, koordinat"]
    R --> FB["Feedback per aksi<br/>role=status / role=alert"]
    S --> FB
    A --> FB
    O --> FB
    M --> FB
    style FB fill:#12352c,stroke:#3fd99c
```

## Angka sebelum → sesudah (diukur, bukan diklaim)

| Metrik | Sebelum | Sesudah | Cara ukur |
|---|---|---|---|
| Tinggi halaman desktop 1440×900 | **4.768 px (5,9 layar)** | **900 px (1,0 layar)** | `document.documentElement.scrollHeight / innerHeight` |
| Tinggi halaman mobile 412×915 | **4.620 px (4,9 layar)** | **1.583 px (1,73 layar)** | idem, `emulate 412x915x2,mobile,touch` |
| Elemen navigasi | **0** | **1 `nav` + 6 tautan** | `querySelectorAll('nav,[role=navigation]')` |
| Input tanpa label terasosiasi | **23 dari 27** (mobile) | **0** dari 5 (mobile, layar AI) | `input` tanpa `id` atau tanpa `label[for]` |
| Input tanpa `id`/`name` (konsol Chrome) | **24** | **0** | pesan `[issue] A form field element should have an id…` |
| Blok JSON mentah di layar | **6 fitur** | **0** (payload mentah hanya di `<details>` opsional) | regex `^\s*\{"/` pada teks leaf |
| Jarak umpan balik dari tombol | **810 px (0,9 layar)** | **0 px** (inline, `<Feedback>` di kartu yang sama) | `getBoundingClientRect` sebelum/sesudah |
| Lighthouse Accessibility | **95** | **100** | `lighthouse_audit {device:"desktop"}` |
| Audit Lighthouse gagal | 5 | 4 (semua SEO/agentic, bukan UI) | idem |
| Bundle JS utama | 383,73 kB | **373,57 kB** | `vite build` |
| Tap target < 44 px | 0 | 0 (dipertahankan) | — |
| Overflow horizontal 412 px | tidak | tidak (dipertahankan) | `scrollWidth > innerWidth` |

Bukti gambar: `bukti/01..05-*` (sebelum) vs `bukti/06..13-*` (sesudah).
Lighthouse: `bukti/lighthouse/sebelum-report.html`, `sesudah-report.html`.

## Spesifikasi visual yang dipakai

Tidak ada token baru. Semua warna dari `design-tokens.css` (OKLCH, §2) — `index.css` hanya
memberi alias nama lama (`--bg`, `--card`, `--fg`, `--on-primary`) agar komponen `@shared/ui`
dan `shadcn` tetap jalan. Yang berubah adalah **pemakaian**:

| Elemen | Aturan |
|---|---|
| Sidebar | 248 px, `--bg-surface`, `border-right: --border-subtle`; item aktif `--status-ok-bg` + `aria-current="page"` |
| Mobile ≤ 900 px | sidebar jadi bar tab horizontal (bukan grid tombol), `overflow-x: auto` |
| Topbar | `--bg-hud-overlay` + `backdrop-filter: blur(12px)` (sudah ada di token §4.2) |
| Kartu | radius 12 px, padding 14 px, `--bg-surface` |
| Status | `Tag` bracketed + dot-matrix (`.tag`, token §5.2) dengan 4 nada: ok/warn/alert/queued |
| Angka | `.kpi-num` + `.tnum` (font mono, tabular) — token §3.3 |
| Umpan balik | `.feedback.ok/.warn/.err/.busy`, border + ikon, `role` sesuai keparahan |
| Fokus | `:focus-visible` outline `--primary` 2 px |
| Gerak | `prefers-reduced-motion` dihormati (sudah ada di token §7.2) |

## Pemetaan 30 fitur → layar baru

| Layar | Fitur yang pindah ke sana |
|---|---|
| `#/ringkasan` | metrics ringkas, kesiapan layanan, aksi cepat, daftar "perlu perhatian" |
| `#/sidak` | A01 sidak (sekolah/strata/checklist/draf), A02 jejak audit |
| `#/ai` | panel O01 Q1–Q4, triase, eval F10, router NL, prediksi waste, RAG tanya, ingest korpus |
| `#/galeri` | galeri segmen VLM (tetap lazy) |
| `#/operasional` | metrik penuh, antrian job + detail + SSE, outbox, registry provider, bersihkan cache (dengan konfirmasi) |
| `#/master` | SPPG, sekolah, koordinat lokasi |

## Bug frontend yang diperbaiki (rujuk `03-BUG-REPRODUKSI.md`)

| ID | Perbaikan | Bukti |
|---|---|---|
| B01 | `kind` lokasi memakai nilai kanonik `school`/`sppg` | UI: "Daftar lokasi dimuat." + baris `SCH-C1DB6E / -6.2 / 106.8`; sebelumnya `Gagal: kind_tidak_dikenal` |
| B02 | Eval satu sumber data (`evalResult`), `evalNote` dihapus | snapshot hanya satu blok `recall@5 · MRR · faithfulness` |
| B03 | `JSON.parse` dibungkus `try/catch` + pesan | input `{bukan json` → `role="alert"`: "History harus berupa array JSON." (tidak ada lagi `Uncaught SyntaxError`) |
| B04 | Kolom "Record" → "Prev hash"; `row_hash` & `prev_hash` ditampilkan | snapshot: `PREV HASH 0000000000…`, `ROW HASH 7a54b3c63a…` |
| B05 | `Feedback` inline per aksi | jarak 810 px → 0 px; error kini `role="alert"` + warna `--status-alert` |
| B06 | "Bersihkan cache" hanya di Operasional + konfirmasi | snapshot: satu tombol + `yakin? / Ya, bersihkan / Batal` |
| B07 | `SafeHtmlRenderer` tabel kosong dihapus | header "Seq" muncul sekali |
| B08 | `api.js` & `Providers.jsx` dihapus; `api.ts` satu-satunya jalur | `rg 'api\.js' src/` → kosong; build lolos |
| B09 | Semua field memakai `<label htmlFor>` + `id` | konsol: 0 isu `id/name` |
| B12 | `--on-primary` dipakai (fallback `#041411`) | Lighthouse kontras: 0 kegagalan (sebelumnya 1,8:1) |
| B15 | Input "Video ID" di `SegmentGallery` diberi `id` + `htmlFor` | konsol `#/galeri`: 0 isu (sebelumnya `count: 1`) |

Bug baru yang ditemukan saat rombak dan ikut diperbaiki:

| ID | Bug | Bukti sebelum | Bukti sesudah |
|---|---|---|---|
| B13 | Opsi strata UI `dasar/atas` tidak cocok dengan `StrataSchema` (`rendah/tinggi`) → sidak gagal total | pilih `dasar` → `Invalid option: expected one of "rendah"\|"menengah"\|"tinggi"` | opsi dari `StrataSchema.options`; `rendah` → "Sidak tercatat dan masuk rantai audit." |
| B14 | Pilihan sekolah hanya menampilkan ID batch (`SCH-…`), bukan nama | datalist berisi ID | datalist `SD Audit UI`; pencarian server (`debounce` 300 ms) |

## Yang sengaja TIDAK dikerjakan

- **Tidak menyentuh backend.** Triase 500 (B10) dan prediksi 404 (B11) tetap ada; UI hanya
  memberi pesan yang jujur. Keduanya terverifikasi juga di DB dev (`mealqc`), bukan artefak
  DB audit.
- **Tidak menambah dependensi.** Tidak ada React Router, TanStack Query, atau library chart:
  routing hash 6 baris, state per halaman dengan `useState`. `lucide-react` sudah terpasang.
- **Tidak membuat 7 fitur GAP** (F12/F13/F15/F20/F21/F33/F34). Itu pekerjaan fitur, bukan
  rombak UI; dicatat di `02-MATRIKS-FITUR.md` §30.
- **Tidak mengubah `SegmentGallery`.** Tetap lazy-load (aturan AGENTS.md §3A).
- **Tidak menambah test otomatis baru** untuk frontend admin (repo tidak punya harness UI).
  Verifikasi dilakukan lewat Chrome DevTools MCP: `take_snapshot` + `evaluate_script` +
  `lighthouse_audit`, semuanya bisa diulang dengan perintah di `README.md`.

## Cara memverifikasi ulang

```bash
# backend terisolasi (DB khusus audit, tidak berebut dengan sesi lain)
cd kitchen-qc && ENV=LOCAL \
  DATABASE_URL=postgresql://mealqc:***@127.0.0.1:5433/mealqc_admin_audit \
  ../.venv/bin/python -m uvicorn app.api:create_app --factory --port 8011

# frontend dari worktree
cd <worktree>/frontend/admin
VITE_API_TARGET=http://127.0.0.1:8011 npx vite --port 5178 --host 127.0.0.1

# buka tiap tujuan, ukur
#   document.documentElement.scrollHeight / innerHeight
#   document.querySelectorAll('nav,[role=navigation]').length  → 1
#   input tanpa label[for]                                    → 0
```

Catatan lingkungan: DB dev `mealqc` dipakai bersama sesi lain (proses uvicorn 8017/8020 +
`scripts/seed_demo.py` pada waktu audit), sehingga data uji di sana bisa hilang di tengah
pengujian. Karena itu audit ini memakai database terpisah `mealqc_admin_audit` (skema
`pg_dump --schema-only`, tanpa data), dan seluruh angka di atas diukur di sana.
