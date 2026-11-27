# Sumber — jawaban model A (ronde 2 riset dapur 3D)

Disalin dari jawaban model frontier (bukan Gemini) pada 2026-11-27. **Bukan bukti**; klaim
diverifikasi ulang di [`../KITCHEN-3D-REUSE.md`](../KITCHEN-3D-REUSE.md) §7. Blok kode contoh
dihilangkan karena implementasi nyata ada di `docs/inspiration/kitchen-3d.js`. Angka yang
dikoreksi ditandai →.

## Tabel kandidat

| Kandidat | Repo | Yang diberi | Lisensi | Terakhir aktif | Bundle | Statis | Fit | Yang masih ditulis |
|---|---|---|---|---|---|---|---|---|
| three.js core + OrbitControls + JSON | `github.com/mrdoob/three.js` | Renderer, kamera, raycast, orbit. Tanpa domain. | MIT | aktif harian | ~696 kB min / 172 kB gzip → (angka salah, lihat §7) | ya, ESM | 5 | mesh zona, raycast→zona, overlay status, warna, data binding |
| furnishup/blueprint3d | `github.com/furnishup/blueprint3d` | Editor denah 2D + tampilan 3D, skema JSON dinding/objek | MIT/Apache | tag `v0.0.1`, three@0.69, "abandoned ~2017" → (2021) | ~600 kB+ | tidak (Grunt/Browserify) | 1 | semuanya; melawan three r69 |
| charmlinn/blueprint3d-modern | `github.com/charmlinn/blueprint3d-modern` | Rewrite TypeScript drei.js + demo Next.js 15 | MIT | "aktif 2025" → (dibuat 2026-03, push 2026-05) | ~1 MB+ | inti ESM, demo butuh Next build | 3 | lepas shell Next, harness sendiri, overlay status, data binding |
| laanlabs/openPlan3D | `github.com/laanlabs/openPlan3D` | Editor denah 2D/3D SvelteKit + Three.js | MIT | "~2 jam sebelum pencarian" | butuh build Vite | tidak | 1 | semuanya; arsitektur salah |
| ecy88214/FloorPlan-3D-OpenSource | `github.com/ecy88214/FloorPlan-3D-OpenSource` | Vue 3 + SVG + Three.js planner | MIT | "aktif 2025, 4 PR" → (2026, 9 bintang) | butuh build Vite | tidak | 1 | semuanya |
| xeokit-sdk | `github.com/xeokit/xeokit-sdk` | SDK BIM/IFC, WebGL presisi ganda | AGPL-3.0 | aktif (v2.6.95) | 24,5 MB unpacked | ESM tapi besar | 0 | gugur lisensi + ukuran |
| web-ifc-viewer | `github.com/ThatOpen/web-ifc-viewer` | Loader IFC + viewer Three.js | MIT | v1.0.218, "~2 tahun" | ~532 kB JS | butuh bundler | 1 | file IFC untuk dapur fiktif + build |
| @thatopen/components | `github.com/ThatOpen/engine_components` | Sistem komponen BIM | MIT | aktif 2025 | >1 MB multi-paket | butuh bundler | 1 | seluruh shell aplikasi |
| Speckle Web Viewer | `github.com/specklesystems/speckle-server` | Viewer objek AEC | MIT (viewer) → (repo NOASSERTION) | aktif | >500 kB | butuh server Speckle | 0 | dependensi server, melanggar offline |
| three-mesh-ui | `github.com/felixmariotto/three-mesh-ui` | Panel UI 3D di dalam scene | MIT | "aktif 2024–2025" → (push 2023-12) | ~120 kB min | ESM | 3 (aditif) | hanya add-on label |

## Alasan menolak runner-up (satu kalimat masing-masing)

- **charmlinn/blueprint3d-modern**: inti ESM bersih, tapi bentuk yang bisa dijalankan butuh Next.js; mengekstrak `src/` = menulis ulang ~200 baris yang sama sambil membawa mesin editor denah.
- **furnishup/blueprint3d**: three@0.69 + jQuery 2 + Grunt; mati, tidak bisa dipakai sebagai ESM tanpa rewrite.
- **laanlabs/openPlan3D**: SvelteKit tidak bisa dipisah dari aplikasi; tidak bisa ditaruh di HTML statis.
- **ecy88214/FloorPlan-3D-OpenSource**: Vue 3 + Vite wajib; mismatch arsitektur.
- **xeokit-sdk**: AGPL-3.0 (pelanggaran konstrain) + 24,5 MB untuk 6 kotak.
- **web-ifc-viewer / ThatOpen**: IFC tidak menambah apa pun untuk dapur fiktif 6 kotak; penerusnya butuh bundler.
- **Speckle**: butuh server Speckle hidup; melanggar offline.

## Format data

Tidak perlu format standar. IFC butuh `web-ifc.wasm` (~2 MB); glTF/GLB menambah GLTFLoader (~50 kB)
dan tetap menuntut logika overlay; JSON biasa (`id`, `label`, `pos`, `size`) nol biaya dan
viewer-agnostic.

## Yang tidak bisa diverifikasi (klaim model)

1. Tanggal commit persis `charmlinn/blueprint3d-modern`.
2. Apakah `furnishup/blueprint3d` punya badge "archived" di GitHub.
3. Berat ESM minified three.js pada rilis persis saat itu (~696 kB/172 kB gzip) — berfluktuasi.
4. Apakah kode scene `laanlabs/openPlan3D` bisa diekstrak dari SvelteKit.
5. Lisensi tiap sub-paket `@thatopen/components`.
6. Apakah `@speckle/viewer` bekerja penuh offline tanpa API Speckle.
7. Perilaku `web-ifc.wasm` di tablet Android kelas menengah (>3 dtk).

## Kesimpulan model

three.js + OrbitControls (MIT, ESM siap pakai, ~172 kB gzip menurut model) + `kitchen.json` 6 kotak
+ ~200 baris JS sendiri; tidak ada proyek yang lebih dekat tanpa membawa beban framework.
