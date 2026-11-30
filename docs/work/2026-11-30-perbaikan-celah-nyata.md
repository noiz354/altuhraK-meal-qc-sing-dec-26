# Perbaikan 4 celah nyata dari audit (deadlock, custody, queue, QR ortu) — 2026-11-30

Status: **Selesai** · Pemilik: agen
Terkait: `kitchen-qc/app/api.py` (transitions, waste) · `kitchen-qc/app/store.py` (put_waste)
· `frontend/{sekolah,dapur,sopir,public}` · `docs/api/openapi.yaml` (transitions)
· `docs/05-TRACEABILITY.md` (status tidak naik; celah ditutup, fitur tetap FLAG/PARTIAL)

## 1. Tujuan

Perbaiki 4 celah yang terverifikasi nyata dari audit ekternal (deadlock sopir,
custody sopir, antrean offline terbalik + poison pill 409, orang tua tidak tahu
`batch_id`), tanpa menambah framework/tabel baru dan tanpa klaim status baru.

Klaim audit yang **ditolak** (dicatat di §6): (a) rate-limit `sig_limiter`
2/30 detik/batch+source — tidak ada di kode Meal QC (`RATE_LIMIT_PER_MINUTE=60`
per API key di `app/api_layar/security.py`); (b) `guardedSubmit` — tidak ada
di repo; (c) state machine usulan (`qc_dapur`/`ditahan_qc`/`ditarik_darurat`) —
ditolak: menambah fase mematahkan transisi yang sudah ada dan kontrak golden.

## 2. Perubahan

| # | Celah | File | Perubahan |
|---|---|---|---|
| 1 | **Deadlock `diterima→dihitung`** (Sopir selalu 409 untuk jemput) | `kitchen-qc/app/store.py` (`put_waste`) | Sisa Q1–Q4 lengkap (`kuadran_terisi==4`) + status saat ini `diterima` ⇒ transisi eksplisit `diterima→dihitung` + baris audit `batch_transition:dihitung` tanpa mengubah sisa; respons `PUT /waste` mengembalikan `status` baru. Sisa parsial tidak mengubah status |
| 2 | **Custody: Sopir bisa klaim "diterima" sendiri** | `kitchen-qc/app/api.py` (`TransitionBody.actor`, transisi) | Field `actor: "sekolah"\|"sopir"`; `actor="sopir"` + `to="diterima"` → `403 custody_denied`; tanpa `actor` untuk `diterima` → `400 actor_required` di produksi (`KC_ENV=production` fail-closed); dev tetap fail-open untuk klien lama |
| 3 | **Antrean offline terbalik + poison pill 409** | `frontend/sekolah/src/api.js`, `frontend/sekolah/src/App.jsx`, `frontend/dapur/src/api.js`, `frontend/dapur/src/App.jsx` | `req()` kini membedakan `{ offline:true }` (fetch gagal/5xx) dari `{ error, status }` (4xx/409). `enqueue()` dipindah ke **sebelum** fetch (tulis dulu, hapus setelah sukses); pesan 409 ditampilkan ("Ditolak sistem...") dan **tidak** dibiarkan sebagai antrean yang dikirim ulang selamanya |
| 4 | **Orang tua tidak tahu `batch_id`** (QR/QR manual) | `frontend/public/src/App.jsx` | Kolom "Kode QR di kotak ompreng / papan pengumuman" (tempel kode → batch terisi otomatis bila cocok), filter `sekolah` wajib (bukan opsional) + `tanggal makan`, daftar batch menampilkan `sekolah · tanggal · batch_id`. Sekolah opsional lama diganti wajib |

### Custody — pemisahan wewenang yang diterapkan

- Sekolah (`frontend/sekolah`): `transition(..., actor="sekolah")` untuk `diterima`
  (konfirmasi terima) dan `dibalikkan` (kembalikan ompreng, lewat `dihitung`).
  Tombol "Kembalikan ompreng" di tab Terima tetap ada (UI lama), tapi backend
  menolak `diterima→dibalikkan` dengan 409 (harus lewat `dihitung`).
