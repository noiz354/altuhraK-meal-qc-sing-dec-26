# RESEARCH — Dapur 3D: build vs reuse

Tanggal: 2026-11-27 · Sumber: tiga jawaban model frontier (Gemini + dua model lain) atas prompt riset di §1;
teks asli disimpan di [`source/kitchen-3d-reuse-model-a.md`](source/kitchen-3d-reuse-model-a.md) dan
[`source/kitchen-3d-reuse-model-b.md`](source/kitchen-3d-reuse-model-b.md). **Baris selain three.js di §2
belum diverifikasi**; §7 memuat verifikasi metadata lewat GitHub API. Tidak ada repo yang dikutip dari
ingatan tanpa label.

Konteks: fitur Labs `kitchen3d` — denah skematik 6 zona, orbit, klik zona → sheet 2D.
Bukan fotorealistis, tanpa VR/walkthrough/fisika. Implementasinya:
[`docs/work/2026-11-27-kitchen-3d-labs.md`](../work/2026-11-27-kitchen-3d-labs.md).

## 0. Temuan utama

**Tidak ada proyek yang bisa dipakai utuh.** Yang lolos semua syarat (statis tanpa bundler,
lisensi permisif, jalan offline, masih dirawat) hanya `three.js` itu sendiri. Denah 6 kotak +
pemetaan status = ±150 baris; itu lebih kecil daripada biaya mem-fork proyek apa pun di tabel.

Batas yang menentukan: tidak ada data per zona di domain (tidak ada denah, sensor, atau
lokasi batch), jadi fitur ini tetap demonstrasi visual — bukan alat triase spasial.

## 1. Metode (reproduksi)

Prompt yang dipakai ke model frontier, ditempel apa adanya. Model tidak diberi akses repo;
brief dimasukkan ke dalam prompt.

```text
You are doing a build-vs-reuse survey. Do NOT write implementation code. Answer with a decision table and a clear verdict.

CONTEXT
I have a small web app for school-kitchen quality control (Indonesia's free-meal program). It is a static prototype: plain HTML + CSS + ES modules, no build step, no framework, served from a folder. It runs offline from a laptop during a live demo, sometimes on a mid-range Android tablet.

I want ONE optional screen: a schematic 3D view of a single kitchen, 5-6 zones (receiving, prep, cooking, plating, washing, dispatch). Not photoreal, no walkthrough, no VR, no physics. Purpose: spatial triage — click a zone, see the status that belongs to it.

Data I already have, and the ONLY data the 3D may reflect: batch tray leftovers Q1-Q4, cold-chain status per batch, incidents with a location label, verdict + confidence per inspection. Kitchen geometry is fictional and labelled "simulation".

HARD CONSTRAINTS
- Must run offline: no CDN at demo time, no API keys, no server beyond static files
- Prefer no build step; plain ES modules from a local vendor folder is fine
- Open licence only (MIT / Apache-2.0 / BSD); no GPL/AGPL for what I ship, no commercial SaaS viewer
- Small enough to justify next to a 2D hero flow
- I will not maintain a fork of an abandoned project

WHAT I NEED
1. Existing open-source projects/libraries/templates that already do "3D floor plan + status overlays" in JavaScript. Include three.js floor-plan/room planners, BIM/AEC viewers (IFC.js/web-ifc, xeokit, Speckle), digital-twin starter kits, and anything else that fits.
2. Per candidate: repo URL, licence, last release/commit, bundle size, static ESM without bundler?, what it provides out of the box, and what I still write myself.
3. The smallest assembly from existing parts. If the honest answer is "three.js + OrbitControls + one JSON file of boxes", say exactly that and stop.
4. Any viewer-agnostic open format for a small room layout that costs nothing extra to adopt.
5. Flag anything you are not sure exists. A wrong repo URL is worse than "I found nothing".

OUTPUT: table (candidate | gives me | licence | last commit | static/no-build | fit 1-5 | I still write) → one recommended path → one reason to reject each runner-up → "what I could not verify".
```

