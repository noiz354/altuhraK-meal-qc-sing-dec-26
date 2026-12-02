# Owner Kelola pro max — dropdown + Sheet SPPG, seleksi menu + porsi, rekap + tautan invoice — 2026-12-02

Status: **Selesai** · Pemilik: agen
Terkait: `frontend/owner/src/App.tsx` (halaman Kelola) · `frontend/owner/src/api.ts` (`uploadInvoice`) · `docs/04-UX-SPEC.md` · skills `flow-forms`, `flow-sharing`, `ponytail-review`

## 1. Tujuan

Rombak 3 kartu Kelola sesuai arahan user + desain agen flow: (1) SPPG = dropdown pilih/buat baru + Sheet isi detail, (2) menu = seleksi hidangan + target porsi siswa, (3) invoice = rekap + tautan pengajuan ke pemerintah. Standar pro max: 1 aksi utama per langkah, validasi on-blur/dekat sumber, konfirmasi menutup loop.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/owner/src/api.ts` | `uploadInvoice(photo, {batch_id, idempotency_key})` baru (multipart FormData, tanpa Content-Type manual); respons diketik (id, rows, total, selisih, status_total, basis) |
| `frontend/owner/src/App.tsx` | Impor `Sheet/SheetTitle/SheetDescription` + `uploadInvoice`; state `sppgId/sppgSheet/sppgErr/sppgSaving/planDays/planPicked/planPorsi/planErr/planBusy/invRows/invTotalHitung/invTotalCetak/invSelisih/invStatus/invPaid/invErr/invBusy/invCopyMsg`; handler `onUploadInvoice/onSaveCorrection(konfirmasi)/onCreateMenuPlans` baru; langkah SPPG = dropdown + `Tambah SPPG` + Sheet validasi; langkah menu = dapur read-only + hari + budget + porsi + tabel checkbox + `Buat plan` + `Kode plan` + `Unduh daftar belanja`; langkah invoice = file input + rekap tabel + total/selisih + `Simpan koreksi`/`Ajukan ke pemerintah`/`Tandai dibayar` + blok tautan `?invoice=` + `Salin tautan`; badge Selesai dari `sppgId/sppgList`, `planDays.length===10`, `invPaid` |
| `frontend/owner/src/lang.js` | ~45 entri EN baru (semua string langkah 1-3 + error invoice + status) |
| `kitchen-qc/tests/test_owner_kelola_stepper.py` | Ditulis ulang 9 test pro max (dropdown+Sheet, 1 aksi, seleksi+porsi, rekap+tautan, status teks, tanpa duplikat, CSS+i18n, tanpa istilah terlarang) |

Tidak ada perubahan backend (endpoint + payload tetap). `onListSppg/onCreateSppg/onGetMenuPlan/onExportMenuPlan/onPay` lama dipakai ulang atau diganti penerusnya.

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  OTEL_SDK_DISABLED=true .venv/bin/python -m pytest kitchen-qc/tests/test_owner_kelola_stepper.py -q -p no:cacheprovider
```
Hasil: 9 passed.

```bash
env ENV=LOCAL DATABASE_URL=... OTEL_SDK_DISABLED=true .venv/bin/python -m pytest \
  kitchen-qc/tests/test_ui_i18n_contracts.py -q -p no:cacheprovider --noconftest -k "owner or pwa_i18n or loads_design"
```
Hasil: 15 passed.

```bash
cd frontend/owner && npx tsc --noEmit --skipLibCheck --declaration false 2>&1 | grep -E "App.tsx|api.ts|lang.js"
```
Hasil: kosong (file sesi ini bersih; 3 error pra-eksis hanya di `../shared/...AdminTable/LabsClip/TriageBulk`, di luar sentuhan).

## 4. Keputusan

