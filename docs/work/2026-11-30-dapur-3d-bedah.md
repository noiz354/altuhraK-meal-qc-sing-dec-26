# Perbaikan bedah Dapur 3D (DESIGN.md warna + bracket + jam 3 zona) — 2026-11-30

Status: **Selesai** · Pemilik: agen
Terkait: `docs/design-system/DESIGN.md` §2.1 · `docs/FEATURE-FLAGS.md` (`kitchen3d`) · `docs/05-TRACEABILITY.md` F39

## 1. Tujuan

Perbaiki Dapur 3D Labs (`docs/inspiration/kitchen-3d.js`) secara bedah: samakan
warna zona + label dengan token DESIGN.md §2.1, kunci temuan no-emoji dengan
test, buat status 6 zona eksplisit, dan pasang jam realtime tiga zona waktu
Indonesia (WIB/WITA/WIT) di topbar prototipe seperti di mockup + 4 PWA —
tanpa mengubah API/loader Dapur 3D, tanpa file demo/test baru, tanpa CDN/import map.

## 2. Perubahan

### 2026-11-30 (awal): warna zona + label bracketed

| File | Perubahan |
|---|---|
| `docs/inspiration/kitchen-3d.js` | `TONE` hex lama (abu/amber/merah lama) menjadi token DESIGN.md: `ok/pass 0x34d399`, `warn 0xfbbf24`, `danger/alert 0xf87171`, `none 0x94a3b8`; label zona memakai `TONE_LABEL` bracketed `[OK]/[WARN]/[ALERT]`; `data-tone` di label; komentar atribusi pola OrbitControls/Raycaster |
| `docs/inspiration/styles.css` | `.k3d-label[data-tone=...]` berwarna DESIGN.md (`#34D399`, `#FBBF24`, `#F87171`, `#94A3B8`) |
| `kitchen-qc/tests/test_prototype_contracts.py` | `test_3d_module_contract` diperluas (token hex + tag bracketed + larangan path `three/examples/jsm` dan bare specifier `'three'`); test baru `test_3d_label_tone_css` |
| `docs/work/2026-11-30-dapur-3d-bedah.md` | Work log ini |

Tidak diubah: API `mount(root,{status,onZone,onClose})`, loader dynamic import,
vendor lokal (`three.module.js` + `OrbitControls.js` relative), flag `kitchen3d`
OFF default, toggle di `index.html` + `FLAG_DEFAULTS` di `app.js`.

### 2026-11-30 (lanjut): 3 tugas satu per satu

| # | File | Perubahan |
|---|---|---|
| 1 | `kitchen-qc/tests/test_prototype_contracts.py` | Test baru `test_3d_module_has_no_emoji`: tidak ada emoji di `kitchen-3d.js`, ikon wajib SVG (`<svg` + `use href`) |
| 2 | `docs/inspiration/app.js` | `K3D_STATUS` eksplisit keenam zona: `terima/simpan/prep/masak/plating: {tone:"none"}` (abu/simulasi), `kirim: {tone:"warn", text: DECISIONS.coldchain.meta}` (data demo). Test baru `test_inspiration_k3d_status_all_zones_explicit` |
| 3 | `docs/inspiration/index.html` | Jam realtime di topbar: `<div class="clock" id="clock">` dengan `#clock-time`, `#clock-date`, `#clock-tz` (pola yang sama dengan `mockup/index.html`) |
| 3 | `docs/inspiration/app.js` | Logika jam: `TZ_ZONES` (Asia/Jakarta+Asia/Pontianak→WIB, Asia/Makassar→WITA, Asia/Jayapura→WIT), `zoneLabel()` + fallback `getTimezoneOffset` UTC offset, `tickClock()` tiap detik dengan `Intl.DateTimeFormat("id-ID", ...)`. Test baru `test_inspiration_clock_three_timezones` |
| 3 | `docs/inspiration/styles.css` | Gaya `.clock`, `.clock-time` (mono tabular), `.clock-date`, `.clock-tz` (pill seperti `.mq-clock-tz` di `shell.js`) |

