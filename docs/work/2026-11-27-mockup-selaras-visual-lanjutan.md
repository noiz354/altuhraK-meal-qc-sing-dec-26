# Lanjutan selaras visual — layar 02–45, S1/S2/S5, pemetaan — 2026-11-27

Status: **Selesai (irisan demo)** · Pemilik: opencode
Terkait: `docs/PROMPT-MOCKUP-SELARAS-VISUAL.md` · `docs/PROMPT-MOCKUP-SELARAS.md`
(D1–D5) · `docs/PROMPT-MOCKUP-NO-API.md` · work log sebelumnya
`docs/work/2026-11-27-mockup-selaras-visual-s01.md`

## 1. Tujuan

Lanjutkan irisan layar 01: selaraskan layar 02–30 (+ halaman Labs 31–45 dari
subagent paralel), uji ulang S1/S2/S5 dengan bukti baru, dan buat tabel pemetaan
prompt 1–25 → layar `mockup/`.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `mockup/index.html` | 02: filter 3 chip urgensi + HP lapangan (offline + 3 kartu + `Catat sinyal baru`). 03: chip `AKG belum ada — OPEN-QUESTION (D4)` + bar chart rata-rata 7 hari terurut menurun. 04: stepper −/+ + 3 radio Kondisi. 05: chip `Sampel <4`. 07: `role=status` + kunci idempoten. 09/10: bingkai HP 392px (shot + quarters + overlay; retake select + 1 tindakan + `vision.calls == 0`). 12: 3 kartu strata + alasan eksplisit per AC A01. 13: kolom penanda + baris PUTUS ditandai. 14: countdown `Eskalasi dalam 8:00` (asumsi Q-UX1, bukan keputusan) + 15: alasan disabled dinamis. 30: 13 switch + demo per flag + 2 LOCKED + label simulasi per kartu. 31–45 (subagent paralel): indeks Labs + halaman per flag (toggle sinkron, demo `data-flag-demo-always`, breadcrumb `← 30`). Copy I1: supplier-eval `tidak membuat keracunan` → `tidak ada temuan … Observasi, bukan vonis`. |
| `mockup/styles.css` | `.filter-row`, `.phone/.shot/.quarters (2 kolom di HP)/.voice/.signal/.offline/.lock`, `.switch/.lab-demo/.mock-*`, `.k3d-zones/.voice-skel/.clip-skel/.pass-skel`, `.lab.locked`; quarters HP 2 kolom (perbaikan gepeng). |
| `mockup/app.js` | Filter sinyal + sort CRITICAL→WARN→INFO + hitung kritis. `renderMenuBars()` + guard DEMO. Stepper terima + kondisi ke antrean. Chip sampel SC02. `renderNotaTotal()` + total belum final. Alasan sidak 3 strata. Countdown eskalasi 8 mnt. `FLAG_DEFAULTS` + `mealqc.flags.v1` + `renderFlags()` sinkron (toggle/demo/state/LOCKED) + perekam suara/klip sheet (timer + `Simpan ke antrean`) + aksi lab (cup/realokasi/k3d/passkey). HP lapangan handler. `on()` guard (elemen sheet dinamis). **Hapus `var DEMO=` fallback** (shadow hoisting: `var` di IIFE selalu menimpa global → DEMO kosong → rantai 0 baris; root cause 13 FAIL). `bootFromHash()` di akhir (initHash memanggil renderAll sebelum `var` tengah file). |
| `docs/work/evidence/` | 20 PNG baru: s01–s02/s09–s10/s12–s14/s30–s31/s33/s35/s37/s40–s45 + s41-on + sheet + voice (lihat §3). |

## 3. Bukti

```bash
node --check mockup/app.js && node --check mockup/demo-data.js
```
Hasil: `APP-OK`, `DEMO-OK`.

```bash
rg -n "fetch\(|XMLHttpRequest|WebSocket|http://|https://" mockup/
```
Hasil: kosong. `python3 scripts/verify_docs.py --fast` → `PASS: dokumen, link,
spec, work log, traceability, flag, ikon, JS`.

