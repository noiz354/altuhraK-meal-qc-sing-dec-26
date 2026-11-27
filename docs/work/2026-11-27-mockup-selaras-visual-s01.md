# Selaras visual mockup — layar 01 (A3) — 2026-11-27

Status: **Berjalan (irisan terkecil selesai)** · Pemilik: opencode
Terkait: `docs/PROMPT-MOCKUP-SELARAS-VISUAL.md` · `docs/PROMPT-MOCKUP-SELARAS.md` (D1–D5) · `docs/PROMPT-MOCKUP-NO-API.md` · `docs/specs/SEQUENCES.md` §S08 · `docs/design-system/01-FITUR-DAN-LAYAR.md` §O01

## 1. Tujuan

Selaraskan `mockup/` ke `docs/inspiration/` kartu-per-kartu untuk layar 01 (O01/Audit Q1–Q4),
bukan sekadar mirip warna. Irisan terkecil: komposisi A3 (alert → KPI → tren → keputusan →
tabel → sinyal → rantai dingin → kuadran → audit) + sheet keputusan + copy mengikat
(I1/I3/I7) + perbaikan S4 (judul alert 390px).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `mockup/index.html` | screen-01 disusun ulang ke komposisi A3: `page-head` (judul + lede + chip meta + CTA oranye) + `alertbar` + 4 `kpi` + `grid-main` (grafik SVG tren 7 hari + 3 `decision` donat 0.72/0.64/0.81) + `grid-lower` (tabel 4 sekolah + `feed` sinyal + `reading` rantai dingin). Kartu kuadran 2×2 + audit dipertahankan di bawah. Copy kuadran: jenis makanan → `kuadran 1–4` (02-DOMAIN-SPEC: kuadran = bagian ompreng). Copy LOCKED alt_provider: `non-Vultr` → `selain aivokey … P1 (ADR-0008)`. |
| `mockup/styles.css` | Tambah `@font-face` Fira Sans 400/600/700/800 + Fira Code 600 (pakai `mockup/assets/fonts/`, offline). Tambah `.btn.accent` + `.link`. Tambah blok owner A3: `.page-head`, `.alertbar`, `.kpis/.kpi`, `.grid-main/.grid-lower`, `.conf` donat, `.feed/.dot`, `.reading`, `.table-foot`, `.footnote`, `.eyebrow/.decision-options/.option`. Hapus animasi entrance stagger (menyembunyikan konten di headless → KPI/keputusan hilang). Tambah breakpoint 720px: alert wrap + tombol full-width, KPI 2×2 + 28px. |
| `mockup/app.js` | Tambah `DECISIONS` (menu/redistribute/incident, salin pola inspiration: kicker advisory + meta + opsi kartu) + `openDecisionSheet()` + `markDecisionDone()` (KPI menunggu turun, tombol → `Tercatat`). Semua `data-sheet-decision` + `#decision-cta` lewat sheet; hasil catat ke audit + toast. |
| `docs/work/evidence/mockup-s01-1440.png` | Screenshot 1440px screen-01 (baru). |
| `docs/work/evidence/mockup-s01-390.png` | Screenshot 390px screen-01 (baru). |

Tidak disentuh (sengaja): token warna/font (sudah identik), struktur nav 31 layar,
`demo-data.js`, layar 02–30.

## 3. Bukti

```bash
node --check mockup/app.js && node --check mockup/demo-data.js
```
Hasil: `APP-OK`, `DEMO-OK`.

```bash
python3 -m http.server → curl 4 file mockup/
```
Hasil: `200` semua (index.html, styles.css, app.js, demo-data.js).

```bash
rg -n "fetch\(|XMLHttpRequest|WebSocket|http://|https://" mockup/
```
Hasil: kosong (exit 1). Nol jaringan dipertahankan.

```bash
rg -ni "vultr" mockup/
```
Hasil: kosong (exit 1). Tidak ada teks provider lama di render.

```bash
python3 scripts/verify_docs.py --fast
```
Hasil: `PASS: dokumen, link, spec, work log, traceability, flag, ikon, JS`.

