# F11 — Golden Set Verdict (boleh tidaknya frame memberi verdict)

> **Feature ID** F11 · **Dokumen** golden set · **Versi** v1.0 · **Status** Hasil (gate GAGAL)
> **Diperbarui** 2026-11-27 · **Induk** `specs/F11-live-kitchen-monitor.md` FR-9, I11
> **Alat** `scripts/measure_live_verdict.py` · **Data** `docs/research/data/live-verdict-golden.json`
> **Biaya menjalankan M2** 18 panggilan model provider gateway (P1, ADR-0010) · **M1 gratis**

Dokumen ini menjawab satu pertanyaan produk: **bolehkah frame hasil rung memberi verdict, bukan
hanya ditampilkan?** (dulu `Q-F11-5`). Jawaban akhir: **belum** — dan ini alasan berbasis angka,
bukan kehati-hatian.

## 1. Kasus

4 foto fixture × 6 kondisi = **24 kasus**. Kondisi = resolusi penuh + 5 rung (`L4`…`L0a`).

| Sumber | Asal | Resolusi asli |
|---|---|---|
| `real_kitchen.jpg` | foto dapur (repo) | 427×640 |
| `real.heic` | foto dapur (repo) | 1280×854 |
| `real2.heic` | foto dapur (repo) | 1440×960 |
| `bokeh.jpg` | foto blur (kontrol negatif) | 2560×3200 |

Sumbernya sama dengan golden ukuran frame (`specs/F11-TEST-PLAN.md` §6) supaya satu set foto
menjawab dua pertanyaan (byte + keterbacaan).

## 2. Dua metrik

**M1 — paritas keputusan precheck (deterministik, tanpa API).**
Keputusan `precheck()` (lolos/tolak + alasan) pada frame rung harus **sama** dengan keputusan
pada resolusi penuh. Diukur dua cara:

- `raw` = `precheck()` apa adanya;
- `canon` = skor fokus dihitung pada **1024 px sisi panjang** (resize Lanczos dulu), ambang
  `FOCUS_MIN = 1.545` tetap.

**M2 — stabilitas verdict (memakai provider gateway, berbayar).**
`verdict` + `confidence` pada frame rung dibandingkan dengan verdict resolusi penuh, prompt dan
model sama (`prompt_version=f11-golden`, `VISION_MODEL`).

## 3. Hasil M1 — ambang blur **tidak** invariant-skala

| Sumber | Kondisi | fokus `raw` | fokus `canon` | `raw` | `canon` |
|---|---|---|---|---|---|
| bokeh.jpg | full | 1,401 | 1,020 | **REJECT** | REJECT |
| bokeh.jpg | L4 | 0,978 | 0,884 | REJECT | REJECT |
| bokeh.jpg | L3 | **1,775** | 0,808 | **PASS** ← salah | REJECT |
| bokeh.jpg | L2 | **1,773** | 0,806 | **PASS** ← salah | REJECT |
| bokeh.jpg | L1 | **2,674** | 0,718 | **PASS** ← salah | REJECT |
| bokeh.jpg | L0a | **4,841** | 0,607 | **PASS** ← salah | REJECT |
| real_kitchen.jpg | full → L0a | 9,17 → 18,30 | 4,48 → 2,89 | PASS semua | PASS semua |
| real.heic | full → L0a | 41,86 → 38,71 | 41,77 → 7,47 | PASS semua | PASS semua |
| real2.heic | full → L0a | 28,27 → 23,91 | 31,81 → 4,95 | PASS semua | PASS semua |

| Metrik | Hasil |
|---|---|
| M1 `raw` | **4/24 menyimpang** — foto blur **diterima** pada `L3`, `L2`, `L1`, `L0a` |
| M1 `canon` | **0/24 menyimpang** |
| Margin `focus_canon / FOCUS_MIN` di rung verdict | minimum **1,87×** (`real_kitchen`/L0a), **0 kasus** < 2× pada `L4`…`L1` |

Artinya: mengecilkan foto **menaikkan** skor Laplacian (0,98 → 4,84 pada foto blur), sehingga
`FOCUS_MIN = 1.545` yang dikalibrasi pada foto resolusi penuh **melewatkan blur** di frame kecil.
Ini bug yang tidak terlihat sebelum ada frame: pada F01 foto datang besar, jadi kasusnya jarang.

**Perbaikan yang diverifikasi (M1 `canon` = 0 menyimpang):** hitung fokus setelah resize ke
1024 px sisi panjang. Satu resize, tanpa model baru, tanpa dependency baru (Pillow sudah ada).
Konsekuensi: skor absolut berubah (real.heic penuh 41,8 tetap; L0a 38,7 → 7,5), tetapi
**keputusan** lolos/tolak menjadi stabil. `FOCUS_MIN` tidak perlu dikalibrasi ulang per rung.

## 4. Hasil M2 — verdict berubah walau confidence tidak turun