Prompt verifikasi (dipakai setelah tabel masuk) tidak dijalankan; sebagai gantinya klaim
yang menentukan (three.js) diperiksa langsung ke registry dan CDN oleh agen.

## 2. Kandidat (klaim model, 1 terverifikasi)

| Kandidat | Yang diberi | Lisensi | Status rawat | Statis tanpa build | Fit | Yang masih ditulis |
|---|---|---|---|---|---|---|
| `mrdoob/three.js` — **terverifikasi** | Renderer, kamera, `OrbitControls`, `Raycaster`, primitif kotak | MIT (npm registry) | aktif | ya, ESM | 5/5 | ±150 baris: layout JSON, 6 mesh, pemetaan status, handler klik |
| `google/model-viewer` | Web component `<model-viewer>`, hotspot DOM | Apache-2.0 | aktif | ya | 3/5 | aset `.glb` dari Blender + semua logika status |
| `aframevr/aframe` | Scene graph deklaratif, kursor raycast | MIT | aktif | ya | 2/5 | ~1,2–1,4 MB untuk stack WebXR yang tidak dipakai |
| `BabylonJS/Babylon.js` | Mesin 3D penuh + GUI | Apache-2.0 | aktif | ya | 2/5 | 6 kotak dengan beban ~6× three.js |
| `specklesystems/viewer` | Viewer BIM, seleksi, filter | Apache-2.0 | aktif | tidak (butuh bundler + server Speckle) | 2/5 | adapter objek Speckle + aturan warna |
| `ThatOpen/engine_components` (web-ifc) | Loader IFC, spatial tree | MIT | aktif | tidak (WASM + bundler) | 1/5 | menulis file `.ifc` untuk dapur fiktif |
| `furnishup/blueprint3d` | Editor denah 2D + render 3D | MIT | **abandoned** (~2018) | tidak (Three r69 + jQuery) | 1/5 | mem-fork dan memodernkan |
| `cvdlab/react-planner` | Editor denah React + Redux | MIT | **abandoned** (~2021) | tidak | 1/5 | menulis ulang aplikasi jadi React |
| `xeokit/xeokit-sdk` | Viewer BIM/CAD, picking | **AGPL-3.0** | aktif | sebagian | 1/5 | gugur lisensi |

Catatan model yang ikut dicatat: tidak ada "digital twin starter kit" publik yang berupa
pustaka ESM statis berlisensi permisif dengan skema ruang/status bawaan.

## 3. Verifikasi lokal (bukan klaim model)

| Klaim | Cara cek | Hasil |
|---|---|---|
| Versi & lisensi three.js | `https://registry.npmjs.org/three/latest` | `0.187.0`, `MIT` |
| Build minified ESM tersedia | daftar berkas jsDelivr `three@0.187.0` | **tidak ada** `three.module.min.js`; hanya `three.module.js` + `three.core.js` |
| Berat yang benar-benar di-vendor | `du -h` | `three.module.js` 644 K, `three.core.js` 1,5 M, `OrbitControls.js` 40 K (≈2,2 MB) |
| OrbitControls mengimpor bare specifier | `rg "from 'three'"` | ya; satu baris ditulis ulang ke `'./three.module.js'` |
| Jalan tanpa bundler | Chrome DevTools, `localhost:8765` | 6 label, 6 tombol zona, canvas 1395×890, tanpa error modul |

Konsekuensi: angka "~680 KB min (~175 KB gz)" yang disebut model **salah** untuk 0.187.0.
Vendor yang dipakai 2,2 MB non-minified; tidak masalah untuk demo lokal, tercatat sebagai
`Q-K3D-2` bila keluar dari Labs.

## 4. Keputusan

- Pakai `three.js` + `OrbitControls` saja; tidak ada proyek yang dipakai utuh.
- Format layout: JSON biasa `{ id, label, pos, size }` di dalam `kitchen-3d.js`; IFC/CityJSON/IndoorGML
  butuh parser atau alat authoring — biayanya lebih besar dari 150 baris yang dihemat.
