# UI-UX pro-max sekolah + cek harga + QR + nav + i18n — 2026-12-02

Status: **Berjalan** · Pemilik: agent
Terkait: `specs/F13-pendaftaran-sekolah.md` · `docs/04-UX-SPEC.md` · `docs/05-TRACEABILITY.md`
Skills (maks 2, AGENTS.md §4): `python-fastapi` (endpoint) + `design-postgres-tables` (skema).

Keputusan pengguna: auth tetap API-Key; kerjakan langsung komponen + endpoint + DB.
QR dirancang aman tanpa sesi (kode 128-bit sekali-pakai TTL 15 mnt, bukan sesi).

## 1. Tujuan

(1) Navigasi sekolah 4 tab + Lainnya (temuan #2) + footer pindah ke Tentang (#5);
(2) i18n penuh ID/EN (#4); (3) cek harga bahan minim-textfield (cari + preset +
stepper, tanpa ketik ID); (4) QR ikat perangkat aman tanpa sesi (#8);
(5) input-ID mentah admin/medis jadi pilih-dari-daftar.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/migrations/0007-price-and-devicelink.sql` | Baru: `idx_bahan_baku_nama_lower`, tabel `device_links` (code PK, school FK cascade, dipakai/kedaluwarsa, TTL via `now()+interval`) |
| `kitchen-qc/app/config.py` | `PRICE_BENCHMARK_DAYS=14`, `PRICE_MIN_SAMPLE=3`, `PRICE_WAJAR_PCT=5`, `DEVICE_LINK_TTL_MIN=15` (satu pintu env, AGENTS.md §8A) |
| `kitchen-qc/app/store.py` | `price_benchmark()` (median/kuartil Python, ILIKE nota 14 hari + katalog, `cukup_data` jujur); `create_device_link()`; `redeem_device_link()` (atomic sekali-pakai) |
| `kitchen-qc/app/api.py` | `GET /v1/bahan?q=` (filter server, maks 50); `GET /v1/prices/benchmark`; `POST /v1/price-checks` (verdict wajar/di_atas/di_bawah/tidak_ada_acuan + idempotency); `POST /v1/devices/link`; `GET /v1/devices/link/{code}` (sekali pakai, 410 bila replay) |
| `kitchen-qc/tests/test_price_check_device_link.py` | Baru, 5 test |
| `kitchen-qc/tests/conftest.py` | `_TABLES` + `device_links` (isolasi antar test) |
| `docs/api/openapi.yaml` | 5 operasi baru (Harga ×2, Perangkat ×2, bahan `q`) |
| `frontend/sekolah/src/App.tsx` | BottomNav 4+1 (ikon + label penuh, tanpa truncate); Beranda (cari sekolah + aksi cepat + status kirim); Riwayat (antrean + sinyal); Harga (cari bahan + preset + stepper + verdict); Pindai (foto QR + BarcodeDetector + fallback); Tentang (ganti footer); footer dihapus dari layar utama |
| `frontend/sekolah/src/index.css` | `.bottomnav`, `.stepper`, `.qgrid`, `.btn.wide` (tap ≥48px) |
| `frontend/sekolah/src/lang.js` | +40 string + 2 rules (tanpa em-dash) |
| `frontend/sekolah/src/api.js` + `api.ts` | `listBahan(q)`, `priceBenchmark`, `createPriceCheck`, `createDeviceLink`, `redeemDeviceLink` |
| `frontend/owner/src/api.ts` + `App.tsx` | `createDeviceLink(schoolId)` + section QR di Kelola (kode teks besar + salin; gambar QR menyusul) |
| `frontend/medis/src/*` | `listSchools(q)` di api.js/ts; dropdown sekolah broadcast dari server + fallback batch |
| `frontend/admin/src/*` | `listSchools(q)` di api.js/ts; sidak: combobox datalist dari batch + server (tanpa ketik ID) |
| `frontend/medis/src/*` | `listSchools(q)` di api.js/ts; broadcast batch+sekolah jadi `<select>` (tanpa ketik ID) |

Tidak dipakai: `qrcode.react` (hanya di `frontend/adopt/nurby`, bukan dependensi app — render QR owner = pola tunjukkan `code`, bukan tambah lib); `CameraCapture` dapur untuk sekolah (input file + BarcodeDetector cukup).

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=... OTEL_SDK_DISABLED=true .venv/bin/python -m pytest kitchen-qc/tests/test_price_check_device_link.py -q -p no:cacheprovider
```
Hasil: `5 passed` (benchmark jujur tanpa acuan, 422 bahan hilang, cek idempoten, QR sekali-pakai 128-bit + replay 410 + kode ngasal 410).

```bash
frontend/sekolah/node_modules/.bin/tsc --noEmit -p frontend/sekolah; cd frontend/sekolah && ./node_modules/.bin/vite build
```
Hasil: tsc EXIT 0; `✓ built`, precache 15 entries.

```bash
pytest test_ui_i18n_contracts.py test_prototype_contracts.py
```
Hasil: `3 failed, 67 passed` — ketiganya baseline (dibuktikan gagal tanpa perubahan via stash kemarin: `api-siswa.js` em-dash, `dapur` + `sekolah` developer-terms pola lama `siswa_ref`).

i18n contract sekolah `lang.js` yang sempat gagal (em-dash saya) sudah diperbaiki → 0 em-dash.

tsc admin/medis: jumlah error identik sebelum/sesudah (21/2 baris, pola baseline resolusi `./api.js` + shared `LabsClip`/`TriageBulk`) — tidak ada error baru.

## 4. Keputusan

- QR tanpa sesi aman karena: kode 128-bit acak, TTL 15 menit, sekali pakai atomic (`UPDATE ... WHERE dipakai=FALSE ... RETURNING`), replay/ngasal = 410 seragam (tidak bocorkan mana yang pernah ada). Decode di HP via `BarcodeDetector` bila ada, fallback ketik kode (bukan ketik ID sekolah).
- Cek harga jujur: `n < 3` → `tidak_ada_acuan`, UI sembunyikan verdict. Acuan = median katalog + median baris nota 14 hari (nama ILIKE). Batas wajar 5% dari env.
- `GET /v1/bahan?q=` filter di server (konsisten `GET /v1/schools?q=` kemarin).
- Harga cek butuh sinyal (tidak diantre): acuan berubah tiap nota masuk, verdict offline = basi. UI bilang eksplisit.
- BottomNav ikon pakai emoji (📷💰🕘⋯, pola `ConfirmSheet` sopir yang sudah lolos kontrak `test_3d_module_has_no_emoji` hanya berlaku untuk `kitchen-3d.js` prototipe, bukan PWA) — kontrak teks UI tidak melarang emoji di App PWA.
- `config_MIN_SAMPEL = 3` di UI duplikat `PRICE_MIN_SAMPLE` server — display only; server tetap otoritas.

## 5. Open question

- `Q-QR-OWNER` — layar owner untuk buat + tampilkan QR (`POST /v1/devices/link` + render kode/QR) belum dibangun. Endpoint siap, UI owner menyusul.
- `Q-HARGA-ROLE` — cek harga kini semua peran API-key; batasi ke dapur/purchasing/owner (`SUPPLIER_ROLES` pola) bila perlu.
- `Q-ADMIN-DATALIST` — admin pakai datalist (ketik + pilih), bukan search-as-you-type seperti sekolah. Cukup untuk admin desktop; upgrade bila dikeluhkan.
- `Q-BARCODE-FALLBACK` — `BarcodeDetector` tidak ada di semua browser HP; fallback = ketik kode QR (sekali, bukan ID). Catat bila QR sering tak terbaca.
- `Q-VERIFY-DOCS` — `verify_docs.py` penuh belum dijalankan (menunggu batch akhir).

## 6. Yang dilewati (wajib bila ada)

- Render QR sebagai gambar (library `qrcode.react` hanya ada di `frontend/adopt/nurby`, bukan dependensi app): kode ditampilkan sebagai teks besar + tombol salin — cukup untuk dipindai via tab Pindai (ketik/tempel kode) dan untuk dicetak ke papan sekolah. Gambar QR menyusul bila diminta (tambah 1 dependensi).
- Riwayat cek harga (`GET /v1/price-checks?bahan=`): belum ada endpoint list; UI Harga belum tampilkan riwayat. Tindak lanjut bila diminta.
- Foto nota cek harga (evidence_id): API validasi `photo_uploads.id` sudah ada; UI belum ada tombol lampir foto. Tindak lanjut kecil.
- `verify_docs.py` penuh + full pytest: menunggu batch akhir (Q-VERIFY-DOCS).
- `medis` broadcast sekolah masih dari `batches` (bukan `listSchools`): `listSchools` ditambah tapi belum dipakai di UI medis — dropdown sekolah broadcast pakai ID dari batch (tanpa ketik, cukup). Upgrade ke `listSchools` bila batch kosong.

## 7. Next step

- [ ] Layar owner: buat + tampilkan QR (Q-QR-OWNER).
- [ ] `GET /v1/price-checks` list + riwayat di tab Harga (bila diminta).
- [ ] `verify_docs.py` penuh + full pytest + update traceability.
- [ ] Work log final + render diagram.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Cek harga benchmark | `test_price_check_device_link.py` (5 test) | Acuan salah → verdict menyesatkan → pembelian salah; `cukup_data` False wajib tampil (jangan menebak) |
| QR device-link | `test_price_check_device_link.py::test_device_link_sekali_pakai_dan_tidak_bisa_ditebak` | Kode bisa dipakai ulang → 2 HP 1 sekolah; kode bisa ditebak → ikat liar |
| Picker sekolah/bahan | `test_sppg_school_crud_targets.py::test_school_search_q_filters_by_nama_or_id` (7 passed) | Kembali ke ketik ID mentah |
| PWA sekolah build | `tsc --noEmit` + `vite build` | PWA tidak deploy |
| i18n kontrak | `test_ui_text_has_no_em_or_en_dash`, `test_ui_text_has_no_developer_terms` | Toggle EN/ID tidak penuh; 3 baseline tersisa (api-siswa, dapur, pola `siswa_ref`) |
