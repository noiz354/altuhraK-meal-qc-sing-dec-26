# Sumber — jawaban model B (ronde 3 riset dapur 3D)

Disalin dari jawaban model frontier lain pada 2026-11-27. **Bukan bukti**; verifikasi ada di
[`../KITCHEN-3D-REUSE.md`](../KITCHEN-3D-REUSE.md) §7. Klaim yang terbukti salah ditandai →.

## Pencarian yang diklaim dijalankan

25 query Google/GitHub, 24 halaman dibuka: `three.js floorplan`, `threejs room planner`,
`three.js digital twin dashboard`, `kitchen layout 3d javascript`, `restaurant floor plan three.js`,
`"zone" "status" three.js`, `github.com/topics/floorplan threejs`,
`github.com/topics/digital-twin javascript`, `web-ifc viewer`, `xeokit`, `model-viewer hotspot`,
`blueprint3d`, `react-planner`, `aframe floorplan`, `indoor map 3d javascript`, `indoor-map threejs OR maplibre`,
plus metadata untuk `charmlinn/blueprint3d-modern`, `CodeHole7/threejs-3d-room-designer`,
`cvdlab/react-planner`, `studio-public-demos/stadium-digital-twin`, `ThatOpen/web-ifc-viewer`,
`kovacsv/Online3DViewer`, `wolfwind521/indoor3D`, `indoorequal/maplibre-gl-indoorequal`,
`aframevr/aframe`, `mr-akashdesai/kitchen-kreation`, Kenney, Quaternius, Poly Haven, Renderahouse, OGC IMDF.
Model menyatakan `furnishup/blueprint3d` dikecualikan karena "abandoned 2019" → (push terakhir 2021).

## Tabel kandidat

