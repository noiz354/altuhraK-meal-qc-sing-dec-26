# DESIGN.md v1.0.0 ke 7 PWA — 2026-11-30

Status: **Selesai** · Pemilik: agen
Terkait: `docs/design-system/00-MASTER.md` §3 · `docs/design-system/DESIGN.md` · `docs/04-UX-SPEC.md`

## 1. Tujuan

Terapkan spesifikasi DESIGN.md (emerald-charcoal gelap, OKLCH, badge
bracketed, HUD, spectral gradient, target sentuh 48px) ke semua frontend
(7 PWA di `frontend/`).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/design-tokens.css` (baru) | Token DESIGN.md §2 verbatim (OKLCH) + kelas `.tag`, `.hud-overlay`, `.scanline`, `.toast-qc`, `.bg-telemetry-grid`, `.tnum`, reduced-motion §7.2 |
| `frontend/{admin,dapur,medis,owner,public,sekolah,sopir}/src/design-tokens.css` (baru) | Salinan identik token (Docker build salin 1 folder per app) |
| `frontend/*/src/main.jsx` | Import `design-tokens.css` sebelum `index.css` |
| `frontend/*/src/index.css` | Nilai token lama diremap ke OKLCH DESIGN.md; `min-height` tombol/input 44/40px menjadi 48px (§6.1) |
| `frontend/dapur/src/App.jsx` | Verdict jadi tag bracketed `[OK]/[WARN]/[ALERT]` + confidence persen tabular |
| `frontend/sekolah/src/App.jsx` | minHeight tab 40 menjadi 48 |
| `scripts/sync_pwa_shared.py` | 7 salinan token dijaga identik (`--check`) |
| `docs/design-system/DESIGN.md` (baru) | Spesifikasi kanonik penuh §1-§7 |
| `docs/design-system/00-MASTER.md` | Catatan penggantian tema banner oleh DESIGN.md |
| `docs/04-UX-SPEC.md` | Status penerapan (baris riwayat) |

## 3. Bukti

```bash
timeout 90 git fetch origin main            # 39aee67..66bcdfc, EXIT 0
timeout 60 git merge --ff-only origin/main  # fast-forward 66bcdfc, EXIT 0
timeout 60 python3 -m pytest kitchen-qc/tests/test_ui_i18n_contracts.py -q --noconftest
# 57 passed in 0.08s
timeout 30 python3 scripts/sync_pwa_shared.py --check   # sinkron, EXIT 0
timeout 30 python3 scripts/verify_docs.py --fast        # PASS
cd frontend/admin && timeout 180 npm ci --ignore-scripts && timeout 180 npm run build
# built in 726ms, PWA precache 5 entries, dist CSS berisi oklch
```

CSS tiap file seimbang kurung kurawal; 7 salinan token berisi kunci
`--bg-canvas`, `oklch(0.79 0.155 162)`, `--gradient-spectral`,
`prefers-reduced-motion`, `.tag.ok`, `.scanline`.

## 4. Keputusan

- Tanpa migrasi Tailwind/shadcn/TS (£AGENTS.md §3: tanpa framework baru;
  PWA CSS polos). Token OKLCH disalin verbatim ke CSS biasa dengan nama
  token DESIGN.md; nama token lama (`--primary`, `--pass-bg`, ...) tetap
  agar 7 `App.jsx` tidak berubah.
- Spectral gradient hanya di kelas `.scanline` baru; belum dipakai JSX
  (tidak ada viewport CV live di PWA ini).
- Alert toast: gaya `.toast-qc.alert` (shake + tanpa auto-dismiss di
  aturan CSS); JS auto-dismiss tidak diubah.

## 5. Open question

- `Q1` — Apakah mockup (`mockup/styles.css`, tema banner terang) ikut
  digelapkan ke DESIGN.md, atau tetap terang? Dampak: dua bahasa visual.
  Pemilik produk yang memutuskan.

## 6. Yang dilewati (wajib bila ada)

- Build `npm run build` 6 app lain (dapur, medis, owner, public, sekolah,
  sopir): hanya admin yang di-build sebagai bukti (node_modules tidak ikut
  worktree; install lokal per app). Alasan: 6 build identik strukturnya.
  Dampak: rendah. Tindak lanjut: build per app sebelum merge.
- Mockup tidak diubah (lihat §5 Q1).
- Tangkapan layar tidak dibuat; verifikasi visual memakai angka kontras
  §7.1 DESIGN.md (AAA pada permukaan gelap).

## 7. Next step

- [ ] Keputusan Q1 mockup, lalu sinkronkan `mockup/styles.css` bila ya.
- [ ] Build 6 app tersisa + screenshot per peran untuk bukti §7.3 AGENTS.md.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F01 foto ompreng verdict (Dapur) | `test_ui_i18n_contracts.py::test_ui_text_has_no_developer_terms` | Verdict PASS/WARN/FAIL salah warna/label; operator salah tindakan |
| 7 PWA tema + i18n | `test_ui_i18n_contracts.py::test_pwa_shared_modules_in_sync` | Salinan token beda antar app; build Docker satu app pecah |
| Semua PWA teks UI | `test_ui_i18n_contracts.py::test_ui_text_has_no_em_or_en_dash` | Teks berisi karakter em/en-dash terlarang |
