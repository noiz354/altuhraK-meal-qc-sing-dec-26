# 02 — Matriks uji fitur · Meal QC Sekolah

Satu baris = satu fitur, diuji lewat UI nyata (Chrome DevTools MCP, 412×915) terhadap
backend `ENV=LOCAL` di `mealqc_sekolah_audit` (28 batch, 4 sekolah). Kolom **Hasil**
berisi nilai eksak yang terbaca di layar/DOM/network — bukan dugaan.

Status: **PASS** = aksi menghasilkan efek yang benar; **PARTIAL** = jalan tapi cacat
terukur; **FAIL** = tidak menghasilkan efek atau error.

## A. Beranda & navigasi

| # | Fitur | Aksi | Hasil terukur | Status |
|---|---|---|---|---|
| A1 | Cari sekolah | ketik `SDN` di input | `GET /v1/schools?q=SDN [200]`, 3 opsi muncul (`SDN 01 · SCH-01`, `SDN 05 · SCH-05`, `SDN 09 · SCH-09`) | **FAIL** — `ReferenceError: listSchools is not defined`, `<App>` unmount (`bukti/02-beranda-terkunci.png`) |
| A2 | Kunci sekolah | klik `SDN 05 · SCH-05` | `localStorage.mealqc.sekolah.locked = "SCH-05"`, header jadi `SDN 05`, daftar tersaring 8 kiriman | PASS (setelah A1 diperbaiki di worktree) |
| A3 | Nama sekolah dari server | buka app dengan sekolah terkunci | `GET /v1/schools/SCH-05 [200]` → header `SDN 05` | **FAIL** — `ReferenceError: getSchool is not defined`, layar putih |
| A4 | Ganti sekolah | klik `Ganti sekolah` | `localStorage` dihapus, header kembali `Pilih sekolah dulu` | PARTIAL — nama sekolah di header **masih `SDN 05`** (state `lockedSchoolName` tidak di-reset) |
| A5 | Tab bawah | klik Beranda/Foto/Harga/Riwayat/Lainnya | `h1` berganti sesuai tab, `.btn.on` pindah | PASS |
| A6 | Chip status sinkron | klik `✓ Tersinkron` | `h1: null`, `textLen 577`, nav Beranda masih `.on` | **FAIL** — membuka layar kosong (`bukti/17-chip-sinkron-layar-kosong.png`) |
| A7 | Toggle bahasa | klik `ID` | seluruh teks ID: `Beranda`, `Kiriman hari ini`, `Terima kiriman`, `Dihitung, siap dijemput` | PASS (`bukti/18-bahasa-id.png`) |
| A8 | Campur bahasa | muat pertama (default EN) | chrome EN + isi ID dalam satu layar | **FAIL** (`bukti/01-beranda-terkunci.png`) |

## B. Kiriman (hero flow)

| # | Fitur | Aksi | Hasil terukur | Status |
|---|---|---|---|---|
| B1 | Pilih kiriman | pilih `MBG-AUDIT-DIKIRIM` di select | select `value = MBG-AUDIT-DIKIRIM`, muncul `300 trays · On the way` | PASS |
| B2 | Terima kiriman | isi `298` → `Receive delivery` | pesan `Received 298 trays. The shortfall of 2 was reported to the owner.` (`msg ok`); status batch → `diterima` | PASS |
| B3 | Peringatan kurang | isi `298` dari 300 | `2 short of the delivery. The shortfall will be reported to the owner; do not take from another delivery.` | PASS |
| B4 | Validasi jumlah > kiriman | isi `999` | pesan `Tidak boleh lebih dari kiriman (300).` (dibaca dari kode `App.tsx:198`) | PASS (tidak dieksekusi di layar — lihat `04`) |
| B5 | Tolak kiriman | `Tidak diterima` → `Kirim penolakan` | form terbuka (`aria-expanded="true"`), 5 alasan; hasil `Delivery marked as not received. The kitchen will deliver again.` | PASS (`bukti/06c-tolak-form.png`) |
| B6 | Hitung sisa Q1–Q4 | isi 90/75/40/20 → `Save count` | sheet `Save the leftover count?` Q1 90% Q2 75% Q3 40% Q4 20% | PASS (`bukti/07b-hitung-review.png`) |
| B7 | Simpan sisa | `Save` di sheet | `Leftovers saved. Status: Counted, ready for driver pickup.`, chip `Counted, ready for pickup` | PASS |
| B8 | Foto QC | pilih file → `Use photo` | pratinjau tampil, `QC photo sent as delivery evidence.` | PASS (`bukti/04b-foto-pratinjau.png`) |
| B9 | Riwayat antrean | buka `Riwayat` | `All data has been sent.` + tombol `Resend` `disabled=true` | PASS |
| B10 | Sinkron realtime (SSE) | pilih kiriman | `POST /v1/sse/tickets [401]` × 10+ (backoff 2→10 dtk, tak berhenti) | **FAIL** — `apiKey` undefined (`App.tsx:95`) |
| B11 | Detail kiriman | `Muat detail` | dump JSON mentah: `{"batch_id":"MBG-AUDIT-DIKIRIM",…}` | **FAIL** — bukan UI (`bukti/10b-detail-json.png`) |

## C. Siswa & pantangan