- Hanya zona Pengiriman berstatus, dari `DECISIONS.coldchain.meta`; zona lain netral dan
  menyatakan tidak punya data. Tidak ada animasi aliran ompreng (data lokasi tidak ada).
- Alasan menolak runner-up: lihat kolom "Yang masih ditulis" — semuanya menambah langkah
  (Blender, bundler, React, WASM, fork) tanpa mengurangi kode status yang tetap harus ditulis.

## 5. Prompt GitHub reusable (v2, 2026-11-27)

Versi 1 (hanya 3D) digantikan versi ini: menambah opsi **2D/2.5D SVG**, filter aktivitas
**2025–2026**, dan pertanyaan aset yang benar-benar bisa dikirim offline. Hasil penerapannya di
proyek ini ada di §7.3–§7.5.

```text
You are a build-vs-reuse researcher with live web/GitHub access. I want ONE decision I can act on today, not a tutorial and not code.

FEATURE (edit only this line): a schematic spatial view (2D/2.5D/3D) of a single commercial kitchen/facility for a 2026 project: 6 clickable zones (receiving, storage, prep, cooking, plating, dispatch), pan/zoom/orbit navigation, live status heat/badges, and click-a-zone side panel. Not photoreal, no VR, no walkthrough, no physics.

MY SITUATION
- Static / offline-first 2026 prototype: plain HTML + CSS + ES modules in a folder, no bundler, no framework, no server beyond static files. Served over localhost or file://.
- Runs offline from a laptop during a live demo, sometimes on a mid-range Android tablet.
- Data I actually have: tray leftover percentages per quadrant (Q1-Q4), a cold-chain status per batch, incidents with a location label, a verdict + confidence per inspection. I do NOT have: a CAD/BIM floor plan, UWB/BLE indoor positioning beacons, LiDAR scans, or real-time zone temperature sensors.
- I already have three.js 0.187.0 vendored and a working 6-box prototype with OrbitControls. What I lack is anything actively maintained in 2026 that solves spatial zone state, labeling, and side-panel inspection better than ~240 lines of Three.js + CSS2DRenderer or interactive SVG.

RULES OF THE HUNT
1. Search GitHub for real. Run at least these queries (adapt wording, keep going past page 1): three.js floorplan, three.js digital twin dashboard, kitchen layout 3d javascript, site:github.com "zone" "status" three.js, topic:threejs topic:floorplan, topic:digital-twin javascript, indoor map 3d javascript, maplibre indoor floorplan, svg interactive floor plan pan zoom javascript, model-viewer hotspot.
2. Verify, never recall. For every candidate: open the repo page, check licence file, latest release/commit date, archived flag, open issues count, stars, and whether the code runs without a bundler (look for importmap, ESM entry, or a build script). If you cannot open it, write "unverified" — do not reconstruct it from memory.
3. Report the exact queries you ran and how many results you actually opened.
4. Prefer small and permissively licensed (MIT / Apache-2.0 / BSD). Flag GPL/AGPL candidates as disqualified for shipping, but still list them.
5. Strictly for a 2026 project: no paid SaaS, no cloud-dependent viewer, no project abandoned before 2025 (must show 2025–2026 activity).
6. Compare against what I already have, not against a blank page. If my vendored three.js 0.187.0 6-box setup (or a minimal SVG schematic) is the honest answer, say so and stop.

WHAT I NEED BACK, IN THIS ORDER
A. Candidate table, one row each: repo URL | what it gives me out of the box | licence | last commit (date) | static/no-build? | dependency weight (KB, or "unknown") | fit 1-5 | what I would still have to write myself.
   Cover at minimum: Three.js digital-twin/floor-plan starters, 2D/2.5D interactive SVG/Canvas spatial map libraries, `<model-viewer>`-style asset viewers, and indoor-map libraries active in 2025–2026.
B. Any ready-made kitchen/facility spatial 3D/2D asset (`glTF`/`GLB` or clean SVG schematic) with a licence I can actually ship offline, with the licence stated per asset. If none are shippable, say none.
C. Any existing open data format for a small spatial zone layout that is viewer-agnostic and costs nothing extra to adopt (lighter than IFC/IMDF). If adopting it adds a parser or an authoring tool, it is not worth it.
D. The smallest assembly from existing parts: which renderer, which navigation controls, which spatial schema, which overlay mechanism (HTML labels vs CSS2DRenderer vs sprites vs SVG), and what remains genuinely custom. Give a line count estimate for the custom part.
E. One recommendation, plus one sentence per runner-up on why it loses.
F. "What I could not verify" — explicit list. An empty list is not believable.

OUTPUT RULES
- Answer in the language of this brief, keep repo names and licence names verbatim.
- No code blocks longer than 5 lines. No setup instructions. No "here is how three.js works".
- Every claim about a repo must carry its URL.
- If GitHub is unreachable for you, say so in the first line and return only the search queries and evaluation checklist instead of guessing.
```

