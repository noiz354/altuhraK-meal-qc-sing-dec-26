# Prompt: Mockup Selaras Inspirasi — Meal QC / MBG-SPPG

Perbaiki `mockup/` agar sesuai `docs/inspiration/` dan `docs/design-system/`, **tanpa membangun ulang**.
Prompt induk tetap `docs/PROMPT-MOCKUP-NO-API.md`. Prompt ini hanya berisi **daftar selisih yang
terukur** + perintah perbaikannya. Kerjakan berurutan; tiap butir punya bukti selesai.

## 0. Konteks yang sudah diverifikasi (jangan diukur ulang)

| Hal | Nilai |
|---|---|
| Token `mockup/styles.css` vs `docs/inspiration/styles.css` | **Identik**: primary `#2563EB`, bg `#F8FAFC`, danger `#B91C1C`, hint `#64748B`, Fira Sans |
| Emoji sebagai ikon | **0** di keduanya |
| CDN / `fetch` / WebSocket di `mockup/` | **0** |
| `localStorage` | `mealqc.mockup.v1`, sama di keduanya |
| `demo-data.js` | Sudah satu file |

Yang rusak bukan fondasinya, melainkan **5 penyimpangan**. Perbaiki itu saja.

## 1. Penyimpangan dan perintah perbaikan

### D1. Tombol `.btn.small` 36 px di semua Labs (screen-30) — MELANGGAR 44 px

Bukti: `mockup/styles.css:79` (`.btn.small{min-height:36px}`), dipakai screen-30 baris 429+.

Perintah: hapus varian `.btn.small` dari CSS dan ganti semua pemakaiannya dengan `.btn` 44 px.
Bila ruang sempit, kurangi padding horizontal, bukan tinggi.

Bukti selesai: `rg -n "btn small" mockup/index.html` kosong + `rg -n "36px" mockup/styles.css` kosong.

### D2. `outline: none` pada field fokus — MELANGGAR fokus terlihat

Bukti: `mockup/styles.css:87` (`.field *:focus{...outline:none}` + `box-shadow` pengganti).
Design system (`00-MASTER.md` §6): fokus = `outline: 2px solid var(--ring); outline-offset: 2px`.
`box-shadow` bukan pengganti yang setara di semua mode kontras tinggi.

Perintah: ganti `outline:none` dengan outline 2 px sesuai design system. `box-shadow` boleh tetap
sebagai tambahan, bukan pengganti.

Bukti selesai: `rg -n "outline:\s*none" mockup/styles.css` kosong.

### D3. Tidak ada hash routing — MELANGGAR keputusan `02-information-architecture.md`

Bukti: `rg -n "location\.hash|history\." mockup/app.js` kosong. Padahal `02` memutuskan
"setiap layar bertahan lewat hash; Batal/Esc mengembalikan fokus; audit-list-01 dapat diinspeksi".

Perintah: tambahkan hash routing (`#screen-01` … `#screen-30`) dengan aturan:
- buka langsung via URL berfungsi (deep link),
- tombol kembali browser tidak merusak state,
- reload mempertahankan layar aktif (digabung dengan `localStorage` yang sudah ada),
- AC-08 (`02`/`09-engineering-handoff.md`) tetap lulus.

Bukti selesai: buka `#screen-13` langsung → tampil layar 13; tekan kembali → layar sebelumnya;
reload → layar tetap.

### D4. Tidak ada pola sheet — MENYIMPANG dari inspiration

Bukti: `docs/inspiration/` memakai sheet konfirmasi + layar sukses + panel audit di setiap aksi
berat (`app.js` § capture, `index.html` baris 540+). `mockup/` mengeksekusi aksi langsung
(`app.js:73` revisi langsung menulis audit + toast, tanpa konfirmasi).

Design decision `07-pattern-selection.md`: "Keputusan via panel, bukan redirect" dan "2-tap tutup"
untuk aksi yang tidak bisa di-undo. Aksi `Tandai perlu revisi`, `Tetapkan rencana`, dan
`Konfirmasi tindak lanjut` adalah aksi berat — wajib lewat sheet konfirmasi seperti inspiration.

Perintah: tambahkan komponen sheet ke `mockup/` (salin pola dari `docs/inspiration/`, jangan
bikin varian) dan pakai untuk 3 aksi berat di atas. Toast tetap untuk aksi ringan.

Bukti selesai: klik "Tandai perlu revisi" → muncul sheet → konfirmasi → audit bertambah.
Tanpa konfirmasi, audit tidak bertambah.

### D5. Screen-01 bukan layar audit — MENYESATKAN

Bukti: `mockup/index.html:61` berjudul `01 — Audit sisa Q1–Q4`, tapi isinya kartu
"Peta fitur jujur — F01–F11 + Labs". Peta navigasi menyamar sebagai layar fitur; nomor
kontrak (prompt 1–25) menunjuk ke judul yang salah.

Perintah: pindahkan kartu peta ke `screen-00` (atau header navigasi), dan isi `screen-01`
dengan layar audit Q1–Q4 yang sesungguhnya. Perbarui tabel pemetaan §7.8 di
`docs/PROMPT-MOCKUP-NO-API.md` setelahnya.

Bukti selesai: `screen-01` menampilkan kuadran + persentase + tombol revisi, bukan peta.

## 2. Yang dilarang selama perbaikan

- Mengubah token warna/font (sudah identik — jangan sentuh).
- Menambah layar baru, mengganti nomor, atau mengubah `demo-data.js` strukturnya.
- Menambah dependency, fetch, atau CDN.
- "Memperbaiki" dengan menghapus tombol Labs (D1) alih-alih membesarkannya.

## 3. Verifikasi akhir (semua harus lulus)

| # | Perintah / tindakan | Lulus bila |
|---|---|---|
| 1 | `rg -n "btn small" mockup/index.html` + `rg -n "36px" mockup/styles.css` | kosong |
| 2 | `rg -n "outline:\s*none" mockup/styles.css` | kosong |
| 3 | Buka `#screen-13`, kembali, reload | layar benar 3× |
| 4 | Klik "Tandai perlu revisi" tanpa konfirmasi | audit **tidak** bertambah |
| 5 | `screen-01` | kuadran + tombol, bukan peta |
| 6 | `node --check mockup/app.js` | tanpa error |
| 7 | Tab keyboard penuh | fokus selalu terlihat |
| 8 | `python3 scripts/verify_docs.py --fast` | PASS |

## 4. Laporan akhir

Satu tabel: `ID selisih (D1–D5) | diubah di file:baris | bukti selesai | masih menyimpang (bila ada)`.
Tanpa tabel ini pekerjaan dianggap belum selesai.