- **Sheet, bukan dialog custom.** Alasan: `Sheet/SheetTitle/SheetDescription` + `.sheet-actions` sudah ada (`OwnerDashboard.tsx`, `data.tsx`); fokus/ESC/backdrop gratis. Alternatif ditolak: modal baru = kode ganda.
- **Menu kirim kendala default server (550/650/20/semua/7-9/siang).** Alasan: `MenuPlansBody` tidak punya field hidangan/porsi (terverifikasi `api.py:368`); seleksi + porsi = filter/skala client. Kalori min/maks + protein disembunyikan demi ponytail (1 field lebih sedikit); user minta hanya hidangan + target siswa.
- **Invoice primer berurutan: Unggah -> Simpan koreksi -> Ajukan -> Tandai dibayar.** Alasan: backend `PUT koreksi {konfirmasi}` + `POST pay` terpisah; `Tandai dibayar` aktif hanya setelah `dikonfirmasi`. Tombol `Bayar`/`Koreksi` mentah dihapus.
- **Tautan = deep-link client `?invoice=`, bukan URL server.** Alasan: backend tidak punya `GET /v1/invoices/{id}` (OQ-1); clipboard + tanpa navigasi (skill flow-sharing: copy link 1 klik + feedback).
- **Error invoice dipetakan ke ID (413/415/422/409/503).** Alasan: kontrak `readError` (kode string, bukan HTTP angka); tiap error + `Coba lagi` dekat sumber (skill flow-forms).
- **`onCreateSppg`/`menuPlanForm/handler lama dipertahankan, komentar basi "Muat SPPG" dihapus.** Alasan: hapus jejak tombol lama agar test `Muat SPPG</button> == 0` jujur.

## 5. Open question

- `Q-KELOLA-STEP-2` (dulu) — TERJAWAB sebagian: badge kini dari `planDays.length===10` + `invPaid` boolean, bukan substring. Sisa: hilang saat refresh (rekapInvoice state-only). Penentu: owner/backend (butuh `GET /v1/invoices/{id}` bila mau persisten = OQ-1 agen).
- OQ-1 s.d. OQ-7 agen flow (`ses_dcbf78034ffechTpvOHiVolwOf`) tetap berlaku: GET invoice hilang, nota tak terikat SPPG, hidangan/porsi client-only, porsi default = kapasitas terpilih, arti tautan pemerintah, urutan ajukan vs bayar, golongan gizi default.
- OPEN-QUESTION kanonik AGENTS.md §8 tidak tersentuh sesi ini.
- `Q-KELOLA-1/2` (`2026-12-02-owner-kelola-batch-form.md`) tetap berlaku (dropdown sekolah ID mentah).

## 6. Yang dilewati (wajib bila ada)

- `npm run build` owner tidak dijalankan ulang sesi ini (pohon kerja masih kotor file adopt/data; build terakhir diverifikasi pra-eksis gagal di `listSchools` api.js vs api.ts — di luar skop).
- Screenshot visual / klik-tulis end-to-end tidak dilakukan (tidak ada harness; verifikasi via tsc + test file-based).
- Full pytest backend + `verify_docs.py` penuh tidak dijalankan (hanya 9 + 15 test terkait).
- Status invoice "Dikonfirmasi" tampil dari `invStatus.replace("_"," ")` mentah; belum masuk DICT karena nilai dari server — EN-nya lewat RULES generik bila perlu (belum ditambah, minor).
- Diagram mermaid tidak ditambah (flow dideskripsikan di §4 + dokumen agen).

## 7. Next step

- [x] Dropdown + Sheet SPPG (validasi 1-5000, pilih otomatis, sinkron menu)
- [x] Seleksi hidangan + porsi + unduh (badge dari planDays)
- [x] Rekap + ajukan + tautan (badge dari invPaid)
- [x] 9 test + 15 i18n + tsc bersih
- [ ] Putuskan OQ-1 (GET invoice / tautan server) bila rekap harus persisten
- [ ] Uji unggah nota sungguhan ke backend (butuh foto nota + vision terdaftar)
- [ ] Screenshot visual 3 langkah

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Dropdown + Sheet SPPG (`App.tsx` Kelola) | `test_owner_kelola_stepper.py::test_sppg_dropdown_and_sheet` | Dapur ganda/salah pilih; plan terkirim ke SPPG salah |
| Seleksi menu + porsi (`App.tsx` Kelola) | `test_menu_selection_and_portion` | Plan dibuat tanpa target siswa; unduhan salah kode |
| Rekap + ajukan + tautan (`App.tsx` + `uploadInvoice`) | `test_invoice_recap_and_link` | Nota terkirim tanpa koreksi; total final tanpa konfirmasi (langgar P4) |
| Status badge + kamus EN | `test_kelola_stepper_status_never_color_only`, `test_kelola_stepper_css_and_i18n` | Status hanya warna (langgar P4); label bocor ID saat EN |