7 alur §5 (`/tmp/opencode/flow7.py`, Playwright + profil segar):

| Alur | Hasil |
|---|---|
| Rantai penuh 16→17→18→19→20→04→05→06→01 | PASS semua (audit tertulis tiap langkah) |
| Guru terima→hitung→balikin | PASS |
| Owner revisi via sheet | PASS (tanpa konfirmasi audit tidak bertambah — D4) |
| Menu tetapkan via sheet | PASS |
| Alert hentikan eskalasi | PASS |
| Auditor rantai utuh → PASS / putus → baris 5 | PASS (8 baris tampil; baris 5 ditandai PUTUS) |
| Reload antrean tetap | PASS (localStorage) |

PAGEERRORS: `NONE`. Satu-satunya 404 = `favicon.ico` (tidak memengaruhi fungsi).

Screenshot (Playwright chromium-1248, full-page):

| File | Isi |
|---|---|
| `mockup-s01-1440/390.png` | A3 penuh; 390 judul tidak terpotong |
| `mockup-s02-1440/390.png` | HP lapangan + triase filter + urutan critical→info |
| `mockup-s09-1440/390.png` | HP dapur + shot + quarters |
| `mockup-s10-1440.png` | HP retake + alasan + 1 tindakan |
| `mockup-s12-1440.png` | 3 strata + alasan + checklist 8 |
| `mockup-s13-1440.png` | rantai 8 baris |
| `mockup-s14-1440.png` | stepper + countdown |
| `mockup-s30-1440.png` | 13 switch + 2 LOCKED + label per kartu |
| `mockup-s31/s33/s35/s37/s40/s41/s42/s43/s44/s45-1440.png` | halaman per flag |
| `mockup-s41-on-1440.png` | voice ON: toggle hijau + demo muncul |
| `mockup-sheet-1440.png` | sheet Revisi menu (eyebrow + 3 opsi + advisory) |
| `mockup-voice-1440.png` | sheet perekam (timer + Simpan ke antrean) |

Perbandingan ke `docs/inspiration/screenshots/`:

| Elemen | cocok / menyimpang | Alasan |
|---|---|---|
| owner-desktop (tren/keputusan/tabel/sinyal/dingin) | cocok | sudah di work log s01 |
| lapangan-mobile (HP + offline + 3 badge + tombol) | cocok | badge Kritis/Pantau/Info + Teruskan/Konfirmasi/Catat |
| dapur-mobile (shot + quarters + voice) | cocok | quarters 2 kolom di HP (bukan 4 — 4 gepeng di 392px) |
| voice-recorder (timer + Mulai rekam + Simpan) | cocok | pola eyebrow + timer mono + 2 tombol + strip izin + hint |
| labs-desktop/flags (switch + demo + LOCKED) | cocok | switch oval hijau, payout + variance, 2 LOCKED merah muda |
| owner-mobile (S4) | cocok | judul tidak terpotong |
| tren SVG | menyimpang ringan | statis tanpa Chart.js (tanpa CDN) |
| dapur-3d (WebGL) / passkey biometrik | menyimpang | mockup tanpa three.js/WebAuthn; denah skematik + simulasi 0,9 dtk |

## 4. Keputusan

- **Hapus `var DEMO=` fallback.** Hoisting membuat global selalu tertutup;
  fallback bisu menyembunyikan demo-data gagal load (rantai 0 baris, sinyal
  kosong). Ganti: guard per-render (`if(!DEMO.batch) return`) + renderAll
  try/catch per step. Pelajaran: `memory_lesson_save` disarankan (pola
  `var X=(typeof X!==...)` di IIFE).
- **`bootFromHash()` di akhir file.** `initHash` di atas memanggil `renderAll`
  sebelum `var SIDAK_LABELS`/fungsi tengah file ter-assign (TDZ praktis untuk
  `var` tengah + function expression). Semua init DOM di akhir.