Screenshot (Chrome headless, `?#screen-01`):

| Viewport | File | Hasil |
|---|---|---|
| 1440px | `docs/work/evidence/mockup-s01-1440.png` | alert penuh + 4 KPI + tren + 3 keputusan donat + tabel 4 sekolah + sinyal + rantai dingin + kuadran + audit |
| 390px | `docs/work/evidence/mockup-s01-390.png` | judul alert **tidak terpotong** (S4 lolos); KPI 2×2; CTA full-width; tombol Tinjau di bawah judul (sesuai pola inspiration mobile) |

Perbandingan ke `docs/inspiration/screenshots/owner-desktop.png`:

| Elemen | cocok / menyimpang | Alasan |
|---|---|---|
| page-head + CTA oranye | cocok | judul, lede advisory, 4 chip meta, `Tinjau keputusan` oranye kanan atas |
| alertbar merah muda | cocok | ikon + judul penuh + copy I1 verbatim + tombol Tinjau |
| 4 KPI | cocok | label + ikon kotak + angka 32px + delta/note; Q4 merah, insiden amber |
| tren 7 hari | menyimpang ringan | SVG statis tanpa Chart.js (mockup tanpa CDN/vendored chart); 4 garis + label Q4 31% + legend sama; hover/tooltip tidak ada |
| keputusan menunggu | cocok | 3 donat 0.72/0.64/0.81 + meta + chip bukti I1/I5 + Tinjau (merah untuk insiden) |
| tabel per sekolah | cocok | 4 baris + bar Q1–Q4 + persen mono + pill + Tinjau; `overflow-x:auto` |
| sinyal + rantai dingin | cocok | dot 8px + jam mono; kotak kuning + `48 °C` + catatan D12 |
| kuadran + audit | tambahan vs inspiration | kartu kuadran mockup lama dipertahankan (O01 butuh pemilih kuadran); audit ringkas di bawah |
| font | cocok | Fira Sans/Code lokal, KPI 32/800 |

## 4. Keputusan

- **SVG statis untuk tren, bukan Chart.js.** Mockup tanpa CDN dan tanpa vendor chart;
  4 polyline dari data inspiration (`app.js` §chart: Q1 95…94, Q4 55…31) + label nilai
  langsung di garis (I10). Alternatif (vendor chart.umd.min.js ~200KB) ditolak: ponytail,
  aset <200KB untuk sinyal buruk.
- **Hapus animasi entrance stagger.** A5 menganjurkan stagger 80–120ms, tapi di headless
  konten tertangkap `opacity:0` (KPI 2–4 dan keputusan 2–3 hilang di screenshot pertama).
  Transisi hover/sheet tetap; entrance dihapus. Bila penguji ingin stagger kembali, pakai
  `animation-fill-mode` + delay hanya di `prefers-reduced-motion: no-preference` dan
  verifikasi ulang headless.
- **S3 (segmented vs bottom nav): diputuskan untuk mockup = pertahankan nav vertikal 31
  layar yang ada.** Alasan: mockup adalah konsol demo 31 layar (`PROMPT-MOCKUP-NO-API.md`
  §7.8 memetakan prompt 1–25 → layar 01–30), bukan 3 peran inspiration. Segmented/bottom-nav
  inspiration berlaku bila mockup dipecah per peran; hari ini satu halaman hash-routing.
  Dampak: S3 tetap OPEN untuk refactor peran kelak, bukan untuk layar 01.
- **Sheet keputusan meniru pola, bukan menyalin verbatim.** Opsi disesuaikan ke data
  demo mockup (SDN 05/SMPN 41/SDN 09, Yayasan Al-Hikmah). Kicker/meta/chip I1/I3/I5
  dipertahankan kata-per-kata dari inspiration.
- **KPI 1.240 = ompreng habis (bukan sisa).** Dipertahankan dari inspiration apa adanya;
  label `Ompreng diterima` + note `12 sekolah · 4 dapur`.

## 5. Open question

- `S3` — segmented vs bottom nav untuk peran: diputuskan sementara (nav vertikal 31 layar),
  tetap OPEN bila mockup dipecah per peran. Dampak: tidak memblokir layar 01.