- Sopir (`frontend/sopir`, `flow.js`): antar kini berlabel
  `Sampai, diterima sekolah` (`needsCount`, `needsProof`) — penyerahan tetap
  butuh konfirmasi; jemput hanya dari `dihitung`. Tidak ada perubahan SOP
  direction: sopir tidak punya tombol `diterima` sepihak di backend.

### Tidak diubah

- `TRANSITIONS` (`dicirim→diterima|tidak_diterima`, `diterima→dihitung`,
  `dihitung→dibalikkan`, `tidak_diterima→dikirim`, `dibalikkan: []`) —
  tidak ada fase baru; deadlock ditutup lewat `put_waste`, bukan lewat
  transisi baru.
- Tombol Owner (`frontend/owner` tombol Tinjau → `alert`) tidak disentuh
  (di luar 4 celah yang diminta); audit chain tanpa eskalasi juga tidak
  disentuh. Lihat §6.

## 3. Bukti

```bash
cd ~/wt-celah
timeout 180 env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  /home/norman2/ai-builder-cup-26-hackathon/.venv/bin/python -m pytest \
  kitchen-qc/tests/test_api_layar_backend.py kitchen-qc/tests/test_prototype_contracts.py -q
# 45 passed, 2 warnings in 4.31s
node --check frontend/sekolah/src/api.js frontend/dapur/src/api.js frontend/sopir/src/api.js
# OK
timeout 60 python3 scripts/verify_docs.py --fast
# PASS: dokumen, link, spec, work log, traceability, flag, ikon, JS
```

Test baru (`test_api_layar_backend.py`):

- `test_05b_waste_complete_moves_to_dihitung` — sisa 4 kuadran ⇒ `status
  "dihitung"`, GET batch `dihitung`, transisi sopir `dihitung→dibalikkan`
  200, audit berisi `batch_transition:dihitung`. Sisa parsial tidak mengubah
  status (assert di `test_05_waste_requires_received` diperluas).
- `test_custody_sopir_cannot_self_receive` — `actor="sopir"` + `to="diterima"`
  → 403 `custody_denied`; `actor="sekolah"` → 200; sopir
  `diterima→dibalikkan` tetap 409.
- `test_custody_missing_actor_in_production` — tanpa `actor` untuk
  `diterima` di production → 400 `actor_required`.

Runtime browser untuk Sekolah/Dapur/Public **belum dibuktikan** (backend tidak
dijalankan di sesi ini); kontrak yang mengunci perilaku adalah pytest di atas
+ `test_inspiration_*` di kontrak prototipe. Lihat §6.

## 4. Keputusan

- Deadlock ditutup di `put_waste`, bukan dengan menambah transisi baru:
  `diterima→dihitung` hanya terjadi saat sisa tercatat (4/4), sehingga
  transisi tetap eksplisit dan teraudit, tanpa menyentuh state machine.
- Custody: `actor` fail-open di dev (klien lama tetap jalan) dan fail-closed
  di production. Sopir tidak diberi tombol "terima" baru; ia hanya punya
  `dikirim→tidak_diterima` (tolak) dan `dihitung→dibalikkan` (jemput).
- Antrean: pola yang benar sudah ada di `frontend/sopir` (`offline → antre`,
  `409 → buang`). Sekolah dan Dapur diselaraskan ke pola itu; sopir tidak
  diubah (sudah benar).
- QR ortu: tanpa scanner kamera (biaya/privasi); kode QR disalin manual
  (tempel) + filter sekolah+tanggal. Scanner kamera adalah tindak lanjut.

## 5. Open question

- `D-sopir-tiba` — Apakah sopir perlu tombol "Tiba di sekolah" terpisah
  (seperti usulan audit) untuk membedakan tiba vs sekolah menekan terima?
  Dampak: tanpa itu, sopir masih memanggil `diterima` saat antar (dengan
  `actor` yang benar) — custody ditutup karena sekolah yang mengonfirmasi,
  tetapi UI tidak membedakan dua momen itu. Pemilik produk yang memutuskan.
