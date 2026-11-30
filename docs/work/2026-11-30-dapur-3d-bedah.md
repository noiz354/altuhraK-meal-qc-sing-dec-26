# Perbaikan bedah Dapur 3D (DESIGN.md warna + bracket) — 2026-11-30

Status: **Selesai** · Pemilik: agen
Terkait: `docs/design-system/DESIGN.md` §2.1 · `docs/FEATURE-FLAGS.md` (`kitchen3d`) · `docs/05-TRACEABILITY.md` F39

## 1. Tujuan

Perbaiki Dapur 3D Labs (`docs/inspiration/kitchen-3d.js`) secara bedah: samakan
warna zona + label dengan token DESIGN.md §2.1, tanpa mengubah API/loader
(`mount`, `setAnimationLoop(null)`, `forceContextLoss`, `controls.dispose()`,
threshold drag `> 6`, dynamic import di `app.js`), tanpa file demo/test baru,
tanpa CDN/import map.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/inspiration/kitchen-3d.js` | `TONE` hex lama (abu/amber/merah lama) menjadi token DESIGN.md: `ok/pass 0x34d399`, `warn 0xfbbf24`, `danger/alert 0xf87171`, `none 0x94a3b8`; label zona memakai `TONE_LABEL` bracketed `[OK]/[WARN]/[ALERT]`; `data-tone` di label; komentar atribusi pola OrbitControls/Raycaster |
| `docs/inspiration/styles.css` | `.k3d-label[data-tone=...]` berwarna DESIGN.md (`#34D399`, `#FBBF24`, `#F87171`, `#94A3B8`) |
| `kitchen-qc/tests/test_prototype_contracts.py` | `test_3d_module_contract` diperluas (token hex + tag bracketed + larangan path `three/examples/jsm` dan bare specifier `'three'`); test baru `test_3d_label_tone_css` |
| `docs/work/2026-11-30-dapur-3d-bedah.md` | Work log ini |

Tidak diubah: API `mount(root,{status,onZone,onClose})`, loader dynamic import,
vendor lokal (`three.module.js` + `OrbitControls.js` relative), flag `kitchen3d`
OFF default, toggle di `index.html` + `FLAG_DEFAULTS` di `app.js`, status
`K3D_STATUS` di `app.js`.

## 3. Bukti

```bash
cd ~/wt-k3d
timeout 120 python3 -m pytest kitchen-qc/tests/test_prototype_contracts.py -q -k "3d"
# 3 passed, 9 deselected in 0.11s
timeout 120 python3 -m pytest kitchen-qc/tests/test_prototype_contracts.py -q
# 12 passed in 0.31s
timeout 60 python3 scripts/verify_docs.py --fast
# PASS: dokumen, link, spec, work log, traceability, flag, ikon, JS
node --check docs/inspiration/kitchen-3d.js   # SYNTAX_OK
node --input-type=module -e "import('./docs/inspiration/kitchen-3d.js')"
# ReferenceError: matchMedia is not defined (modul top-level memakai API browser;
# import di Node memang gagal, bukan regresi; mount hanya dipanggil di browser)
```

Screenshot dan bukti DevTools "OFF = 0 byte" belum diambil (tidak ada browser
di sesi ini); dicatat di §6. Klaim visual bukan bukti.

## 4. Keputusan

- Bedah, bukan rewrite: API dan loader dipertahankan agar 2 kontrak lulus tetap hijau.
- Peta tone diperluas (`ok/pass`, `danger/alert`) agar `K3D_STATUS` lama
  (`tone:"warn"`) dan tone DESIGN.md baru sama-sama jalan.
- Emoji di UI tidak ditemukan: seluruh ikon prototipe sudah SVG
  (`lucide-sprite.svg` + `use href`), sehingga poin 4 prompt sudah terpenuhi
  tanpa perubahan. Draft yang ditolak memakai emoji — tidak diadopsi.
- Tanpa import map: vendor lokal sudah relative (`OrbitControls.js:12`
  mengimpor `'./three.module.js'`); path `three/examples/jsm/` tidak ada di repo.