Tidak diubah: F39 tetap `FLAG` di `05-TRACEABILITY.md`; belum ada data QC nyata per zona.

## 3. Bukti

### Statis (sub-sesi pertama)

```bash
cd ~/wt-k3d2
node --check docs/inspiration/app.js        # lolos (setelah perbaiki komentar "*/" di string jam)
node --check docs/inspiration/kitchen-3d.js # lolos
timeout 120 python3 -m pytest kitchen-qc/tests/test_prototype_contracts.py -q
# 15 passed in 0.38s
timeout 60 python3 scripts/verify_docs.py --fast
# PASS: dokumen, link, spec, work log, traceability, flag, ikon, JS
```

### Runtime (sub-sesi chrome-devtools, 2026-11-30)

Server statis: `python3 -m http.server 8765 --directory docs/inspiration`
(url benar `http://127.0.0.1:8765/index.html`; `/docs/inspiration/` dari root
8765 adalah 404 — perangkap path yang hampir menyesatkan).

Hasil yang terverifikasi di Chrome via MCP chrome-devtools:

1. **Jam 3 zona waktu Indonesia terpasang & jalan.**
   `div.clock` render: `<time id="clock-time">12.43.22</time>`,
   `<span id="clock-date">Senin, 30 November 2026</span>`,
   `<span id="clock-tz">WIB</span>`, dengan `Intl.DateTimeFormat().resolvedOptions().timeZone`
   = `Asia/Jakarta` → `WIB` cocok dengan label yang ditampilkan.

2. **Bug nyata ditemukan & diperbaiki: zona `none` tampil `[WARN]`.**
   Label DOM: 5 zona `data-tone="none"` berteks `Penerimaan [WARN]` dst dengan
   warna abu `rgb(148,163,184)`, dan daftar tombol zona semuanya
   `· ada data`. Akar: `TONE_LABEL[toneKey]` undefined untuk `none`,
   sehingga fallback `|| "[WARN]"` selalu terpilih; tombol
   `· ada data` tampil untuk zona `none` karena `status[z.id]` adalah objek
   `{tone:"none"}` (truthy), bukan `null`.
   Perbaikan di `kitchen-3d.js`:
   `const tag = toneKey === "none" ? null : (TONE_LABEL[toneKey] || null);`
   (hapus fallback `"[WARN]"`). Setelah reload browser (cache-bypass `?v=2`):
   label: `Penerimaan`, `Penyimpanan`, `Persiapan`, `Masak`, `Plating`
   (tanpa tag, `data-tone="none"`, warna `#94A3B8`), `Pengiriman [WARN]`
   (`data-tone="warn"`, `rgb(251,191,36)`). Terverifikasi benar di DOM.

3. **Klik zona membuka panel (sheet 2D).**
   Klik tombol zona `Pengiriman` → sheet terbuka dengan
   `Zona dapur · simulasi`, `Pengiriman`, teks coldchain
   `Suhu 48 °C saat serah terima...`, pesan `Geometri fiktif...`,
   dan tombol `Buka catatan rantai dingin`. Sheet ditutup lagi dengan tombol
   `Tutup` — terverifikasi.

4. **OFF = 0 byte three.js terverifikasi.**
   `performance.getEntriesByType('resource')` sebelum membuka 3D:
   `three*` = 0, `kitchen-3d.js` = 0, total 27 resource (CSS, font, chart,
   gambar, skrip Kaspersky ekstensi). Setelah klik `Buka dapur 3D`:
   resource yang masuk persis 3: `kitchen-3d.js`,
   `assets/vendor/three.module.js`, `assets/vendor/three.core.js`.
   Server log (`http.server`) mengkonfirmasi: GET tiga file itu 200,
   tidak ada request lain terkait 3D. Setelah tutup (`[data-k3d-close]`),
   `k3d.hidden=true`, `children=0`, `canvas=0` (GPU dibebaskan via
   `setAnimationLoop(null)` + `forceContextLoss`).