- `D2` (ambang confidence auto vs needs_review) — sheet menampilkan angka 0.72/0.64/0.81
  + `advisory`, tanpa klaim ambang. Dampak: tidak ada keputusan auto di mockup.
- `D12` (ambang suhu) — kartu rantai dingin hanya mencatat 48 °C + `OPEN-QUESTION D12`.
  Dampak: tidak ada vonis aman/tidak.
- `D4` (AKG) — tidak disentuh (layar 03). Dampak: tidak ada angka gizi di layar 01.
- `Q-UX1` (N menit eskalasi) — tidak disentuh (layar 14). Dampak: stepper eskalasi tidak berubah.

## 6. Yang dilewati (wajib bila ada)

- Layar 02–30 **tidak disentuh**: Dapur HP 392px (D01), Labs switch + LOCKED render ulang
  penuh (S1/S5 label `Eksperimen · data simulasi` per kartu), voice recorder (S2 tombol
  `Simpan ke antrean`), state kosong/gagal per layar (§5). Alasan: irisan terkecil layar 01
  dulu; sisanya butuh sesi sendiri. Dampak: klaim selaras visual hanya berlaku untuk
  screen-01.
- S1 (screenshot basi bertuliskan Vultr): teks di `mockup/` sudah bersih (`rg vultr`
  kosong), tapi screenshot lama di `docs/inspiration/screenshots/` belum diambil ulang.
  Dampak: §10 S1 tetap OPEN sampai screenshot inspiration dirender ulang.
- S2 (tombol `Simpan ke antrean` di voice-recorder.png): belum dibuktikan ada di kode
  inspiration yang berjalan. Dampak: tetap OPEN, butuh `rg`/uji klik terpisah.
- S5 (label simulasi di Labs/voice): kartu Labs mockup belum diberi label
  `Eksperimen · data simulasi` per kartu. Dampak: layar 30 belum lolos §7 butir 2.
- Bacaan penuh §14 (S01–S26) + §15 (M01–M25 + CAM): dibaca untuk S08/S02/S09–S10/S12
  yang menyentuh layar 01; sisanya (S03–S07, S11, S13–S26, M01–M25) belum dibaca penuh.
  Dampak: pemetaan prompt 1–25 → layar 01–30 (§9 butir 7) belum dibuat; hanya layar 01
  yang dipetakan (S08 + S12 + M03/M06).
- Test baru untuk tren SVG/sheet screen-01: tidak ada kontrak JS di
  `kitchen-qc/tests/test_prototype_contracts.py` untuk `mockup/` (kontrak itu hanya
  mengawasi `docs/inspiration/`). Dampak: regresi visual layar 01 hanya dijaga dua PNG
  di `evidence/`, bukan test otomatis.

## 7. Next step

- [ ] Layar 09/10 (D01/D02): bingkai HP 392px + kotak foto + verdict advisory (S02/S08).
- [ ] Layar 30 (Labs): switch per flag + 2 kartu LOCKED + label simulasi per kartu (S1/S5).
- [ ] Layar 02 (O02): filter 3 chip + urutan CRITICAL→WARN→INFO + 2-tap sheet (S09/S10).
- [ ] Tabel pemetaan prompt 1–25 → layar 01–30 (§9 butir 7) setelah semua layar disentuh.
- [ ] Ambil ulang screenshot inspiration yang memuat nama provider lama (S1).

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| O01 audit (F01 PARTIAL) | tanpa test otomatis — bukti visual `docs/work/evidence/mockup-s01-1440.png` + `mockup-s01-390.png` | Owner salah baca sisa Q4; keputusan revisi menu berdasar angka salah |
| Sheet keputusan (A1) | tanpa test otomatis — klik `Tinjau` → sheet → konfirmasi → audit bertambah | Keputusan tercatat tanpa konfirmasi; audit tidak bisa diinspeksi |
| Copy I1/I3/I7 | `rg -ni "vultr" mockup/` kosong + `verify_docs.py --fast` PASS | Vonis selera/keracunan dari sisa foto; klaim provider salah |
