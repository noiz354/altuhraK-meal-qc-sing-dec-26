# Audit UI/UX — Meal QC · Admin

Audit UI/UX aplikasi admin (`frontend/admin`, React 19 + Vite 6 + Tailwind v4) dengan
**Chrome DevTools MCP** (Chrome 152, `--headless=new`, remote debugging `127.0.0.1:9227`),
plus uji fungsional **satu per satu fitur** lewat backend lokal nyata (`ENV=LOCAL`,
PostgreSQL 5433, API `127.0.0.1:8010`).

Tanggal: 2026-12-02. Semua angka di dokumen ini hasil pengukuran, bukan perkiraan.

## Isi

| File | Isi |
|---|---|
| `01-AUDIT-UI-UX.md` | 16 temuan per layar, severity P0–P3, bukti (selector + angka) |
| `02-MATRIKS-FITUR.md` | 23 fitur diuji satu per satu: aksi → hasil eksak → status |
| `03-BUG-REPRODUKSI.md` | 10 bug dengan `file:line` + langkah reproduksi |
| `04-REDESIGN-MODERN.md` | IA baru + spesifikasi visual + angka sebelum/sesudah |
| `bukti/01..05-*` | Sebelum: mobile 412, desktop 1440, audit chain, error 810 px |
| `bukti/06..13-*` | Sesudah: ringkasan, sidak, AI, operasional, master, galeri, mobile |
| `bukti/lighthouse/` | `sebelum-report.html` + `sesudah-report.html` (desktop) |
| `bukti/diagrams/` | Diagram mermaid hasil render |

## Ringkasan satu paragraf

**Sebelum:** admin bukan aplikasi, melainkan konsol debug yang dibungkus kartu — 12 seksi
bertumpuk dalam **satu kolom setinggi 4.768 px (5,9 layar)** tanpa satu pun elemen navigasi,
29 tombol berbobot visual sama, **6 fitur menampilkan `JSON.stringify` mentah**, **3 fitur
rusak** (Triase 500, Prediksi 404, Lokasi 422) dan **2 terbatas konfigurasi** (RAG/ingest 503).
Umpan balik aksi muncul **810 px (0,9 layar) di bawah tombol** berwarna `muted` seperti teks
bantuan. Aksesibilitas 95 dengan satu kegagalan kontras **1,8:1**; **24 dari 28 input** tanpa
`id`/`name`.

**Sesudah rombak (worktree `feat/admin-ui-modern`):** 6 tujuan bernavigasi dengan URL sendiri
(`#/ringkasan`, `#/sidak`, `#/ai`, `#/galeri`, `#/operasional`, `#/master`), halaman
**1,0 layar di desktop** dan **1,73 layar di mobile**, umpan balik inline 0 px dari tombol,
**0 blok JSON mentah**, **0 input tanpa label**, Lighthouse Accessibility **100**.
Bug backend (Triase 500, Prediksi 404) sengaja tidak disentuh — hanya dilaporkan.

## Cara reproduksi

```bash
# 1. backend TERISOLASI — DB khusus audit, tidak berebut dengan sesi lain
psql -h 127.0.0.1 -p 5433 -U mealqc -d postgres -c "CREATE DATABASE mealqc_admin_audit OWNER mealqc"
pg_dump -h 127.0.0.1 -p 5433 -U mealqc -d mealqc --schema-only --no-owner --no-privileges \
  | psql -h 127.0.0.1 -p 5433 -U mealqc -d mealqc_admin_audit
cd kitchen-qc && ENV=LOCAL \
  DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc_admin_audit \
  ../.venv/bin/python -m uvicorn app.api:create_app --factory --port 8011

# 2. frontend dari worktree (proxy /v1 → 8011)
cd <worktree>/frontend/admin
VITE_API_TARGET=http://127.0.0.1:8011 npx vite --port 5178 --host 127.0.0.1

# 3. Chrome dengan remote debugging
google-chrome --headless=new --remote-debugging-port=9227 \
  --user-data-dir=/tmp/opencode/chrome-admin-audit --window-size=1440,900 about:blank

# 4. buka http://127.0.0.1:5178/ (API key dev: dev-admin-token)
```

Chrome DevTools MCP: `new_page` → `emulate {viewport:"412x915x2,mobile,touch"}` →
`take_snapshot` → `take_screenshot {fullPage:true}` → `evaluate_script` (metrik) →
`lighthouse_audit {device:"desktop"}`.

## Data uji yang dibuat (bukan seed bawaan)

DB dev **kosong** untuk tabel master: `batches=0, schools=0, sppg=0, providers=0`
(diverifikasi `psql -p 5433`). Untuk menguji fitur, dibuat lewat API (bukan SQL langsung):

| Entitas | ID | Endpoint |
|---|---|---|
| SPPG | `SPPG-795221` | `POST /v1/sppg` → 200 |
| Sekolah | `SCH-5B13AE` | `POST /v1/schools` → 200 |
| Batch | `9d3421cce4bd494eb0ae55b0b80411ba` | `POST /v1/batches` → 200 |
| Inspeksi | `890feed7aac24b8bb99b992d8ed2f27d` | `POST /v1/inspection` → 201 |

## Batasan (yang tidak diverifikasi)

- **Voice note / mikrofon** tidak diuji (tidak ada di admin).
- **Web Push "Aktifkan"** tidak diuji sampai notifikasi terkirim: butuh service worker +
  izin browser; yang diukur hanya kontras dan posisi tombol.
- **SSE job** diverifikasi di level HTTP (`GET /v1/jobs/{id}/events` → 200, `event: status`),
  bukan lewat `EventSource` di browser (butuh tiket dari `POST /v1/sse/tickets`).
- **Galeri segmen** tidak diuji sampai ada video: `GET /v1/qc/videos/xyz` → 404
  `video_not_found` (kontrak benar, data tidak ada).
- **F12/F13/F15/F20/F21/F33/F34** yang di `docs/PROMPT-UI-UX-45-FITUR.md` ditugaskan ke
  `frontend/admin/src/` **tidak ada di kode** — dicatat sebagai gap di `02-MATRIKS-FITUR.md`,
  tidak diuji karena tidak ada UI-nya.