- **`on()` guard untuk listener dinamis.** Sheet `lab-rec-*`/`sheet-confirm-*`
  belum ada saat script jalan; `getElementById().addEventListener` melempar dan
  menghentikan seluruh IIFE (pernah membunuh semua render). Statis tetap langsung.
- **Quarters 2 kolom di HP.** 4 kolom × 392px menggencet label (bukti s09);
  inspiration 4 kolom di phone 392px juga sempit — mockup memilih 2 kolom.
- **Alur 31–45 milik subagent paralel** (indeks + halaman per flag). Diverifikasi:
  ikon ada semua (13/13), names 46 kunci, JS sinkron (`data-flag-demo-always`,
  `data-flag-state`, k3d/passkey handler), PASS + screenshot. Tidak ditulis ulang.
- **S3 final: nav vertikal 31→45 layar** (bukan segmented/bottom nav). Mockup adalah
  konsol hash-routing; segmented inspiration berlaku bila dipecah per peran.
- **Sheet keputusan meniru pola, bukan verbatim** (data demo mockup; kicker/meta/
  chip I1/I3/I5 kata-per-kata dari inspiration).

## 5. S1/S2/S5 — hasil uji ulang (§10)

| ID | Putusan | Bukti |
|---|---|---|
| S1 (teks Vultr di screenshot) | **TERBUKTI untuk kode; OPEN untuk PNG** | `rg -n "Vultr\|vultr" docs/inspiration/index.html app.js media-capture.js kitchen-3d.js styles.css` → kosong. `mockup/` → kosong (LOCKED: `selain aivokey … P1 (ADR-0008)`). README hanya menyebut historis (`penyedia kini aivokey, bukan Vultr`). **17 PNG di `screenshots/` belum diambil ulang** — tetap OPEN sampai render ulang. |
| S2 (`Simpan ke antrean` tanpa kode) | **TERBUKTI ADA** | `docs/inspiration/media-capture.js:75,174` (audio + video recorder) + `mockup/app.js:782` (sheet perekam, screenshot `mockup-voice-1440.png`). Klaim di prompt lama salah alamat (tombol ada di `media-capture.js`, bukan `index.html/app.js`). S2 DITUTUP. |
| S5 (label simulasi) | **DITUTUP untuk mockup; OPEN untuk 2 PNG lama** | mockup: 31× `Eksperimen · data simulasi` + sim-badge + chip topbar + label per kartu Labs 30–45 + eyebrow sheet. PNG lama `labs-flags.png`/`voice-recorder.png` tanpa label (lihat gambar user) — tetap OPEN sampai PNG diambil ulang. |
| S3 (segmented vs bottom nav) | Diputuskan: nav vertikal (§4) | — |
| S4 (judul terpotong) | DITUTUP: `mockup-s01-390.png` judul penuh | — |

## 6. Pemetaan prompt 1–25 → layar (§9 butir 7)

