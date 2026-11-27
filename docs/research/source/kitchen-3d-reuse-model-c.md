# Sumber — jawaban model C: denah spasial 2D/2.5D/3D (ronde 4)

Disalin 2026-11-27 dari jawaban model frontier. **Bukan bukti**; verifikasi di
[`../KITCHEN-3D-REUSE.md`](../KITCHEN-3D-REUSE.md) §7.6. Klaim keliru ditandai `→`.

## Tabel kandidat

| Repo | Yang diberi | Lisensi | Terakhir | Statis | Fit | Yang masih ditulis |
|---|---|---|---|---|---|---|
| `hazhirrashidi/floorplan-3d` | Satu file HTML: editor denah 2D SVG + Three.js r160, kamera orbit/top-down, klik ruang | MIT | 2026 (4 bintang) | ya | 2 | buang furnitur/walkthrough, ganti three r160, shader heat status, badge, grid Q1–Q4, panel |
| `KelvinW918/digital-twin-threejs` | Gudang 3D: warna hijau/kuning/merah stok, tooltip, reset kamera | `unverified` → (tanpa lisensi) | 23 Jun 2026 | unverified | 3 | ganti rak gudang jadi 6 zona, sub-zona Q1–Q4, binding cold-chain/verdict, panel |
| `laanlabs/openPlan3D` | Editor denah 2D/3D SvelteKit + Three.js | MIT | Okt 2026 (335 bintang) | tidak | 1 | cabut SvelteKit/Firebase, jadikan ESM statis, tulis semua telemetri |
| `charmlinn/blueprint3d-modern` | Rewrite TS Blueprint3D + demo Next.js 15 | MIT | 2026 | tidak | 1 | kompilasi TS ke ESM, buang authoring, tulis telemetri + panel |
| `hawk86104/three-vue-tres` | Starter digital twin/SCADA Vue 3 + TresJS + editor scene | Apache-2.0 | 2025–2026 | tidak | 1 | tinggalkan aturan no-bundler; tulis skema 6 zona, heat, panel |
| `google/model-viewer` | Web component `<model-viewer>`, orbit, hotspot deklaratif | Apache-2.0 | 9 Okt 2026 (8,2k bintang) | ya | 2 | GLB ber-mesh bernama, warna per mesh via SceneGraph, panel; bayar Three duplikat |
| `timmywil/panzoom` | Pan/pinch/wheel untuk SVG/HTML container | MIT | 2 Des 2025 v4.6.1 (PR 2026) | ya | 3 | gambar SVG 6 zona, heat fill, badge, klik-vs-drag, panel (2D saja) |
| `bumbu/svg-pan-zoom` | Pan/zoom `<g>` SVG + kontrol zoom | BSD-2-Clause | issue aktif 2025–2026, tanpa rilis 2026 | ya | 2 | patch pinch (`#468`) dan klik setelah pan (`#463`), gambar zona, telemetri |
| `nicosandller/easy-floorplan` | Kartu denah SVG Home Assistant, zoom/pan, toggle 3D | MIT | 31 Okt 2026 v3.2.0 (699 bintang) | tidak | 1 | lepas dari Lovelace, jadikan ESM mandiri, tulis telemetri |
| `KnotzerIO/indoor-wayfinder` | Peta SVG indoor + Dijkstra antar ruang | MIT → (tanpa lisensi) | 20 Nov 2025 (119 bintang) | tidak | 1 | buang React/routing, tulis heat, badge, panel |
| `TUM-Dev/maplibre-gl-indoor` | Layer ruang GeoJSON multi-lantai untuk MapLibre | MIT | 2025 | tidak | 1 | bundle MapLibre, konversi zona ke WGS84, styling status |
| `FelisPimeja/osm-simple3d-editor` | Editor gedung 3D OSM Simple Indoor Tagging | ISC | 17 Nov 2026 | tidak | 1 | buang alat OSM/OAuth, konversi skema, telemetri |
| `game4automation/realvirtual-WEB` | HMI 3D Three.js/TS + MQTT/WebSocket | **AGPL-3.0** | Nov 2026 | tidak | 0 | gugur lisensi |
| `CollabDigitalTwins/core` | Platform digital twin penuh (PostGIS, MinIO, Next.js) | **AGPL-3.0** | Okt 2026 | tidak | 0 | gugur lisensi + server |
| `Fabrica-do-Futuro/digital-twin-crane` | Digital twin crane React/Vite + OPC-UA | **GPL-3.0** | 2026 | tidak | 0 | gugur lisensi |

## Aset dapur/fasilitas

Tidak ada aset dapur **komersial** 6 zona berlisensi permisif. Yang ada semuanya residensial:
`NVIDIAGameWorks/Path-Tracing-SDK-Media` (`kitchen/`, MIT, photoreal, bukan zona operasional),
`bede-lau/Morpheus` (SimReady kitchen GLB, CC-BY-4.0, ~2,98 MB, satu mesh 114k triangle),
`louisedesadeleer/build-your-own-apartment` (`kitchen.glb`, lisensi tidak terverifikasi).
Verdict model: tetap primitif kotak; GLB residensial lebih lambat dibaca dan tidak punya label zona.

## Format data

IFC/IMDF/IndoorGML/Simple Indoor Tagging/GeoJSON semuanya butuh authoring, parser, atau koordinat
WGS84 palsu. Pakai `zones.json` 6 entri (`id,label,x,z,w,d,h`) dihubungkan lewat `zoneId` ke state
nyata (Q1–Q4, cold-chain, insiden, verdict+confidence); bisa dikonsumsi Three.js maupun SVG.

## Rakit minimal (klaim model)

Three 0.187.0 + `OrbitControls` (damping, `maxPolarAngle 0,46π`, reset view) + `CSS2DRenderer`
badge + `Raycaster` dengan ambang gerak <6 px + `<aside>` HTML. Estimasi ±210 baris JS + 80 baris CSS.

## Rekomendasi

Pertahankan 6 kotak Three.js 0.187.0 yang sudah ada; tambahkan badge `CSS2DRenderer` dan panel
`<aside>`; berhenti mencari pustaka. Alasan penolakan: `floorplan-3d` (tool rumah + three r160),
`digital-twin-threejs` (lisensi tak jelas, geometri gudang), `openPlan3D`/`blueprint3d-modern`
(build SvelteKit/Next), `three-vue-tres` (Vue + bundler), `model-viewer` (Three duplikat + GLB),
`panzoom` (menurunkan 3D ke 2D tapi tetap harus menggambar SVG + panel), `svg-pan-zoom` (2D, tanpa
rilis 2026, issue pinch), `easy-floorplan` (terikat Home Assistant), `indoor-wayfinder` (React +
routing), `maplibre-gl-indoor` (MapLibre + WGS84), `osm-simple3d-editor` (editor OSM),
`realvirtual-WEB`/`CollabDigitalTwins` (AGPL), `digital-twin-crane` (GPL).

## Tidak terverifikasi (klaim model)

1. Berat bundle minified 15 repo.
2. Lisensi/bintang `KelvinW918/digital-twin-threejs`.
3. Tanggal commit persis `bumbu/svg-pan-zoom`.
4. Lisensi `louisedesadeleer/build-your-own-apartment`.
5. Eksekusi ESM via `file://` di browser mobile target (Chromium memblokir impor modul dari `file://`).