## 6. Open question

- `Q-K3D-1` — Data per zona belum ada; tanpa itu 3D tetap demonstrasi visual. Pemutus: pemilik produk.
- `Q-K3D-2` — Vendor 2,2 MB non-minified; perlu minify atau pin versi lain bila keluar dari Labs.
- `Q-K3D-3` — Klaim kandidat selain three.js belum diverifikasi ulang; hanya dipakai sebagai
  alasan menolak, bukan sebagai fakta terukur. Bila ada kandidat yang mau dipakai, jalankan prompt §5.

## 7. Ronde 2 & 3 — verifikasi metadata + hipotesis penggunaan

Dua jawaban model disimpan apa adanya di
[`source/kitchen-3d-reuse-model-a.md`](source/kitchen-3d-reuse-model-a.md) dan
[`source/kitchen-3d-reuse-model-b.md`](source/kitchen-3d-reuse-model-b.md). Keduanya **bukan bukti**.
Tabel di bawah diambil dari `GET https://api.github.com/repos/{owner}/{repo}` dan
`api.npmjs.org/downloads` pada 2026-11-27, bukan dari ingatan model.

### 7.1 Metadata terverifikasi

| Repo | Lisensi | Push terakhir | Bintang | npm unduhan/minggu | Statis tanpa build |
|---|---|---|---|---|---|
| `mrdoob/three.js` | MIT | 2026-11-27 | 119.514 | 37.941.583 (`three`) | ya (tiga berkas, 2,17 MB raw / 420 KB gzip) |
| `furnishup/blueprint3d` | MIT | 2021-01-20 | 2.006 | — | tidak (three r69 + jQuery + Grunt) |
| `charmlinn/blueprint3d-modern` | MIT | 2026-05-22 | 159 | — | inti TS, demo butuh Next.js |
| `laanlabs/openPlan3D` | MIT | 2026-11-27 | 344 | — | tidak (SvelteKit) |
| `ecy88214/FloorPlan-3D-OpenSource` | MIT | 2026-11-04 | 9 | — | tidak (Vue 3 + Vite) |
| `studio-public-demos/stadium-digital-twin` | MIT | 2026-07-23 | 1 | — | ya (satu `index.html`) |
| `mr-akashdesai/kitchen-kreation` | MIT | 2020-11-20 | 9 | — | ya (server statis, three lama) |
| `kovacsv/Online3DViewer` | MIT | 2026-06-24 | 3.777 | — | tidak (esbuild) |
| `CodeHole7/threejs-3d-room-designer` | **tidak ada** | 2024-03-20 | 465 | — | tidak (bundle CRA) |
| `cvdlab/react-planner` | MIT | 2024-04-20 | 1.493 | — | tidak (React + Webpack) |
| `xeokit/xeokit-sdk` | **AGPL-3.0** | 2026-11-25 | 969 | 404 | ESM, tapi 24,5 MB |
| `ThatOpen/web-ifc-viewer` | MIT | 2023-09-29 | 1.038 | — | tidak (bundler) |
| `ThatOpen/engine_components` | MIT | 2026-11-23 | 767 | 105.054 (`@thatopen/components`) | tidak (TS + bundler + WASM) |
| `specklesystems/speckle-server` | **NOASSERTION** (npm viewer: Apache-2.0) | 2026-11-25 | 864 | 9.519 (`@speckle/viewer`) | tidak (butuh server Speckle) |
| `felixmariotto/three-mesh-ui` | MIT | 2023-12-03 | 1.484 | 5.765 | ya (ESM) |
| `indoorequal/maplibre-gl-indoorequal` | BSD-3-Clause | 2026-11-26 | 46 | — | tidak (MapLibre + sprite) |
| `wolfwind521/indoor3D` | **GPL-2.0** | 2017-09-07 | 772 | — | ya (script global lama) |