| # | Syarat prompt | Layar mockup | Bukti klik |
|---|---|---|---|
| 1 | Audit Q1–Q4 | 01 | kuadran + revisi sheet → audit |
| 2 | Triase sinyal | 02 | filter + 2-tap tutup → audit |
| 3 | Keputusan menu | 03 | bars + tetapkan sheet → audit |
| 4 | Terima ompreng | 04 | stepper + kondisi + selisih temuan |
| 5 | Hitung sisa | 05 | 4 kuadran + parsial + chip Sampel |
| 6 | Balikin ompreng | 06 | selisih temuan, bukan error |
| 7 | Antrean sinkron | 07 | sinkron semua + role=status |
| 8 | Pantangan siswa | 08 | siswa_ref, tanpa nama |
| 9 | QC foto | 09 | verdict + advisory + antrean |
| 10 | Retake | 10 | alasan + 1 tindakan, tanpa model |
| 11 | Nota supplier | 11 | OCR simulasi + koreksi + total belum final |
| 12 | Sidak | 12 | 3 strata + alasan + checklist 8 |
| 13 | Verifikasi rantai | 13 | utuh PASS / putus baris 5 |
| 14 | Alert + eskalasi | 14 | stepper + countdown + hentikan |
| 15 | Onboarding sekolah | 15 | 4 slot + alasan disabled |
| 16 | Pendaftaran SPPG | 16 | draft → terdaftar |
| 17 | Pendaftaran sekolah | 17 | terdaftar + kuota |
| 18 | Rute pasok | 18 | supplier → sekolah tersimpan |
| 19 | Jadwal mingguan | 19 | 3 terisi + 4 kosong + tambah 1 hari |
| 20 | Pemberangkatan batch | 20 | siap-kirim → dikirim |
| 21 | Dasar keputusan | 21 | sisa 7 hari + keluhan + biaya |
| 22 | Pengalihan berlebih | 22 | dialihkan + verifikasi suhu |
| 23 | Daftar supplier | 23 | evaluasi observasi, bukan vonis |
| 24 | Nota tercatat | 24 | tambah baris + total |
| 25 | Rekap pembayaran | 25 | tandai dibayar |
| — | Stub SPEC_ONLY | 26–29 (F02/F07/F09/F10) | OPEN-QUESTION D3/D4/D5; tidak dibangun ulang |
| — | Labs & flag | 30 + 31–45 per flag | switch + demo + 2 LOCKED |

## 7. Open question

- `D2` ambang confidence — sheet tampilkan angka + advisory, tanpa auto. Dampak: tidak ada keputusan otomatis.
- `D12` ambang suhu — kartu rantai dingin hanya mencatat. Dampak: tidak ada vonis.
- `D4` AKG — chip OPEN-QUESTION, bukan angka. `Q-UX1` N eskalasi — countdown asumsi 8 mnt berlabel bukan keputusan.
- S1/S5 untuk 17 PNG lama — OPEN sampai screenshot diambil ulang (butuh sesi render + perangkat).

## 8. Yang dilewati

- State kosong/gagal per layar (§5: skeleton shimmer, empty, errorbox) — pola ada di
  inspiration, belum disalin ke mockup. Dampak: layar mockup tanpa skeleton/gagal;
  dicatat, bukan diklaim.
- Bacaan penuh S01–S26/S15 M01–M25: dibaca untuk S08/S02/S09–S10/S12/S01/S13 yang
  menyentuh layar; sisanya ringkas via §14–§15 prompt visual. Dampak: nuansa journey
  non-Owner tidak diverifikasi baris-per-baris.
- Test otomatis untuk mockup: tidak ada (kontrak `test_prototype_contracts.py`
  hanya mengawasi `docs/inspiration/`). Regresi dijaga 20 PNG + flow7 Playwright
  (manual, bukan CI). Dampak: perubahan tanpa screenshot bisa lolos.
- `memory_lesson_save` untuk hoisting-`var`-shadow dan init-atas: disarankan,
  belum ditulis (butuh tool memory). Dampak: pola salah bisa terulang.

## 9. Next step

- [ ] Salin state kosong/memuat/gagal inspiration ke layar mockup utama.
- [ ] Ambil ulang 17 PNG `docs/inspiration/screenshots/` (tutup S1/S5).
- [ ] Tulis `memory_lesson_save` hoisting + init-terakhir.
- [ ] Pertimbangkan test kontrak ringan untuk mockup (toggle per flag, S2, S5).

## 10. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| O01 audit | `flow7.py` alur 01 + `mockup-s01-1440.png` | salah baca sisa Q4 |
| O02 triase | `flow7.py` + `mockup-s02-1440.png` | sinyal kritis tenggelam |
| D01/D02 foto | `flow7.py` + `mockup-s09/s10-1440.png` | verdict tanpa evidence |
| Labs/S5 | `mockup-s30/s41-on-1440.png` + `rg Eksperimen` 31 hit | klaim simulasi sebagai nyata |
| Rantai A02 | `flow7.py` 13 utuh/putus | putus tidak terdeteksi |
| 16–25 rantai Must | `flow7.py` alur 0 | rantai cerita putus |
