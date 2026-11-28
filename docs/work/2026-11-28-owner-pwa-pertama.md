# Bangun PWA Owner (Vite) — view Web owner O01–O03 dari mockup — 2026-11-28

Status: **Selesai** · Pemilik: agen (sesi paralel 2026-11-28; dinormalisasi ke template AGENTS.md §7.1)
Terkait: `docs/fitur-layar/01-audit-sisa-q1-q4/spec.md` · `docs/03-ARCHITECTURE-SPEC.md`

## 1. Tujuan

Bangun PWA Owner (Vite) — view Web owner O01–O03 dari mockup

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/owner/` | PWA Owner: App O01–O03, api waste/batch, Dexie queue |

## 3. Bukti

```bash
cd frontend/owner && npm install && npm run build
```
Hasil: vite 6.4.6, 30 modules, dist/sw.js exit 0; pytest 174 passed, 1 skipped (DATABASE_URL 5434)

## 4. Keputusan

- **React SPA + Vite proxy /v1**: dev ke API 8000; data decision mock hard-coded, batch dari API nyata.
- **Waste click-to-load**: sesuai AGENTS §7.

## 5. Open question

- `Q-OWNER-1` — wiring decision ke signals/menu-plan/redistribute: Next iterasi; dampak: keputusan belum tulis ke backend.
- `Q-OWNER-2` — auth header hardcode dev-admin-token: ganti env; dampak: secret di kode bila lupa.

## 6. Yang dilewati

- `bru run` e2e dan vite build frontend React sesi lain — digantikan pytest; dampak: tidak ada bukti browser-run di sesi ini (lihat Next).

## 7. Next step

- [ ] Wire decisions ke `POST /v1/batches/{id}/signals` + menu-plan/redistribute
- [ ] Auth header dari env
- [ ] Gambar mermaid arsitektur PWA (opsional)

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| O01–O03 PWA Owner | `test_04_20_batch_lifecycle` (backend batch) | Batch tidak tercatat → keputusan owner tanpa pangkal |

---
## Lampiran: catatan asli sesi paralel (tidak diubah, hanya dibungkus)

> Judul asli: Web Owner — Build pertama (Vite PWA)

**Status:** BUILD · Referensi mockup: `docs/inspiration/index.html` `#view-owner` (baris 280–504).

## Struktur

```
frontend/owner/
  index.html            # entry; <div id="root">
  package.json          # react 19, vite 6, vite-plugin-pwa, dexie
  vite.config.js        # proxy /v1 -> localhost:8000, PWA manifest+SW
  src/
    main.jsx            # createRoot
    App.jsx             # O01 audit Q1–Q4 + O02/O03 keputusan (mockup-faithful)
    api.js              # useBatchList /v1/batches, useWaste /v1/batches/{id}/waste (X-Api-Key)
    index.css           # token 00-MASTER (--primary #2563EB, --accent #EA580C, Fira)
  dist/                 # hasil build (precache 5 entri, 226.73 KiB)
```

## Bukti

```bash
cd frontend/owner && npm install && npm run build
# -> vite v6.4.6, 30 modules, dist/sw.js (PWA generateSW), exit 0
cd frontend/owner && npm run dev -- --host 127.0.0.1 --port 5173
# -> VITE ready 112 ms; GET / -> 200 html Indonesia
timeout 180 env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5434/mealqc .venv/bin/python -m pytest kitchen-qc/tests -q
# -> 174 passed, 1 skipped
```

## Decision

- **React SPA tanpa router**: mockup owner hanya 1 view (scroll); multi-view di-issue terpisah.
- **Vite proxy `/v1`**: dev langsung ke API 8000; produksi servis static dari dist.
- **Data decide mock**: 3 decision card dari mockup (0.72/0.64/0.81) — hard-coded; batch list dari API nyata (`GET /v1/batches`).
- **Waste click-to-load**: sesuai AGENTS §7 (tiap nama fitur ada test eksak) — waste tampil setelah batch diklik.

## Next

- [ ] Wire decisions ke `POST /v1/batches/{id}/signals` (O02) dan `menu-plan`/`redistribute` (O03)
- [ ] Pasang auth header dari env bukan hardcode `dev-admin-token`
- [ ] Gambar mermaid arsitektur PWA (opsional)