### 7.2 Hipotesis penggunaan di proyek ini

"Hipotesis" = apa yang akan terjadi kalau repo itu benar-benar dipakai di sini, bukan penilaian umum.

| Repo | Hipotesis penggunaan | Verdict |
|---|---|---|
| `three.js` | Sudah dipakai; satu-satunya dependensi yang dipertahankan. Kalau butuh label occlusion, tambah `CSS2DRenderer` (~6 KB), bukan mesin baru. | **dipakai** |
| `stadium-digital-twin` | Dibaca sebagai contoh pola HUD + raycast, bukan diambil. 1 bintang, dibuat dan di-push di hari yang sama — tidak ada jaminan rawat. | inspirasi |
| `charmlinn/blueprint3d-modern` | Relevan hanya bila owner mulai menggambar denah sendiri; butuh pnpm + Next.js dan membuang editor dinding. Untuk 6 kotak tetap, tidak ada yang dihemat. | tunda |
| `openPlan3D` / `ecy88214/FloorPlan-3D-OpenSource` | Akan menambah satu aplikasi SvelteKit/Vue di samping prototipe statis; dua-duanya menyelesaikan masalah yang belum ada (menggambar denah). | tolak |
| `furnishup/blueprint3d` / `kitchen-kreation` | Hanya referensi skema 2D→3D dan tata letak properti dapur; tiga versi lama + tak dirawat sejak 2020–2021. | referensi |
| `three-mesh-ui` | Bisa menggantikan label HTML dengan label in-scene, tetapi teks jadi bukan DOM (hilang dari pembaca layar) dan menambah ~120 KB; label HTML sekarang sudah lolos uji. | tolak |
| `model-viewer` | Baru masuk akal kalau ada desainer yang mengirim `.glb` dapur; saat ini tidak ada aset dan pewarnaan status tetap harus ditulis. | tunda |
| `aframe` | Hanya jika demo VR diminta; menambah runtime Three kedua dan beban WebXR. | tolak |
| `maplibre-gl-indoorequal` | Baru relevan bila dapur punya koordinat geografis / kampus multi-lantai; untuk satu ruang ini salah domain. | tolak |
| `Online3DViewer` | Baru relevan bila klien mengirim file CAD/IFC untuk diperiksa; bukan untuk overlay status operasional. | tunda |
| `web-ifc-viewer` / `engine_components` | Baru relevan bila ada gambar IFC nyata dari kontraktor. Untuk dapur fiktif, menulis file IFC lebih mahal daripada 150 baris yang sudah ada. | tunda |
| `speckle-server` / `@speckle/viewer` | Bisa dipakai kalau mitra desain sudah punya server Speckle; demo offline melarangnya. | tolak |
| `threejs-3d-room-designer` | Tanpa berkas lisensi → tidak boleh dikirim; selain itu bundle CRA. | tolak |
| `react-planner` | Hanya bila aplikasi pindah ke React; sekarang berarti stack kedua. | tolak |
| `xeokit` / `indoor3D` | AGPL-3.0 / GPL-2.0; tidak boleh dikirim bersama prototipe tertutup. | tolak |