| Repo | Kategori & isi | Lisensi | Terakhir | Statis? | Berat | Fit | Yang masih ditulis |
|---|---|---|---|---|---|---|---|
| `studio-public-demos/stadium-digital-twin` | Starter digital twin: satu file Three.js ESM + importmap, OrbitControls, raycast zona, HUD | MIT | 2026 (tanggal `unverified`) | ya, satu `index.html` | ~680 KB | 3/5 | buang stadion & interval sensor palsu; 6 zona dapur, bar Q1–Q4, badge cold-chain, drawer insiden |
| `google/model-viewer` | Web component `<model-viewer>`, orbit sentuh, hotspot DOM | Apache-2.0 | Okt 2026 v4.4.0 | ya | ~550 KB (Three sendiri) | 3/5 | aset `.glb` 6 zona dari luar, listener hotspot, pewarnaan zona dinamis |
| `charmlinn/blueprint3d-modern` | Planner Three.js TS: editor dinding 2D, tampilan 3D, IndexedDB | MIT | ~Mar 2026 | tidak (pnpm/Vite/Next) | tidak diketahui | 2/5 | buang UI dinding + URL model Draco rusak (issue #4/#5), 6 zona, panel telemetri |
| `mr-akashdesai/kitchen-kreation` | Planner dapur 2D/3D Three.js + konsep Blueprint3D | `unverified` (tanpa LICENSE) | `unverified` (9 bintang) | ya (server statis) | tidak diketahui | 2/5 | ganti logika kabinet residensial dengan 6 zona komersial, picking sentuh, semua UI |
| `aframevr/aframe` | Scene 3D deklaratif `<a-box>`, kursor raycast | MIT | ~Jul 2026 | ya | ~900 KB | 2/5 | matikan UI WebXR, orbit desktop/sentuh, ikat 4 feed JSON |
| `indoorequal/maplibre-gl-indoorequal` | Plugin MapLibre untuk GeoJSON indoor, level, ekstrusi ruang | BSD-3-Clause | `unverified` (46 bintang) | tidak (MapLibre + sprite) | ~800 KB | 2/5 | GeoJSON lat/lon palsu, buang kontrol tile/level, panel inspeksi |
| `ThatOpen/engine_components` | Toolkit BIM/AEC modular | MIT | Nov 2026 | tidak (TS + bundler + WASM) | tidak diketahui | 1/5 | toolchain, lewati skema IFC, geometri zona, binding data |
| `kovacsv/Online3DViewer` | Viewer multi-CAD (glTF/IFC/STEP/OBJ) | MIT | Jul 2026 (v0.18.0 Des 2025) | tidak (esbuild) | tidak diketahui | 1/5 | file 3D dapur, buang toolbar CAD, status zona |
| `CodeHole7/threejs-3d-room-designer` | Configurator React + Three.js | `unverified` (hanya `chunk.js.LICENSE.txt`) | ~2024 (465 bintang) | tidak (bundle CRA) | tidak diketahui | 1/5 | bongkar bundle minified atau bangun ulang; buang katalog furnitur |
| `cvdlab/react-planner` | Planner React + Redux + Three.js | MIT | issue aktif Jan 2025 (1,5k bintang) | tidak | tidak diketahui | 1/5 | wrapper React/Redux, elemen katalog 6 zona, panel inspeksi |
| `xeokit/xeokit-sdk` | SDK BIM/IFC WebGL | AGPL-3.0 (**disqualified**) | Nov 2026 | ya (ESM) | tidak diketahui | 1/5 | gugur lisensi; kalau tidak, konversi XKT/IFC + UI penuh |
| `wolfwind521/indoor3D` | Viewer peta indoor mal, three.js legacy | GPL-2.0 (**disqualified**) | abandoned pra-2023 | ya (script global) | tidak diketahui | 1/5 | gugur lisensi + API three pra-module |

## Aset kitchen 3D yang bisa dikirim

- Pack dapur komersial (meja stainless, walk-in chiller, combi oven) dengan CC0/MIT/CC-BY: **tidak ada**.
- Kenney Furniture Kit (poly.pizza): CC0, GLB residensial.
- Quaternius Modular Sushi Restaurant Kit: CC0, 108 props modular.
- Renderahouse Free Kitchen & Dining: lisensi komersial permisif tanpa atribusi (tidak boleh redistribusi paket mentah); 11 GLB, ZIP 383,9 KB.
- Poly Haven: CC0, high-poly + PBR, tidak cocok tablet tanpa decimation.
- Verdict model: lewati `.glb`; `fetch()` GLB kena CORS di `file://`, dan primitif skematik lebih terbaca untuk status.

## Format data

OGC IMDF 1.0.0 & GeoJSON (RFC 7946) memetakan ruang sebagai poligon, tapi butuh lat/lon WGS84,
proyeksi meter, dan ekstrusi (`ExtrudeGeometry`) — tidak sepadan tanpa denah nyata. Pakai modul ES
`zones.js` berisi array 6 deskriptor (`id`, `label`, `position`, `size`); jalan di `http://localhost`
maupun `file://` tanpa parser.

## Rakit paling kecil (klaim model)

`WebGLRenderer({antialias:true, powerPreference:'low-power'})`, pixel ratio ≤1,5; `OrbitControls`
dengan damping dan `maxPolarAngle ≈ 0,48π`; `CSS2DRenderer` (~6 KB) untuk label pil DOM;
panel detail `<aside>` HTML di luar canvas. Estimasi ~240 baris di 3 modul: `zones.js` (~65),
`scene.js` (~105), `panel.js` (~70). Tidak mengadopsi viewer/floor-plan library mana pun.

## Alasan menolak runner-up

- **stadium-digital-twin**: cocok arsitekturnya, tapi demo satu file dengan geometri stadion hardcoded — menggunakannya lebih mahal daripada menambah panel ke 6 kotak yang sudah ada.
- **model-viewer**: membawa runtime Three duplikat (~550 KB) dan menuntut `.glb`, bukan pewarnaan programatik.
- **charmlinn/blueprint3d-modern**: menyelesaikan editor dinding yang tidak dibutuhkan, memaksa build Vite/Next + URL Draco yang gagal offline.
- **kitchen-kreation**: 9 bintang, tak dirawat, lisensi tidak jelas; nol bantuan untuk telemetri.
- **aframe**: Three versi lain + beban WebXR untuk fitur yang dikecualikan.
- **maplibre-gl-indoorequal**: butuh MapLibre + koordinat lat/lon + tile GIS; bukan dapur satu ruang.
- **ThatOpen**: toolkit BIM/WASM untuk model CAD, bukan 6 kotak.
- **Online3DViewer**: butuh build, targetnya inspeksi file CAD, bukan overlay operasional.
- **threejs-3d-room-designer & react-planner**: pipeline React/Webpack, UI configurator furnitur.
- **xeokit & indoor3D**: AGPL-3.0 / GPL-2.0, gugur untuk pengiriman proprietary.

## Yang tidak bisa diverifikasi (klaim model)

1. Tanggal commit & jumlah issue `studio-public-demos/stadium-digital-twin` dan `ecy88214/FloorPlan-3D-OpenSource`.
2. `LICENSE` root `CodeHole7/threejs-3d-room-designer` dan `mr-akashdesai/kitchen-kreation`.
3. Ukuran bundle minified `engine_components`, `blueprint3d-modern`, `react-planner`, `xeokit`.
4. Frame time `CSS2DRenderer` vs `Sprite` pada tablet Android kelas menengah.