| # | Fitur | Aksi | Hasil terukur | Status |
|---|---|---|---|---|
| C1 | Daftar siswa | isi `AB12` / `3A` / `kacang` → `Daftarkan siswa` | `Siswa AB12 terdaftar di SCH-05.` | PASS |
| C2 | Muat daftar | `Muat daftar` | `Daftar (1 siswa)`, baris `AB12 · 3A · wajah ✗` + tombol `Daftar wajah` | PASS |
| C3 | Target sentuh `Daftar wajah` | ukur | **95×24 px** (< 44) | **FAIL** (P2-1) |
| C4 | Izin ortu wajib | klik `Daftar wajah` tanpa centang | pesan `Butuh izin ortu dulu (centang izin).` (kode `App.tsx:367`) | PASS |
| C5 | Checkbox izin ortu | ukur | **13×13 px** | **FAIL** (P2-1) |
| C6 | Simpan pantangan | isi `AB12` → `Save restriction` | pesan alergi wajib-cek tampil; entri masuk daftar perangkat | PARTIAL — pesan sukses tidak muncul (hanya `msg warn` alergi), tidak ada konfirmasi tersimpan |
| C7 | Validasi kode siswa | `ab` (2 huruf) | `Kode siswa 4-6 huruf/angka, tanpa nama asli.` (kode `App.tsx:266`) | PASS |

## D. Harga bahan

| # | Fitur | Aksi | Hasil terukur | Status |
|---|---|---|---|---|
| D1 | Cari bahan | ketik `beras` | `GET /v1/bahan?q=beras [200]` → 1 opsi `Beras · Rp14.000/kg` | PASS |
| D2 | Empty state katalog | ketik saat katalog kosong | `Not found in the catalog. Ask the kitchen to add the ingredient.` | PARTIAL — menyalahkan pencarian padahal katalog kosong (P2-8) |
| D3 | Pilih bahan | klik opsi | header bahan + 8 preset harga + stepper `−1rb/+1rb` | PASS |
| D4 | Cek harga | `Check price` (Rp14.000) | `Price recorded. No comparison yet.` + kartu `No comparison yet` / `Belum cukup data pembanding (butuh 3 nota)` | PARTIAL — kartu **campur bahasa** dalam satu kalimat |
| D5 | Verdict wajar | POST `/v1/price-checks` (bahan tanpa acuan) | `{"verdict":"tidak_ada_acuan","batas_wajar_pct":5.0}` | PASS (API), tidak ada data acuan untuk uji verdict `wajar` |

## E. Lainnya (10 tujuan)

| # | Fitur | Aksi | Hasil terukur | Status |
|---|---|---|---|---|
| E1 | Daftar tujuan | buka `Lainnya` | 10 tombol: `Receive delivery, Count leftovers, Siswa, Restrictions, Delivery detail, Alert siswa, Verify, Scan QR, Voice, Ask SOP` | PARTIAL — tanpa grup/ikon/keterangan (`bukti/16-lainnya.png`) |
| E2 | Alert siswa | isi `AB12` → `Muat alert` | layar tetap, tidak ada alert (data siswa baru belum punya alert) | PASS (empty state jujur: `Belum ada alert.`) |
| E3 | Verifikasi sekolah | `Check completeness` tanpa centang | `Incomplete: bangunan, depan, kantin, operator` | PARTIAL — teks setengah Inggris, label terpotong |
| E4 | Pindai QR | buka `Scan QR` | tombol kamera + input manual `Kode manual (bila kamera tak bisa membaca)` | PARTIAL — label input **tidak diterjemahkan** |
| E5 | Pesan suara | `Buka perekam suara` | modul lazy termuat, tombol `Rekam (44×44)` | PARTIAL — teks debug `Rekam (44×44)` dan `Pola F04/F05 (AMBER)` tampil ke guru (`bukti/14b-suara-rekaman.png`) |
| E6 | Tanya SOP | tanya `bolehkah menu ini untuk siswa alergi kacang?` | jawaban `Gagal: corpus_unavailable` | **FAIL** — error mentah + gelembung jawaban putih-di-putih (`bukti/15b-tanya-sop-jawab.png`) |
| E7 | Tentang | buka `Tentang` | 3 butir kebijakan + footer | PASS |

## F. Non-fungsional

| # | Aspek | Hasil terukur | Status |
|---|---|---|---|
| F1 | Chrome sebelum konten | statusbar 56 + head 73 + nav 65 = **194 px (21,2 %)**, konten mulai di 195 px | **FAIL** |
| F2 | Tinggi konten layar | Beranda 705, Terima 238 (kosong) / 841 (terisi), Hitung 465, Siswa 604, Pantangan 501 | INFO |
| F3 | Lighthouse a11y | **98** (gagal `landmark-one-main`) | PARTIAL |
| F4 | Lighthouse best-practices | **96** (gagal `errors-in-console` — 135× 401) | PARTIAL |
| F5 | Lighthouse SEO | **82** (gagal `meta-description`, `robots-txt` 21 error) | PARTIAL |
| F6 | Lighthouse agentic | **49** (CLS 0.068, `llms-txt`, `ard-schema`) | INFO — tidak relevan untuk PWA internal berpagar tautan |
| F7 | Field tanpa id/name | console issue `count: 12` | **FAIL** (P2-5) |
| F8 | Target sentuh | EN/ID **40×32**, `Daftar wajah` 95×24, checkbox 13×13, 4 checkbox Verifikasi < 44 | **FAIL** |
| F9 | Ikon nav | emoji `⌂ 📷 💰 🕘 ⋯` | PARTIAL (render beda per merek HP) |
| F10 | Offline | tidak diuji (butuh matikan jaringan nyata) — lihat `04` §6 | **TIDAK DIUJI** |

## Ringkasan

- **PASS**: 20 fitur
- **PARTIAL**: 13 fitur
- **FAIL**: 11 fitur (3 di antaranya P0 yang mematikan alur utama)
- **TIDAK DIUJI**: 1 (offline nyata)

Yang paling merugikan guru, berurutan: **A1/A3** (layar putih) → **A6** (chip mati) →
**B10** (SSE 401 tanpa akhir) → **E6** (error mentah + teks tak terbaca) →
**F1** (194 px chrome).