| Sumber | Kondisi | Penuh | Rung | Sama? |
|---|---|---|---|---|
| real_kitchen | L4 | PASS 0,60 | WARN 0,62 | ✗ |
| real_kitchen | L3 | PASS 0,60 | PASS 0,55 | ✓ |
| real_kitchen | L2 | PASS 0,60 | PASS 0,55 | ✓ |
| real_kitchen | L1 | PASS 0,60 | WARN 0,55 | ✗ |
| real_kitchen | L0a | PASS 0,60 | WARN 0,55 | ✗ |
| real.heic | L4 | WARN 0,10 | WARN 0,20 | ✓ |
| real.heic | L3 | WARN 0,10 | WARN 0,10 | ✓ |
| real.heic | L2 | WARN 0,10 | WARN 0,80 | ✓ |
| real.heic | L1 | WARN 0,10 | FAIL 0,95 | ✗ |
| real.heic | L0a | WARN 0,10 | WARN 0,80 | ✓ |
| real2.heic | L4 | PASS 0,20 | WARN 0,10 | ✗ |
| real2.heic | L3 | PASS 0,20 | WARN 0,10 | ✗ |
| real2.heic | L2 | PASS 0,20 | WARN 0,10 | ✗ |
| real2.heic | L1 | PASS 0,20 | WARN 0,10 | ✗ |
| real2.heic | L0a | PASS 0,20 | WARN 0,20 | ✗ |

| Metrik | Hasil | Ambang yang diminta |
|---|---|---|
| Verdict sama | **6/15 (40%)** | ≥ 14/15 (90%) |
| Confidence ratio (rung/penuh) median | **0,92** | ≥ 0,80 ✓ |
| Confidence absolut penuh | **0,10–0,60** | ≥ 0,70 agar bisa `auto` |

Dua hal yang harus dibaca bersama:

1. Verdict **berubah 60%** sementara confidence tetap ~0,92 dari baseline — model tidak
   "melemah" ketika frame dikecilkan, ia **yakin pada jawaban berbeda**. Ini mode kegagalan
   paling berbahaya untuk A1–A2, karena gate confidence tidak akan menangkapnya.
2. Baseline confidence penuh hanya **0,10–0,60**, di bawah ambang `gate()` 0,70. Artinya uji ini
   memakai konten yang **memang** tidak layak dinilai model (kafe/dapur umum, bukan ompreng
   SPPG). Jadi M2 tidak membuktikan "frame tidak bisa dinilai"; ia membuktikan **tidak ada bukti
   yang cukup**, dan menambah panggilan model tidak akan mengubahnya selama fotonya bukan
   ompreng.

## 5. Keputusan

| Pertanyaan | Jawaban |
|---|---|
| Boleh frame memberi verdict? | **Tidak.** `mode=monitoring` tetap `monitoring_only`; verdict tetap dari foto sengaja (I11 tidak dilonggarkan). |
| Yang **wajib** diperbaiki sekarang | Precheck harus menghitung fokus pada 1024 px sisi panjang (M1 `raw` 4/24 → `canon` 0/24). Ini bug, bukan preferensi. |
| Ambang rung untuk verdict (bila kelak dilonggarkan) | `L4`–`L1` (margin ≥ 2×); `L0a` tidak, karena margin turun ke 1,87× |
| Syarat minimum melonggarkan I11 | Golden **ompreng** berlabel ahli (≥ 20 kasus), M2 ≥ 90% verdict sama **dan** baseline confidence ≥ 0,70, plus evidence pada frame. Tanpa itu, laporan ini yang berlaku. |

## 6. Cara menjalankan ulang

```bash
# M1 — gratis, deterministik, dipakai sebagai gate CI
.venv/bin/python scripts/measure_live_verdict.py --check

# M2 — 18 panggilan model (P1, provider gateway); hanya untuk keputusan produk, jangan di CI
export provider gateway_API_KEY=...
.venv/bin/python scripts/measure_live_verdict.py --with-vision
```

`--check` tanpa `--with-vision` **hanya** menguji M1 (tidak memanggil jaringan). Hasil M2
disimpan di JSON yang sama supaya bisa dibandingkan antar waktu.

## 7. Batas kejujuran

- 4 foto, bukan 20 ompreng; 2 di antaranya foto dapur umum. Tidak ada label ahli.
- Satu model (`<model vision/chat terdaftar>`), satu prompt. Model lain bisa berbeda — tetapi
  argumennya tetap: tanpa label, tidak ada dasar melonggarkan I11.
- M2 dijalankan sekali (2026-11-27), bukan rata-rata beberapa seed; `temperature=0` sudah
  dipakai adaptor, tetapi penyedia tidak menjamin determinisme penuh.
- Angka 18 panggilan = 3 sumber × 6 kondisi; bokeh tidak dihitung karena precheck menolaknya.