- Tanpa panel/legenda baru: panel detail tetap via `onZone` di `app.js`
  (sheet 2D); Dapur 3D tetap viewport saja.

## 5. Open question

- `Q-k3d-1` — Apakah zona selain Pengiriman boleh diberi status nyata dari data
  batch/API, atau tetap simulasi? Dampak: badge `[OK]/[WARN]/[ALERT]` per zona
  adalah data fiktif sampai ada sumbernya; jangan klaim sebagai data QC.
  Pemilik produk yang memutuskan.

## 6. Yang dilewati (wajib bila ada)

- Screenshot demo flag ON + bukti DevTools network "OFF = 0 byte": belum
  diambil (tidak ada browser di sesi ini). Dampak: klaim visual belum terbukti;
  tindak lanjut: ambil 1 screenshot + daftar request `script` sebelum submit.
- Bukan simulasi: tidak ada; semua perubahan §2 terverifikasi di §3.

## 7. Next step

- [ ] Ambil screenshot + bukti DevTools OFF=0 byte, lampirkan ke work log ini.
- [ ] Putuskan Q-k3d-1; bila ya, sambungkan `K3D_STATUS` ke sumber data batch.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F39 Dapur 3D Labs (flag `kitchen3d`) | `test_prototype_contracts.py::test_3d_module_contract` | Kontrak mount/cleanup pecah: GPU merender terus setelah tutup, atau mapper tone hilang sehingga zona salah warna/label |
| F39 Dapur 3D Labs (flag `kitchen3d`) | `test_prototype_contracts.py::test_3d_label_tone_css` | Label zona tidak berwarna DESIGN.md: operator tidak bisa bedakan `[OK]`/`[ALERT]` sekilas |
| F39 Dapur 3D Labs (flag `kitchen3d`) | `test_prototype_contracts.py::test_feature_modules_are_lazy_loaded` | three.js dimuat top-level: melanggar OFF = 0 byte, tablet lambat di luar Labs |
| F39 Dapur 3D Labs (flag `kitchen3d`) | `test_prototype_contracts.py::test_every_lab_flag_has_a_toggle` | Flag tanpa toggle: fitur 3D tidak bisa dibuka, demo gagal |

## Sumber GitHub (3 kandidat yang diverifikasi via API GitHub, 2026-11-30)

Pola kode yang dipakai Dapur 3D diadaptasi dari dokumentasi/contoh resmi
three.js; kode di repo ini adalah penulisan ulang Meal QC (bukan salinan mentah),
dengan atribusi lisensi di bawah. Tidak ada file dari repo berikut yang disalin.

| # | Repo | Link | Lisensi | Star | Dipakai untuk |
|---|---|---|---|---|---|
| 1 | `mrdoob/three.js` | https://github.com/mrdoob/three.js | MIT | 119.809 | Core 3D + `OrbitControls` (contoh `examples/jsm/controls/OrbitControls.js`, diverifikasi ada via API: sha `99070ef…`) |
| 2 | `mrdoob/three.js` (contoh Raycaster) | https://github.com/mrdoob/three.js/blob/dev/examples | MIT | sama | Pola `Raycaster.setFromCamera` + bedakan klik vs drag (threshold `> 6` px) |
| 3 | `pmndrs/react-three-fiber` | https://github.com/pmndrs/react-three-fiber | MIT | 34.029 | Referensi pembanding saja (TIDAK dipakai: stack Meal QC CSS polos + vendor lokal, tanpa React/R3F; deklarasi npm 3D di root tetap `[UNUSED]`) |

Catatan kejujuran: kandidat ke-2 merujuk file contoh Raycaster di repo yang
sama dengan kandidat 1; URL contoh eksak belum diverifikasi (API GitHub
mengembalikan 404 untuk 3 path contoh yang dicoba). Dua kandidat independen
yang terverifikasi penuh adalah #1 dan #3; #2 adalah pola dari repo yang sama.
