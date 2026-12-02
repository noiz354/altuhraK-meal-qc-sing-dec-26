# Owner Kelola — stepper non-linear SPPG, Menu plan, Invoice (Opsi B) — 2026-12-02

Status: **Selesai** · Pemilik: agen
Terkait: `frontend/owner/src/App.tsx` (halaman Kelola) · `docs/04-UX-SPEC.md` §1/§6 · skill `product-design-and-ux`

## 1. Tujuan

Rombak 3 kartu screenshot (Invoice, Menu plan 2 minggu, SPPG) jadi stepper non-linear (Opsi B pilihan user): 1 section, 3 langkah bebas urutan, 1 aksi utama per langkah, status badge teks Selesai/Aktif/Belum.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/owner/src/App.tsx` | State `kelolaStep` (`sppg/menu/invoice`); section `Alur SPPG, menu, invoice`: `ol.kelola-steps` 3 tombol (`aria-current="step"`), tiap langkah render form lama tanpa ubah handler (`onListSppg/onCreateSppg`, `onCreateMenuPlans/onGetMenuPlan/onExportMenuPlan`, `onPay/onCorrect`); hapus 3 kartu duplikat lama; ampersand `&` → `dan` (kontrak i18n) |
| `frontend/owner/src/index.css` | `.kelola-steps/.kelola-step/.kelola-num/.kelola-text` + `.on` (primary ring) + focus-visible + kolom geser di HP |
| `frontend/owner/src/lang.js` | 9 entri EN: judul, hint, 3 sublabel, Selesai/Aktif/Belum |
| `kitchen-qc/tests/test_owner_kelola_stepper.py` | Baru: 5 test kontrak (3 langkah, bebas urutan + 1 aksi, status teks, tanpa duplikat, CSS + i18n) |

Tidak ada perubahan API/backend (payload + endpoint tetap). Opsi A (wizard linear) dan C (perbaiki kartu) ditolak user di prompt pilihan.

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  OTEL_SDK_DISABLED=true .venv/bin/python -m pytest kitchen-qc/tests/test_owner_kelola_stepper.py -q -p no:cacheprovider
```
Hasil: 5 passed.

```bash
cd frontend/owner && npx tsc --noEmit --skipLibCheck --declaration false
```
Hasil: exit 0.

```bash
env ENV=LOCAL DATABASE_URL=... OTEL_SDK_DISABLED=true .venv/bin/python -m pytest \
  kitchen-qc/tests/test_ui_i18n_contracts.py -q -p no:cacheprovider --noconftest -k owner
```
Hasil: 1 passed (kontrak teks owner hijau; 1 gagal pra-eksis hanya `frontend/dapur`, ada sejak `c65daad`, di luar sesi ini — lihat `2026-12-02-owner-feedback-layout.md` §5 Q-FEED-3).

```bash
env ... .venv/bin/python -m pytest kitchen-qc/tests/test_live_fe_react.py \
  kitchen-qc/tests/test_controlroom_fe.py kitchen-qc/tests/test_live_tile_fe.py -q -p no:cacheprovider
```
Hasil: 30 passed.

## 4. Keputusan

- **Non-linear bebas loncat, bukan wizard Next/Kembali.** Alasan: 3 kartu independen (SPPG didaftar kapan saja, menu disusun kapan saja, invoice dibayar kapan saja); stepper linear memaksa urutan palsu. Status dari state yang sudah ada (`sppgList`, `menuPlanOut`, `invoiceMsg`), tanpa klaim baru.
- **Status = badge teks Selesai/Aktif/Belum, bukan titik warna.** Alasan: kontrak 04-UX-SPEC §1.4 "status tidak pernah hanya warna"; test mengunci ketiga string.
- **Invoice `&` → `dan`.** Alasan: `test_ui_text_has_no_em_or_en_dash` + konsistensi ID-first; judul stepper dan heading disamakan.
- **Tanpa handler baru, tanpa endpoint baru.** Alasan: ponytail — semua `on*` dipakai ulang; yang berubah hanya susunan render.

## 5. Open question

- `Q-KELOLA-STEP-1` — `Q-KELOLA-1/2` dari `2026-12-02-owner-kelola-batch-form.md` tetap berlaku (dropdown sekolah ID mentah, SPPG perlu klik Muat dulu). Penentu: owner + backend.
- `Q-KELOLA-STEP-2` — Status "Selesai" menu hanya dari `menuPlanOut.startsWith("Plan:")` sesi ini (hilang saat reload); invoice hanya dari `invoiceMsg` sesi ini. Bila mau persisten, baca dari backend (`GET /v1/menu-plans`, status invoice). Penentu: owner. Dampak: setelah refresh semua kembali "Belum".
- OPEN-QUESTION kanonik AGENTS.md §8 (D2 ambang, D3 korpus SOP, dst.) tidak tersentuh sesi ini.

## 6. Yang dilewati (wajib bila ada)

- `npm run build` owner gagal di pohon kerja ini (`listSchools` tidak ada di `api.js`; API diimpor dari `./api.js`): diverifikasi pra-eksis di luar diff sesi ini — `listSchools` hanya ada di `api.ts`, dan `git diff --stat` sesi ini hanya `App.tsx` + `index.css` + `lang.js` + test baru. Tidak diperbaiki karena di luar skop stepper (perlu keputusan: sinkron `api.js` vs pindah impor ke `api.ts`).
- Screenshot visual stepper belum diambil (tidak ada harness screenshot di sesi ini); verifikasi via `tsc` + test kontrak file-based.
- Full pytest backend + `verify_docs.py` penuh tidak dijalankan (perubahan hanya frontend + 1 file test baru); hanya test file terkait (5 + 1 + 30) yang dijalankan.
- Diagram mermaid tidak ditambah (tidak ada alur baru yang butuh diagram; pola non-linear dideskripsikan di §4).

## 7. Next step

- [x] Stepper non-linear 3 langkah + status teks + hapus duplikat
- [x] Test kontrak 5 lolos + tsc 0 + i18n owner hijau
- [ ] Putuskan `Q-KELOLA-STEP-2` (status persisten dari backend vs sesi-saja)
- [ ] Selesaikan `Q-KELOLA-1/2` (endpoint daftar sekolah + nama) bila dropdown ID mentah dianggap kurang
- [ ] Perbaiki `api.js` vs `api.ts` (`listSchools`) agar `npm run build` hijau lagi

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Stepper Kelola SPPG/Menu/Invoice (`App.tsx` + `index.css`) | `test_owner_kelola_stepper.py` (5 passed) | Owner kembali ke 3 kartu menumpuk; form ganda (bayar 2x / plan 2x) bila duplikat muncul lagi |
| Kamus EN stepper (`lang.js`) | `test_ui_i18n_contracts.py -k owner` (1 passed) | Label stepper bocor ID saat mode EN |
| Form lama di dalam stepper (SPPG/menu/invoice) | `tsc` exit 0 + handler tak diubah | Payload ke backend salah bila state dipindah tanpa ikut handler |