### 7.3 Klaim model yang terbukti salah

- "three.js ~696 kB min / 172 kB gzip": **0.187.0 tidak mengirim build min ESM**. Vendor nyata
  2,17 MB raw; gzip terukur `three.module.js` 129.980 B + `three.core.js` 291.642 B +
  `OrbitControls.js` 8.567 B = **430.189 B (420 KB)**.
- `furnishup/blueprint3d` "abandoned ~2017" / "2019": push terakhir **2021-01-20**, dan tidak ber-flag archived.
- `charmlinn/blueprint3d-modern` "aktif 2025": repo **dibuat 2026-03-25**, push 2026-05-22.
- `ecy88214/FloorPlan-3D-OpenSource` "aktif 2025, 4 PR": dibuat 2026-10-14, **9 bintang**.
- `three-mesh-ui` "aktif 2024–2025": push terakhir **2023-12-03**.
- `mr-akashdesai/kitchen-kreation` "lisensi unverified": GitHub API melaporkan **MIT**; yang benar
  adalah repo ini berhenti sejak 2020.
- `speckle-server` "MIT": API melaporkan **NOASSERTION**; lisensi MIT/Apache hanya pada paket npm
  `@speckle/viewer`.
- `stadium-digital-twin` disebut "starter digital twin": nyatanya repo 1 bintang berumur satu hari.

### 7.4 Filter aktivitas 2025–2026 (aturan baru prompt v2)

Aturan "tidak ada proyek yang berhenti sebelum 2025" memotong **7 dari 17** kandidat:
`furnishup/blueprint3d` (2021), `mr-akashdesai/kitchen-kreation` (2020),
`ThatOpen/web-ifc-viewer` (2023), `felixmariotto/three-mesh-ui` (2023),
`wolfwind521/indoor3D` (2017), `cvdlab/react-planner` (2024),
`CodeHole7/threejs-3d-room-designer` (2024). `studio-public-demos/stadium-digital-twin`
lolos aturan (2026) tetapi tetap bukan kandidat: 1 bintang, umur satu hari.

Yang lolos **dan** aktif 2026: `three.js` (harian), `charmlinn/blueprint3d-modern` (Mei 2026),
`laanlabs/openPlan3D` (Nov 2026), `ecy88214/FloorPlan-3D-OpenSource` (Nov 2026, 9 bintang),
`kovacsv/Online3DViewer` (Jun 2026), `ThatOpen/engine_components` (Nov 2026),
`specklesystems/speckle-server` (Nov 2026), `indoorequal/maplibre-gl-indoorequal` (Nov 2026),
`xeokit` (Nov 2026, AGPL). Tidak satu pun yang lolos filter ini **dan** berjalan statis tanpa
bundler **dan** lebih kecil dari 150 baris yang sudah ada.

### 7.5 Opsi 2D/2.5D SVG (ide yang layak dicatat)

Prompt v2 membuka opsi yang tidak dipertimbangkan di ronde 1–3: denah SVG interaktif, bukan WebGL.

| Aspek | 3D sekarang | SVG 2D/2.5D |
|---|---|---|
| Kode | ±150 baris + `three.js` 2,17 MB | perkiraan 80–120 baris, tanpa dependensi |
| Perangkat | butuh WebGL2; tablet lama bisa gagal | semua browser, teks tajam, zoom mulus |
| Aksesibilitas | label HTML + daftar tombol zona | `<g role="button" tabindex>` bawaan, `<title>` per zona |
| Nilai demo | "wow" 3D, Labs | terlihat seperti diagram biasa |
| Status | sudah jadi + lolos uji | belum dibangun |

