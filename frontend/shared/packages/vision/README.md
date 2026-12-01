# packages/vision

Track B (03/11/12) + BARANGAY capture-quality (2026-12-01).

Sumber: `adopt/frontend-library-adopt/03-alx-react-bounding-box/`, `12-devjanar-react-typescript-2d-bounding-box/`,
`11-dansreis-react-canvas-annotator/` (MIT) + `adopt/BARANGAY_AI/apps/resident-pwa/lib/capture-quality.cjs` (MIT).

- `BoundingBox.tsx` — overlay bbox CV medis (P4: tidak menilai orang), canvas 2D, token 00-MASTER
- `AnnotatorBoard.tsx` — polygon/zoom/drag viewport untuk tablet medis, tanpa FabricJS (canvas native)
- `captureQuality.ts` — **ADVISORY SAJA** (Q-adopt-02, 2026-12-01): heuristik gelap/terang/blur kasar
  untuk foto Q1–Q4 di dapur. Backend `m1.precheck` (kitchen-qc/app/ml/m1_vision_qc.py:
  DARK_LUMA=40, FOCUS_MIN=1.545 dari blur-calibration 36 foto) tetap otoritas RETAKE.
  Jangan jadikan identitas QC; tidak ada flag (fungsi selalu tersedia bila diimport).

Lazy-load: modul ini ringan (tanpa dep) — boleh diimport langsung. Modul berat (live-monitor,
kitchen-3d, media-capture) tetap lazy via import() dinamis (AGENTS.md §3A).