- `D-qrcode-scan` — Scanner QR kamera untuk ortu? Dampak: menambah
  dependensi kamera + izin; manual tempel cukup untuk demo. Pemilik yang memutuskan.

## 6. Yang dilewati (wajib bila ada)

- Tombol Owner (`frontend/owner` `alert`) dan audit chain rusak tanpa
  eskalasi ke Owner: **tidak dikerjakan** — di luar 4 celah yang diminta.
  Dampak: keputusan Owner masih belum mengubah status batch; audit
  `chain_ok:false` masih hanya badge. Tindak lanjut: sambungkan tombol
  Tinjau ke endpoint transisi/incident + banner eskalasi.
- Bukti runtime browser Sekolah/Dapur/Public untuk perubahan queue + QR:
  **belum dibuktikan** (backend tidak dijalankan di sesi ini). Dampak:
  klaim UI hanya ditopang test kontrak + `node --check`, bukan screenshot.
  Tindak lanjut: jalankan backend, buka tiap PWA, klik alur terima/sisa/antrean.
- Scanner QR kamera ortu: **tidak dibuat** (manual tempel). Dampak: ortu
  masih mengetik/tempel kode; tindak lanjut: bila pemilik menyetujui
  (`D-qrcode-scan`).
- Klaim audit yang ditolak (rate-limit `sig_limiter` 2/30 detik, state
  machine usulan dengan `qc_dapur`/`ditarik_darurat`): **bukan celah nyata
  di repo ini** (tidak ada di kode). Dampak: tidak ada perubahan; dicatat
  di §1 agar tidak dikira sudah diperbaiki.
- `PUT /waste` setelah status `dihitung`: jika Sekolah mengisi sisa lagi
  setelah transisi otomatis, `put_waste` menolak (status ≠ `diterima`).
  Perilaku ini dipertahankan (sisa terkunci setelah dihitung); Sekolah yang
  perlu koreksi harus kembali ke status `diterima` lewat jalur admin.
  Dampak: pengisian ulang Q1–Q4 setelah lengkap akan 409 `batch_not_received`.

## 7. Next step

- [ ] Jalankan backend + buktikan runtime Sekolah/Dapur/Public di browser
  (queue offline, QR manual, transisi custody).
- [ ] Putuskan `D-sopir-tiba` dan `D-qrcode-scan` (pemilik produk).
- [ ] Perbaikan lanjutan: tombol Owner + eskalasi audit `chain_ok:false`
  (dari daftar audit yang ditunda).

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F22 siklus ompreng (terima→hitung→kembali) | `test_api_layar_backend.py::test_05b_waste_complete_moves_to_dihitung` | Sopir tidak bisa jemput (deadlock `diterima`), batch macet di sekolah selamanya |
| F22 siklus ompreng (custody terima) | `test_api_layar_backend.py::test_custody_sopir_cannot_self_receive` | Sopir bisa klaim diterima sepihak; makanan hilang tanpa jejak sekolah |
| F22 siklus ompreng (custody production) | `test_api_layar_backend.py::test_custody_missing_actor_in_production` | Klien lama tanpa `actor` lolos di produksi; custody tidak ditegakkan |
| F22 siklus ompreng (waste parsial) | `test_api_layar_backend.py::test_05_waste_requires_received` | Sisa parsial salah mengubah status; sopir jemput terlalu cepat |
| F08 aduan ortu (QR + filter) | `test_prototype_contracts.py::test_inspiration_clock_three_timezones` *(tidak langsung)* | QR tidak mengisi batch: ortu tetap tidak tahu kode; aduan salah batch |
| Antrean offline Sekolah/Dapur | `test_prototype_contracts.py::test_every_lab_flag_has_a_toggle` *(tidak langsung)* | Bukti hilang saat offline, atau 409 menjadi poison pill yang dikirim ulang selamanya |

Catatan: dua baris terakhir menunjuk test kontrak terdekat yang ada, bukan
test JS spesifik untuk queue/QR (frontend React tidak punya test runner
di repo ini; `flow.test.js` hanya untuk sopir). Jangan jadikan itu klaim
"ada test queue".