**Keputusan:** 3D tetap (Labs, flag OFF). SVG dicatat sebagai fallback bila tablet target gagal
WebGL — bukan dibangun sekarang. Yang diambil dari prompt v2 hanya dua penyesuaian kecil di kode:
`OrbitControls.enableDamping = true` dan pixel ratio dibatasi 1,5 (dari 2) untuk tablet.
`CSS2DRenderer` tidak ditambahkan: proyeksi label manual sudah 12 baris dan tanpa vendor baru.

### 7.6 Ronde 4 — kandidat spasial tambahan (terverifikasi GitHub API)

Teks asli: [`source/kitchen-3d-reuse-model-c.md`](source/kitchen-3d-reuse-model-c.md).
Aturan "aktif 2025–2026" diterapkan; semua di bawah lolos aturan itu kecuali yang ditandai.

| Repo | Lisensi | Push terakhir | Bintang | Statis tanpa build | Catatan |
|---|---|---|---|---|---|
| `timmywil/panzoom` | MIT | 2026-11-02 | 2.478 | ya (ESM) | 190.963 unduhan/minggu; hanya pan/zoom, bukan denah |
| `nicosandller/easy-floorplan` | MIT | 2026-11-24 | 698 | tidak (kartu Home Assistant) | zoom/pan SVG yang bagus, tapi terikat runtime HA |
| `hazhirrashidi/floorplan-3d` | MIT | 2026-10-01 | 4 | ya (satu HTML) | three r160 tertanam; rumah residensial |
| `bumbu/svg-pan-zoom` | BSD-2-Clause | 2026-01-16 | 1.977 | ya | 993.762 unduhan/minggu, tanpa rilis 2026; issue pinch & klik |
| `FelisPimeja/osm-simple3d-editor` | ISC | 2026-11-26 | 30 | tidak | editor OSM, bukan viewer status |
| `TUM-Dev/maplibre-gl-indoor` | MIT | 2026-11-26 | 1 | tidak | butuh MapLibre + koordinat WGS84 |
| `hawk86104/three-vue-tres` | Apache-2.0 | 2026-11-25 | 2.481 | tidak | Vue 3 + TresJS + bundler |
| `KelvinW918/digital-twin-threejs` | **`null`** (tanpa berkas) | 2026-06-23 | 2 | tidak jelas | demo gudang; tidak boleh dipakai tanpa lisensi |
| `KnotzerIO/indoor-wayfinder` | **`null`** | 2025-11-20 | 120 | tidak | React + Dijkstra; lisensi model salah (disebut MIT) |
| `game4automation/realvirtual-WEB` | **AGPL-3.0** | 2026-11-06 | 199 | tidak | gugur |
| `CollabDigitalTwins/core` | **AGPL-3.0** | 2026-11-25 | 20 | tidak | gugur |
| `Fabrica-do-Futuro/digital-twin-crane` | **GPL-3.0** | 2026-05-14 | 0 | tidak | gugur |

**Yang berubah dari ronde ini:**

1. `panzoom` (MIT, ±190k unduhan/minggu, ESM mandiri) membuat opsi SVG di §7.5 lebih murah:
   pan/zoom tidak perlu ditulis sendiri. Tetap tidak dibangun sekarang; dicatat sebagai jalur
   fallback bila tablet target gagal WebGL.
2. Dua kandidat yang disebut MIT ternyata **tanpa berkas lisensi** (`digital-twin-threejs`,
   `indoor-wayfinder`) — tidak boleh dipakai walau kode terlihat berguna.
3. Klaim "aset dapur" terkonfirmasi: tidak ada dapur komersial 6 zona berlisensi permisif;
   yang ada residensial (photoreal atau satu mesh 114k triangle). Kotak prosedural tetap jawaban.
4. Tidak ada perubahan kode dari ronde ini. `kitchen-3d.js` tetap seperti §3: three.js 0.187.0,
   label HTML hasil proyeksi manual, panel zona yang sudah ada. `CSS2DRenderer` tidak ditambahkan
   karena tidak memberi kemampuan baru di sini.
