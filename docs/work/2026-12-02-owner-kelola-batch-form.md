# Owner Kelola — form Buat batch: dropdown, date picker, porsi jelas, kartu dipecah — 2026-12-02

Status: **Selesai** · Pemilik: agen
Terkait: `docs/specs/F16-pemberangkatan-batch.md` §3/§5 · `frontend/owner/src/App.tsx` (halaman Kelola)

## 1. Tujuan

Perbaiki kartu "Buat batch" di `frontend/owner` halaman Kelola sesuai keluhan: sekolah harus dropdown (bukan ketik bebas), tanggal harus date picker bawaan, pilihan porsi harus jelas, dan aksi tidak dijejalkan dalam 1 kartu.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/owner/src/App.tsx` | SPPG text → `<select>` (dari `sppgList` + `aggItems`); Sekolah text → `<select>` dari `schoolOpts` (agregasi + batch list) + opsi "Lainnya (ketik manual)" fallback; tanggal label "Tanggal kirim" tetap `<input type="date">` (date picker bawaan browser, tanpa dep baru); porsi jadi chip 50/100/150/200/300 + input angka kustom min 1 max 5000; tombol nonaktif sampai sekolah+tanggal terisi; kartu dipecah: "Buat batch" vs "Detail & triase batch terpilih" (+ nama batch terpilih) |
| `frontend/owner/src/index.css` | Kembalikan `.field` + `.field select/input` yang hilang di owner (penyebab label/input menumpuk); tambah `.field-row` grid dan `.porsi-picks` chip |

Tidak ada perubahan API/kontrak backend (`POST /v1/batches`, `BatchCreate` tetap).

## 3. Bukti

```bash
cd frontend/owner && npx tsc --noEmit --skipLibCheck --declaration false
```
Hasil: file yang disentuh bersih; 1 error pra-eksis di luar sentuhan: `../shared/packages/ui/shadcn/tooltip.tsx(3,35): Cannot find module '@radix-ui/react-tooltip'` (tidak terkait form ini).

```bash
cd frontend/owner && npm run build
```
Hasil: `✓ built in 4.73s`, `dist/sw.js` generated, exit 0.

Verifikasi visual (chrome-devtools, dev server `:5179`, tab Kelola):
snapshot menunjukkan `combobox "SPPG"`, `combobox "School"` (opsi SCH-01/05/09/1/41 + "Lainnya"), `Date "Tanggal kirim"` + `button "Show date picker"`, `button "50"/"100"[pressed]/"150"/"200"/"300"` + `spinbutton "Jumlah porsi kustom"`, `button "Buat batch" disabled` (validasi kosong), heading terpisah "Detail & triase batch terpilih". Screenshot tersimpan di sesi ini.

## 4. Keputusan

- **Native `<input type="date">`, tanpa lib date-picker baru.** Alasan: date picker bawaan browser = kontrol platform yang diminta ("dari framework library yang ada"); menambah dep (react-datepicker/dll) untuk 1 field melanggar ponytail. Alternatif ditolak: lib kalender kustom.
- **Opsi sekolah dari data yang sudah ada (`useWasteAggregation` + `useBatchList`), bukan endpoint baru.** Alasan: backend tidak punya `GET /v1/schools` (hanya `POST /v1/schools` + `list_school_ids` internal); membuat endpoint baru di luar skop keluhan. Fallback "ketik manual" menjaga batch ke sekolah baru tetap bisa dibuat.
- **SPPG tetap dropdown walau sumber hanya 1–2 id.** Alasan: konsisten dengan keluhan (semua id harus dipilih, bukan diketik); opsi digabung dari `SPPG-01` + `sppgList` + agregasi.
- **Chip porsi + angka kustom, bukan slider/select.** Alasan: 5 nilai umum sekali klik + angka bebas min 1 max 5000 (batas backend `BatchCreate.porsi ge=1 le=5000`); slider tidak presisi untuk angka eksak.
- **Pecah 1 kartu → 2 kartu, tanpa menambah kartu ketiga.** Alasan: yang diminta hanya pisahkan "buat" vs "detail/triase"; keputusan waste/invoice/menu tetap kartu sendiri seperti sebelumnya.

## 5. Open question

- `Q-KELOLA-1` — Belum ada `GET /v1/schools` (daftar kanonik sekolah + nama). Dropdown kini hanya menampilkan ID dari agregasi/batch; nama sekolah tidak tampil. Penentu: owner + backend. Dampak: opsi tetap ID mentah sampai endpoint ada.
- `Q-KELOLA-2` — Opsi SPPG hanya dari `GET /v1/sppg` (perlu klik "Muat SPPG" dulu) + agregasi; bila SPPG baru dibuat tapi agregasi kosong, dropdown minim. Penentu: owner (apakah "Muat SPPG" otomatis saat halaman dibuka).

## 6. Yang dilewati (wajib bila ada)

- Full pytest backend tidak dijalankan (perubahan hanya frontend, API tak tersentuh); hanya `tsc` + `vite build` + snapshot visual.
- Test klik-tulis end-to-end (buat batch sungguhan ke backend) tidak dilakukan; tombol diverifikasi disabled-state + wiring `onCreateBatch` lama yang tak diubah.
- Format/locale date picker mengikuti browser pengguna (input native); tidak dipaksa `dd/mm/yyyy` via lib.

## 7. Next step

- [x] Dropdown SPPG/Sekolah + date picker + chip porsi + pecah kartu
- [x] `tsc` + `build` + verifikasi visual tab Kelola
- [ ] Putuskan `Q-KELOLA-1` (endpoint daftar sekolah + nama) bila dropdown ID mentah dianggap kurang
- [ ] Commit perubahan ini (bersama work log)

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Form Buat batch owner (`App.tsx` Kelola) | `frontend/owner :: npm run build` + snapshot `combobox School/Date "Tanggal kirim"/porsi-picks` | Batch gagal dibuat / sekolah salah ketik / tanggal format bebas ditolak backend 422 |
| CSS `.field` owner (`index.css`) | visual: label di atas input, `.field-row` 3 kolom | Label menumpuk seperti screenshot keluhan; form tak terbaca di semua kartu Kelola |