5. **Screenshot diambil** (bukan klaim tanpa bukti; file nyata):
   `docs/inspiration/screenshots/k3d-flag-on.png` (2561×1398, 169 KB)
   dan `docs/inspiration/screenshots/k3d-flag-off.png` (184 KB).
   Lihat §6 untuk daftar file yang belum disertakan.

Setelah fix logika tag, `node --check docs/inspiration/kitchen-3d.js` lolos dan
`pytest kitchen-qc/tests/test_prototype_contracts.py -q` tetap 15 passed
(test diperluas: larangan fallback `"[WARN]"`, keharusan
`toneKey === "none" ? null` di `test_3d_module_contract`).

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
- Jam prototipe mengikuti pola yang sama dengan mockup + 4 PWA
  (`frontend/*/src/shell.js`, `mockup/app.js`): waktu perangkat + singkatan
  WIB/WITA/WIT dari zona IANA perangkat, fallback UTC offset. Sept 2026:
  `Asia/Pontianak` tetap WIB (Kalimantan Barat); `Asia/Makassar` WITA;
  `Asia/Jayapura` WIT. Tidak ada pemetaan wilayah manual.
- `K3D_STATUS` lima zona eksplisit `none` agar audit zona tidak bergantung
  pada absennya kunci di objek.

## 5. Open question

- `Q-k3d-1` — Apakah zona selain Pengiriman boleh diberi status nyata dari data
  batch/API, atau tetap simulasi? Dampak: badge `[OK]/[WARN]/[ALERT]` per zona
  adalah data fiktif sampai ada sumbernya; jangan klaim sebagai data QC.
  Pemilik produk yang memutuskan.

## 6. Yang dilewati (wajib bila ada)

- Screenshot demo flag ON + bukti DevTools "OFF = 0 byte": **sudah diambil**
  di §3 (sub-sesi chrome-devtools). File tersimpan di
  `docs/inspiration/screenshots/k3d-flag-on.png` dan
  `docs/inspiration/screenshots/k3d-flag-off.png`, bukan di work log.
  Dampak: tidak ada lagi klaim tanpa bukti; kedua screenshot adalah artefak
  nyata hasil tangkapan Chrome via MCP.
- Bukan simulasi: tidak ada; semua perubahan §2 terverifikasi di §3.

## 7. Next step

- [x] Screenshot + bukti DevTools OFF=0 byte: diambil via chrome-devtools (§3).
- [ ] Putuskan Q-k3d-1; bila ya, sambungkan `K3D_STATUS` ke sumber data batch.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F39 Dapur 3D Labs (flag `kitchen3d`) | `test_prototype_contracts.py::test_3d_module_contract` | Kontrak mount/cleanup pecah: GPU merender terus setelah tutup, atau mapper tone hilang sehingga zona salah warna/label |
| F39 Dapur 3D Labs (flag `kitchen3d`) | `test_prototype_contracts.py::test_3d_label_tone_css` | Label zona tidak berwarna DESIGN.md: operator tidak bisa bedakan `[OK]`/`[ALERT]` sekilas |
| F39 Dapur 3D Labs (flag `kitchen3d`) | `test_prototype_contracts.py::test_3d_module_has_no_emoji` | Emoji masuk ke UI prototipe (standar repo: SVG saja); inkonsisten dengan 4 PWA |
| F39 Dapur 3D Labs (flag `kitchen3d`) | `test_prototype_contracts.py::test_inspiration_k3d_status_all_zones_explicit` | Zona hilang dari `K3D_STATUS`: status zona ambigu, tidak jelas simulasi atau data |
| Jam prototipe (3 zona Indonesia) | `test_prototype_contracts.py::test_inspiration_clock_three_timezones` | Jam hilang/salah zona: operator di Papua (`Asia/Jayapura`) membaca waktu WIB |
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
