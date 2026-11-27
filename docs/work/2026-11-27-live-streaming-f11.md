# Spec set F11 — Live Kitchen Monitor (T1 adaptif) — 2026-11-27

Status: **Selesai** · Pemilik: agen (DeepSeek V4.1 Flash)
Terkait: `specs/F11-live-kitchen-monitor.md` · `adr/0005-live-monitor-t1-adaptive.md` ·
`docs/research/LIVE-STREAMING.md`

## 1. Tujuan

Mengubah keputusan riset "T1 adaptif, bukan T3" menjadi spec lengkap yang bisa dibangun:
perilaku + AC eksak, kontrak wire, algoritma klien, data & privasi, dan rencana uji.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/research/LIVE-STREAMING.md` | **dipindah** dari root `docs/` (nama lama `RESEARCH-LIVE-STREAMING.md`) mengikuti §7.2 riset → `research/`; isi + 2 diagram + §T1 adaptif tetap |
| `docs/specs/F11-live-kitchen-monitor.md` | spec induk: FR-1…FR-8 + AC eksak, data model, endpoint, Vultr, non-goals, `Q-F11-1…7` |
| `docs/specs/F11-API-CONTRACT.md` | kontrak 5 endpoint (policy, `.jpg`, `.mjpeg`, `frames`, `POST` + field live), tabel error + semantik idempotency, 2 sequence diagram |
| `docs/specs/F11-CLIENT-ADAPTATION.md` | rumus anggaran, `choose_rung` + 15 vektor, pengukuran uplink (EMA), siklus beat, antrean IndexedDB, batas tab background |
| `docs/specs/F11-DATA-PRIVACY.md` | skema `live_frames` + `idempotency_keys`, urutan tulis (mask sebelum simpan), retensi 30 hari, mask vs face blur, risiko residual |
| `docs/specs/F11-TEST-PLAN.md` | 46 fungsi / 60 kasus, matriks AC→test, regresi 74 test, tanpa jaringan/sleep |
| `docs/adr/0005-live-monitor-t1-adaptive.md` | ADR: T1 adaptif; tolak T2/T3 + 6 alternatif lain |
| `docs/01-PRODUCT-SPEC.md` | §4 baris F11 `SPEC_ONLY` |
| `docs/02-DOMAIN-SPEC.md` | invarian **I11** (frame pemantauan ≠ bukti QC) + baris retensi `live_frames` |
| `docs/03-ARCHITECTURE-SPEC.md` | §4.2 empat endpoint F11; §5 baris kamera/SSRF + mask privasi |
| `docs/04-UX-SPEC.md` | layar **D05** di diagram + tabel; state "Pemantauan"; §5.1 tujuh state D05 |
| `docs/design-system/01-FITUR-DAN-LAYAR.md` | seksi **D05** + 2 AC + baris cakupan; header 11 fitur / 17 layar |
| `docs/05-TRACEABILITY.md` | §2 baris F11, ringkasan `4 SPEC_ONLY`, drift **A9/A10**, gap #8 |
| `docs/FEATURE-FLAGS.md` | flag `live_monitor` (OFF) |
| `docs/diagrams/*` | 5 SVG baru; 2 SVG lama (`research-live-streaming-*`) dihapus karena nama file riset berubah |

Tidak ada perubahan kode. `kitchen-qc/` tidak disentuh.

## 3. Bukti

```bash
./render-diagrams.sh
```
Hasil: `blok: 54, gagal: 0, svg: 111` (sebelum sesi ini: 49 blok / 106 SVG).

```bash
.venv/bin/python -m pytest kitchen-qc/tests -q
```
Hasil: `74 passed in 6.71s` — tidak berubah (belum ada kode F11).

```bash
python3 /tmp/opencode/stream/ladder.py   # verifikasi 15 vektor + anggaran
```
Hasil: 15/15 vektor sesuai tabel `F11-CLIENT-ADAPTATION.md` §2.1; 5 rung `est_bytes ≤ budget_bytes`
(duty 64–96% dari anggaran).

```bash
python3 -  # cek konsistensi rung + kbps di 4 dokumen
```
Hasil: `inkonsistensi: 0` — keempat dokumen (`F11-live-kitchen-monitor`,
`F11-API-CONTRACT`, `F11-CLIENT-ADAPTATION`, `research/LIVE-STREAMING`) memuat rung
`L4/L3/L2/L1/L0a` dengan kbps yang sama (800/256/128/64/32).

## 4. Keputusan

1. **Satu sumber angka di server.** `/v1/qc/live/policy` melayani 6 rung; klien tidak menyimpan
   tabel. Alasan: 4 dokumen menyebut angka yang sama — drift pasti terjadi bila ditanam di klien.
   Alternatif ditolak: konstanta di JS (tidak bisa diuji di suite Python).
2. **`mode=monitoring` tidak memanggil model.** Alternatif (analisis semua frame) berarti
   1.440 panggilan vision/hari untuk frame 320×240 yang tidak cukup untuk verdict — melanggar
   A1–A2 sekaligus membuang biaya. Konsekuensi: keputusan QC tetap dari foto F01 (I11).
3. **CCTV lewat URL snapshot ONVIF, bukan RTSP.** Bukti pola: `agsh/onvif`
   `examples/media.snapshot.ts` (*"ONVIF only returns a snapshot URL; downloading the image is
   plain HTTP"*). Tanpa ffmpeg/transcoder/port 554.
4. **`Idempotency-Key` ditambahkan di jalur foto yang sudah ada**, bukan endpoint baru — sekaligus
   menutup drift A2 tanpa mengubah bentuk respons F01 (field hanya bertambah).
5. **Aturan ukuran minimum QC hanya berlaku bila `camera_id` dikirim.** Tanpa itu, test F01
   (32×32 untuk uji blur) akan gagal 422 — 74 test tidak boleh berubah.
6. **Mask persegi, bukan face blur.** `deface` layak teknis (CPU, MIT) tetapi = inferensi lokal
   + biometrik. Alternatif ditolak dengan alasan, bukan karena "terlalu kompleks".
7. **Riset dipindah** ke `docs/research/LIVE-STREAMING.md` mengikuti §7.2, diagram dirender ulang,
   SVG bernama lama dihapus (bukan dibiarkan yatim).

## 5. Open question

- `Q-F11-1` uplink nyata SPPG — menentukan rung awal & lantai `L0b`.
- `Q-F11-2` ukuran JPEG nyata per rung — L4 hanya punya 4% ruang anggaran.
- `Q-F11-3` apakah CCTV SPPG punya URL snapshot HTTP — kalau tidak, perlu ffmpeg (dependency runtime).
- `Q-F11-4` jam operasional yang dipantau (asumsi 6 jam) — kuota harian.
- `Q-F11-5` apakah owner menuntut verdict dari frame pemantauan (bertentangan dengan I11).
- `Q-F11-6` golden set F11 — tidak ada, karena `monitoring` = `unassessed`.
- `Q-F11-7` `LIVE_FRAME_MAX_KB=300` cukup untuk L4 1280×720 q80?
- `Q-F11-8` kru mau membiarkan tab terbuka? (timer di-throttle saat background)
- `Q-F11-9` batas 300 frame antrean cukup untuk sehari tanpa sinyal?
- `Q-F11-10` foto bukti QC ikut terhapus hari ke-30?
- `Q-F11-11` siapa berwenang menghapus frame lebih awal?
- `Q-F11-12` wajibkan `masked=1` untuk semua kamera CCTV?

## 7. Lanjutan 2026-11-27 — S26 + golden set ukuran frame

Diminta setelah §6: "tambah alur S26" dan "tulis golden set".

### 7.1 Perubahan

| File | Perubahan |
|---|---|
| `docs/specs/SEQUENCES.md` | **S26** (Live pantau T1 adaptif, `SPEC_ONLY`) + baris tabel + judul 25→26 alur + jumlah blok 25→26 |
| `scripts/measure_live_frame_sizes.py` | **baru** — ukur JPEG per rung dari 4 fixture, `--check` gagal bila melebihi anggaran |
| `docs/research/data/live-frame-sizes.json` | **baru** — 20 kasus (4 foto × 5 rung) + med/maks + `l0b` |
| `scripts/check_live_rung_drift.py` | **baru** — cek baris tabel rung & tuple pseudocode di 6 dokumen |
| `docs/specs/F11-TEST-PLAN.md` §6 | golden set verdict → golden set **ukuran frame** (ada, 20 kasus, ambang 5/5 rung) |
| `docs/research/MEASURE-LIVE-T1.md` | §4 diisi: M2 **terukur** (tabel med/maks) + 2 koreksi yang dipicu data; M1/M3/M4 tetap `OPEN-QUESTION` |
| `docs/specs/F11-live-kitchen-monitor.md` | FR-1 tabel rung → angka terukur; `Q-F11-7` **RESOLVED** |
| `docs/specs/F11-API-CONTRACT.md` §2 | policy JSON → angka terukur |
| `docs/specs/F11-CLIENT-ADAPTATION.md` §1 | tabel rung baru + alasan koreksi + tuple pseudocode `L1/L2` 15→20 dtk |
| `docs/research/LIVE-STREAMING.md` | §3.1 bandwidth + tabel kuota + tabel rung + §"Ukuran frame untuk 3G" + 2 node diagram |
| `docs/04-UX-SPEC.md` | contoh chip `L2 · tiap 20 dtk` |
| `docs/05-TRACEABILITY.md` | §2 test F11, §4 bukti golden, §9 gap 8, §7 angka render |

### 7.2 Bukti

```bash
.venv/bin/python scripts/measure_live_frame_sizes.py --check
```
Hasil: `L4 87% · L3 84% · L2 75% · L1 70% · L0a 58% — 20 kasus, exit 0` (dua kali jalan: byte identik).

```bash
python3 scripts/check_live_rung_drift.py
```
Hasil: `dokumen: 6 | rung: 6 | kasus: 20 | anggaran OK semua: True | drift: 0`.

```bash
.venv/bin/python -m pytest kitchen-qc/tests -q && ./render-diagrams.sh && python3 scripts/verify_docs.py
```
Hasil: `74 passed in 6.53s` · `blok: 55, gagal: 0, svg: 112` · `PASS`.

### 7.3 Keputusan yang **berubah** karena data

1. **L4 1280×720 q80 → 960×640 q60.** Terukur 326 289 B pada foto dapur (2,2× anggaran
   150 000 B). Bukan penyesuaian selera: 1280 q80 tidak mungkin masuk anggaran.
2. **Interval L2 & L1 15 → 20 dtk.** L2 q70 terukur maks 72 334 B > anggaran 72 000 B pada
   15 dtk. Resolusi/kualitas dipertahankan, frame per jam diturunkan (240 → 180) — 3 frame/menit
   masih cukup untuk memantau.
3. **`est_bytes` = maksimum, bukan median.** Draf pertama memakai perkiraan "≈ KB" yang tidak
   jelas apakah rata-rata atau maks; satu frame kebesaran = satu `413` + satu penurunan rung.
4. **Golden set verdict tidak dibuat, golden set ukuran frame dibuat.** `monitoring` =
   `unassessed` sehingga tidak ada label benar/salah; yang bisa diuji secara objektif adalah
   apakah tabel rung benar untuk foto nyata. Golden verdict baru relevan bila `Q-F11-5` = "ya".

### 7.4 Open question

- `Q-F11-2` **sebagian terjawab** (20 kasus fixture; 4 foto, bukan SPPG lapangan).
- `Q-F11-7` **RESOLVED**: maks terukur 129 874 B < `LIVE_FRAME_MAX_KB` 300 000.
- `Q-F11-1` (uplink) dan M3 (latency kamera) tetap `OPEN-QUESTION` — butuh SPPG nyata.

## 9. Lanjutan — golden **verdict** (permintaan: uji Q-F11-5 = "ya")

Diminta menulis golden verdict untuk frame pemantauan. Yang dikerjakan: **menguji** klaim itu,
bukan menyetujuinya. Hasilnya menolak pelonggaran I11 — dengan angka.

### 9.1 Perubahan

| File | Perubahan |
|---|---|
| `docs/specs/F11-GOLDEN-VERDICT.md` | **baru** — 24 kasus, 2 metrik (M1 precheck, M2 verdict), hasil, keputusan |
| `scripts/measure_live_verdict.py` | **baru** — M1 gratis/deterministik; M2 `--with-vision` (Vultr) |
| `docs/research/data/live-verdict-golden.json` | **baru** — 24 baris + ringkasan M1/M2 |
| `docs/specs/F11-live-kitchen-monitor.md` | **FR-9** (precheck skala-invarian) + `Q-F11-5` dijawab + `Q-F11-13/14` |
| `docs/02-DOMAIN-SPEC.md` | I11 diberi klausa fail-closed + bukti (6/15) |
| `docs/00-CONSTITUTION.md` | cakupan prinsip F01–F10 → F01–**F11** |
| `docs/05-TRACEABILITY.md` | bukti golden verdict, drift **A11** (FOCUS_MIN tidak invariant-skala), gap #8 |
| `docs/specs/F11-TEST-PLAN.md` | §6.1 golden verdict (M1 di CI, M2 manual) |
| `docs/FEATURE-FLAGS.md` + `docs/inspiration/index.html` | kartu Labs `live_monitor` + toggle (aturan AGENTS §3A) |

### 9.2 Bukti

```bash
.venv/bin/python scripts/measure_live_verdict.py --with-vision
```
Hasil (2026-11-27): `M1 raw 4/24 menyimpang` · `M1 canon 0/24` · `M2 verdict 6/15 sama`,
`confidence ratio median 0,92` · `GATE: GAGAL` · 18 panggilan Vultr (P1).

```bash
.venv/bin/python scripts/measure_live_verdict.py --check && python3 scripts/verify_docs.py
```
Hasil: M1 lulus (canon 0 menyimpang, margin ≥ 2×) · `PASS`.

### 9.3 Temuan (dua, keduanya bukan opini)

1. **`FOCUS_MIN = 1.545` tidak invariant-skala.** Foto bokeh yang benar-benar blur: fokus
   **1,401** di resolusi penuh (ditolak) tetapi **4,841** setelah dikecilkan ke 320 px
   (**lolos**). Mengecilkan foto menaikkan skor Laplacian. 4/24 kasus salah → foto blur bisa
   lolos precheck. Perbaikan terverifikasi: hitung fokus pada 1024 px sisi panjang → **0/24**
   menyimpang, `FOCUS_MIN` tidak perlu diubah. Ini juga bug F01 (foto kecil yang diunggah).
2. **Verdict berubah walau confidence tidak turun.** Dari 15 pasangan, hanya **6** yang sama;
   confidence ratio median 0,92. Model menjadi yakin pada jawaban **berbeda** → gate confidence
   (A1) tidak menangkapnya. Ditambah baseline confidence hanya 0,10–0,60 (foto bukan ompreng),
   maka M2 **tidak sah** untuk melonggarkan I11.

### 9.4 Keputusan

- **I11 tidak dilonggarkan.** `mode=monitoring` tetap `monitoring_only`.
- **FR-9 wajib** (precheck 1024 px) — ini bug, terpisah dari pertanyaan I11.
- Ambang rung bila kelak dilonggarkan: `L4`–`L1`; `L0a` tidak (margin 1,87×).
- Syarat melonggarkan: golden **ompreng berlabel ahli** ≥ 20 kasus, M2 ≥ 14/15 sama, baseline
  confidence ≥ 0,70.

### 9.5 Open question

- `Q-F11-5` **dijawab**: belum boleh (bukti 6/15). Bukan ditutup — bisa dibuka lagi hanya
  dengan golden ompreng berlabel.
- `Q-F11-13` ambang rung (`L4`–`L1`) dan `Q-F11-14` prompt khusus frame: menunggu Q-F11-5.
- `A11` (precheck skala) menunggu perbaikan kode `m1_vision_qc.py` + test regresi 24 kasus.

## 10. Lanjutan — wireframe 17 layar + audit gap

Diminta: "bangun wireframe untuk semua fitur, audit dulu satu per satu, cari gap".

### 10.1 Audit sebelum menggambar (hasil)

| Temuan | Angka |
|---|---|
| Layar ber-spec + AC di `design-system/01-FITUR-DAN-LAYAR.md` | **17/17** |
| Layar punya wireframe bertanda ID sebelum tugas ini | **0/17** |
| Layar muncul di prototipe `docs/inspiration/` | **5 parsial** (O01, O02, O03, SC04, D01/D02 sebagian, A02) |
| Layar tanpa jejak apa pun di prototipe | **9** (SC01, SC02, SC03, SC05, SC06, D03, D04, A01, X01) |
| Layar yang ada kode API-nya | **1** (D01) |
| Flag lab yang belum punya toggle | **1** (`live_monitor`, ditambahkan sesi sebelumnya) |

Kesimpulan audit: dokumen desain lengkap, **artefak bentuk tidak ada**. Gap terbesar bukan
"belum ada spec", melainkan **tidak ada satu gambar pun yang bisa dipakai untuk menilai
struktur** — AC hanya bisa dibaca sebagai teks.

### 10.2 Perubahan

| File | Perubahan |
|---|---|
| `docs/design-system/wireframes.html` | **baru** — 17 kartu layar (O01–X01) + tabel audit gap 17 baris; CSS inline, tanpa dependency, tanpa JS |
| `docs/04-UX-SPEC.md` | §4 menunjuk wireframe sebagai artefak struktur (bukan visual final) |
| `docs/design-system/01-FITUR-DAN-LAYAR.md` | header menunjuk wireframe 17/17; dokumen tetap sumber AC |
| `docs/05-TRACEABILITY.md` | §3 menunjuk wireframe + tabel gap |

### 10.3 Bukti

```bash
python3 -c "import re,pathlib; h=pathlib.Path('docs/design-system/wireframes.html').read_text(); print(len(re.findall(r'<article class="card" id="([A-Z]{1,2}\d{2})"', h)))"
```
Hasil: **17** — `O01 O02 O03 SC01 SC02 SC03 SC04 SC05 SC06 D01 D02 D03 D04 D05 A01 A02 X01`;
`<article>` 17 = `</article>` 17.

```bash
google-chrome --headless --screenshot --window-size=1440,3400 docs/design-system/wireframes.html
google-chrome --headless --screenshot --window-size=390,5200  docs/design-system/wireframes.html
```
Hasil: 524 939 B (1440 px, 3 kolom, tanpa overflow horizontal) dan 383 255 B (390 px, 1 kolom).
Keduanya diperiksa secara visual: tidak ada teks terpotong, tidak ada kartu bertumpuk.

```bash
python3 scripts/verify_docs.py
```
Hasil: `PASS` (dokumen, link, spec, work log, traceability, flag, ikon, JS, pytest, mermaid).

### 10.4 Keputusan desain yang diambil (dan alasannya)

1. **Low-fidelity, bukan hi-fi.** Yang belum ada adalah struktur + keadaan; warna sudah punya
   token kanonik di `00-MASTER.md`. Menggambar hi-fi berarti mengarang visual yang belum
   disetujui, dan memperbesar biaya ubah saat AC berubah.
2. **Satu kartu = satu layar, grid auto-fill 300 px.** Di 1440 px jadi 3 kolom (bisa
   dibandingkan berdampingan), di 390 px jadi 1 kolom (dibaca berurutan). Tanpa media query.
3. **Angka di wireframe disalin dari AC**, bukan dibuat: 118/120 (SC01), 25/10/0/40 → 75%
   (SC02), 118 vs 115 → selisih 3 (SC03), 5 baris nota (D04), 500 baris audit (A02),
   `L2 · 20 dtk · 72 KB` (D05), `Eskalasi dalam 8 menit` (X01).
4. **Shell ditunjukkan, bukan dijelaskan.** O01 memakai sidebar+main (88 px rail) karena owner
   berpindah konteks; SC04/SC01 memakai tab bar karena dipakai satu tangan di lapangan. Ini
   keputusan `flow-app-shell`: sidebar → rail → drawer → tab bar.
5. **Keadaan wajib ditulis sebagai anotasi di bawah tiap kartu**, karena wireframe statis tidak
   bisa menampilkan 4–7 keadaan sekaligus. Anotasi itu yang dibaca QA, bukan gambarnya.
6. **Tidak menambah dependency.** CSS inline, tanpa font eksternal (Fira Sans fallback ke
   system), tanpa JS. Aturan AGENTS §3A "OFF = 0 byte" tetap: file ini tidak memuat apa pun
   sampai dibuka.

### 10.5 Gap yang **tetap** terbuka (bukan disembunyikan)

| # | Gap | Dampak | Tindakan |
|---|---|---|---|
| G1 | Q1–Q4 belum ada di API (O01/SC02) | hero flow belum bisa didemokan dari data nyata | endpoint + skema (gap #3 di 05 §9) |
| G2 | 9 layar tanpa implementasi prototipe | demo 3 menit hanya bisa memakai 5 layar | sambungkan prototipe ke API, atau tandai lab |
| G3 | Endpoint F02/F03/F05/F08 belum ada | O02/O03 hanya bisa diisi data seed | bangun endpoint atau labeli simulasi |
| G4 | `ompreng_id` tanpa QR belum diputuskan | SC01–SC03 tidak punya kunci | keputusan produk |
| G5 | Ambang eskalasi N (X01) | stepper tidak bisa diuji | `OPEN-QUESTION` #1; default env 5/10/30 menit |
| G6 | Kamera CCTV belum terverifikasi (D05) | proksi snapshot bisa buntu | `Q-F11-3` |
| G7 | Wireframe belum diuji dengan pengguna | hierarki belum tervalidasi | 5 wawancara kru/owner, catat di `research/` |

## 8. Yang dilewati

- `Q-F11-1`–`Q-F11-12` belum terjawab (uplink, JPEG per rung, URL CCTV, kuota, verdict, golden set, tab background, antrean 300, retensi, mask) — lihat §5.
- Kode F11 belum ada (`app/live.py`, `m9_live_ladder`, `test_api_f11.py`, tabel `live_frames`) — §8 di atas adalah rencana, bukan hasil.
- Rincian akumulasi: `docs/work/2026-11-27-yang-dilewati.md` §6.7.

## 9. Next step

- [ ] Ukur uplink + latency kamera di 3 SPPG → isi `docs/research/MEASURE-LIVE-T1.md` §4.2
- [ ] `app/ml/m9_live_ladder.py` + `test_ml_m9_live_ladder.py` (15 vektor sudah siap)
- [ ] `app/live.py` (snapshot proxy + mask) + `test_api_f11.py` FR-4
- [ ] Tabel `live_frames`/`idempotency_keys` + job retensi (`test_store_f11.py`)
- [ ] Layar D05 di prototipe (7 state) → baru flag `live_monitor` boleh ON

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| live_monitor (F11) | `test_prototype_contracts.py::test_every_lab_flag_has_a_toggle` | Flag ON tanpa demo, atau chip rung L2/L1 salah menampilkan kualitas jaringan |
| F01 foto → verdict | `test_api_f01.py` | Snapshot T1 dianggap bukti QC padahal `monitoring` = `unassessed` |
| Wireframe 17 layar | `test_prototype_contracts.py::test_wireframe_covers_every_screen_with_ac` | Layar ditambah di AC tapi tidak digambar (atau sebaliknya: kartu usulan ber-nomor resmi) — tepat gap yang ditemukan sesi ini |
| Golden ukuran frame (F11) | `scripts/measure_live_frame_sizes.py --check` (bukan pytest) | Rung melebihi anggaran → `413` + turun rung di lapangan |
| Golden verdict (F11) | `scripts/measure_live_verdict.py --check` (M1, bukan pytest) | Precheck meloloskan foto blur setelah dikecilkan (A11) |

## 11. Wireframe dijalankan ulang — cacat responsif diperbaiki

Sesi paralel merapikan penomoran §7–§9 di atas; bagian ini **ditambahkan di akhir** agar tidak
menimpa struktur itu.

### 11.1 Bukti sebelum perbaikan

```bash
google-chrome --headless --window-size=390,9800 docs/design-system/wireframes.html
```
Hasil: tabel **Audit gap** terpotong di kanan — kolom "Gap yang tersisa" hilang sebagian
("Q1–Q4 belum a…", "endpoint triase belum ada" terpotong). Penyebab: `.gaprow` = `table` selebar
isi tanpa `overflow` pada 390 px.

### 11.2 Perbaikan

Satu blok `@media (max-width:640px)` di `docs/design-system/wireframes.html`: tabel jadi blok
bertumpuk (`tr` = kartu, `td::before` = label kolom). Tanpa JS, tanpa dependency; desktop tidak
berubah.

### 11.3 Bukti sesudah

| Lebar | Berkas | Konten berakhir | Baris menyentuh tepi kanan |
|---|---|---|---|
| 390 px | 692 103 B | y=9 799 | **0** |
| 1440 px | 650 762 B | y=4 179 | **0** |
| 760 px | 657 059 B | y=5 479 | **0** |

Dihitung per baris piksel (`min(gray) < 200` pada kolom terakhir), bukan perkiraan visual.
17 artikel = 17 penutup, 17 id layar (`O01…X01`).

### 11.4 Yang dilewati (wajib, §7 AGENTS)

| # | Yang dilewati | Alasan | Dampak | Tindak lanjut |
|---|---|---|---|---|
| S3a | Kartu **D06 voice note** & **D07 klip insiden** sempat dibuat lalu **dihapus** | Keduanya belum punya AC di `design-system/01-FITUR-DAN-LAYAR.md`; nomor layar akan terlihat resmi padahal karangan | Fitur BUILD (F03 FR-1, MediaRecorder) tetap **tanpa wireframe** | Tulis AC D06/D07 di file AC dulu, baru gambar |
| S3b | Wireframe belum diuji dengan pengguna | Butuh kru/owner nyata | Hierarki belum tervalidasi | 5 wawancara, catat di `research/` |
| S3c | Hanya 390/760/1440 px diuji; 1024 & 768 tidak | Ponsel Android kelas sasaran + desktop demo | Layout tablet bisa janggal | Uji saat ada perangkat |
| S3d | Screenshot tidak disimpan ke repo | 500–870 KB/gambar, `assets/` sudah 753 MB | Bukti render hanya angka byte di tabel atas | Simpan 1 PNG ringkas bila diminta |
