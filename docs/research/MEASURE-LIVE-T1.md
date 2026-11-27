# MEASURE — Live T1 (uplink, ukuran frame, latency kamera)

Status: **Sebagian** — M2 terukur (fixture), M1/M3/M4 belum · Diperbarui 2026-11-27 · Menjawab `Q-F11-1`, `Q-F11-2`, `Q-F11-7`
Terkait: `specs/F11-live-kitchen-monitor.md` · `specs/F11-CLIENT-ADAPTATION.md` §1–§3

Dokumen ini adalah **protokol pengukuran**, bukan hasil. Tidak ada angka di sini yang boleh
dikutip sebagai hasil sampai tabel §4 terisi dengan perangkat nyata. Angka rung di spec adalah
**estimasi** dan ditandai demikian.

## 1. Yang harus diukur (dan mengapa)

| # | Besaran | Dipakai untuk | Tanpa ini |
|---|---|---|---|
| M1 | uplink kbps saat jam masak | rung awal, lantai `L0b` | rung hanya dari tebakan `effectiveType` |
| M2 | ukuran JPEG per (long_edge, quality) | `est_bytes` di tabel rung | L4 bisa langsung turun karena 4% ruang |
| M3 | latency `GET` snapshot kamera (ms) | timeout 3 dtk, `X-Camera-Latency-Ms` | timeout bisa terlalu ketat/longgar |
| M4 | rasio kuota harian (MB per 6 jam) | klaim §3.1 riset | kuota hanya aritmetika |

## 2. Alat

```bash
# M3 — latency kamera, 10 kali, tanpa menyimpan gambar
for i in $(seq 10); do
  curl -sS -o /dev/null -w "%{time_total} %{size_download}\n" \
    -H "X-Api-Key: $QC_API_KEY" "http://localhost:8000/v1/qc/live/cctv1.jpg"
done
```

```bash
# M2 — ukuran JPEG per rung (otomatis; menulis JSON + exit 1 bila ada rung melebihi anggaran)
.venv/bin/python scripts/measure_live_frame_sizes.py --check
```

```bash
# M1 — uplink: unggah 1 frame berukuran diketahui, ukur durasi
curl -sS -o /dev/null -w "upload_s=%{time_total}\n" \
  -H "X-Api-Key: $QC_API_KEY" -F "file=@rung-640-70.jpg" \
  http://localhost:8000/v1/qc/photos
# uplink_kbps = (bytes * 8) / upload_s / 1000
```

Untuk mensimulasikan 3G tanpa keluar rumah: Chrome DevTools → Network → **Slow 3G**
(400 ms RTT, 400 kbps down, 400 kbps up) dan **Fast 3G**. Catat nama preset di tabel, jangan
menyebut "3G" tanpa preset.

## 3. Syarat sah

- Minimal **3 lokasi** SPPG berbeda (bukan 1 kantor), karena uplink sangat bervariasi.
- Diukur pada **jam masak** (04:00–10:00), bukan malam.
- HP yang dipakai: spesifikasi kelas sasaran (RAM 2–4 GB, Android €200). Catat model.
- Setiap baris butuh **10 sampel**; laporkan median + min/max, bukan rata-rata saja.
- Jangan menyimpan foto dapur nyata ke repo (P4). Simpan hanya angka + nama file sementara
  yang dihapus setelah pengukuran.

## 4. Tabel hasil

### 4.1 M2 — ukuran frame per rung: **SUDAH DIUKUR** (fixture, 2026-11-27)

Sumber tunggal: `scripts/measure_live_frame_sizes.py` → `docs/research/data/live-frame-sizes.json`
(4 foto × 5 rung = 20 kasus; JPEG `optimize=True`; `thumbnail(long_edge)`; `exif_transpose`).

| long_edge | quality | rung | median (B) | **maks (B)** | anggaran (B) | % |
|---|---|---|---|---|---|---|
| 960 | 60 | L4 | 72 671 | **129 874** | 150 000 | 87% |
| 640 | 75 | L3 | 57 887 | **80 326** | 96 000 | 84% |
| 640 | 70 | L2 | 51 933 | **72 334** | 96 000 | 75% |
| 480 | 60 | L1 | 25 081 | **33 773** | 48 000 | 70% |
| 320 | 55 | L0a | 11 847 | **13 815** | 24 000 | 58% |

Dua koreksi yang dipicu data ini (bukan selera):

1. **1280 px q80 tidak layak.** Pada foto dapur yang sama, 1280 q80 = **326 289 B** — 2,2×
   anggaran L4 (150 000 B). L4 diturunkan ke **960 px q60** (129 874 B).
2. **L2 q70 tidak muat di interval 15 dtk.** 72 334 B > 72 000 B. Interval L2/L1 dinaikkan ke
   **20 dtk**, bukan kualitasnya diturunkan: 3 frame/menit masih cukup untuk memantau, sedangkan
   menurunkan q mengurangi keterbacaan ompreng.

### 4.2 M1/M3/M4 — **BELUM DIUKUR** (butuh lokasi SPPG)

> **Jujur (2026-11-28):** di workspace ini tidak ada perangkat SPPG nyata, tidak ada kamera
> CCTV `QC_CAMERAS` yang terisi, dan tidak ada foto dapur lapangan (P4). Yang terukur di
> bawah ini berasal dari **fixture di repo** (`kitchen-qc/tests/fixtures/real_kitchen.jpg`,
> `real*.heic`, `bokeh.jpg`) — bukan foto SPPG. M1 (uplink lapangan), M3 (latency kamera
> nyata), dan M4 (kuota 6 jam di SPPG nyata) tetap `OPEN-QUESTION (Q-F11-1/Q-F11-2)`.

| SPPG | Lokasi | Waktu | Preset/operator | M1 uplink median (kbps) | M3 latency median (ms) | M4 kuota 6 jam (MB) |
|---|---|---|---|---|---|---|
| (belum — butuh perangkat SPPG) | — | — | — | `OPEN-QUESTION (Q-F11-1)` | `OPEN-QUESTION (Q-F11-2 sisa)` | 78 (L2, aritmetika) |

#### M1/M3/M4 protokol siap pakai (tanpa perangkat, bisa dijalankan saat ada kamera)

```bash
# M3 — latency kamera, 10 kali, tanpa menyimpan gambar (butuh QC_CAMERAS terisi)
for i in $(seq 10); do
  curl -sS -o /dev/null -w "%{time_total} %{size_download}\n" \
    -H "X-Api-Key: $QC_API_KEY" "http://localhost:8000/v1/qc/live/cctv1.jpg"
done
# Median dari 10 baris = M3 median (ms). Simpan ke tabel §4.2, hapus gambar sementara.

# M1 — uplink: unggah 1 frame berukuran diketahui, ukur durasi (di SPPG nyata)
curl -sS -o /dev/null -w "upload_s=%{time_total}\n" \
  -H "X-Api-Key: $QC_API_KEY" -F "file=@rung-640-70.jpg" \
  http://localhost:8000/v1/qc/photos
# uplink_kbps = (bytes * 8) / upload_s / 1000

# M4 — kuota 6 jam = (est_bytes * 3600/interval_s * 6) / 1e6 MB di rung aktif
# contoh L2: 72334 * 180 * 6 ≈ 78 MB (aritmetika; bukan hasil ukur)
```

#### Hasil ukur yang sudah bisa diverifikasi di workspace

```bash
.venv/bin/python scripts/measure_live_frame_sizes.py --check
# L4 960px q60 median=72671 max=129874 budget=150000 87% OK
# L3 640px q75 median=57887 max=80326 budget=96000 84% OK
# L2 640px q70 median=51933 max=72334 budget=96000 75% OK
# L1 480px q60 median=25081 max=33773 budget=48000 70% OK
# L0a 320px q55 median=11847 max=13815 budget=24000 58% OK
# 20 kasus -> docs/research/data/live-frame-sizes.json (exit 0)
```

> Batasan: fixture bukan SPPG lapangan (catatan `live-frame-sizes.json`: "bukan foto
> SPPG lapangan"). Angka di atas adalah M2 saja.

## 5. Cara memutuskan setelah data ada

1. `rung_awal` = rung tertinggi yang `min_kbps ≤ median uplink` **dan** `est_bytes` terukur
   ≤ `0.30 × uplink_Bps × interval_s` (rumus `F11-CLIENT-ADAPTATION.md` §1).
2. Jalankan `scripts/measure_live_frame_sizes.py --check` setiap kali rung/quality diubah.
   Bila satu rung melebihi anggaran, **turunkan `long_edge` lebih dulu** (bukan quality), lalu
   perbarui tabel di `specs/F11-live-kitchen-monitor.md` FR-1 + `F11-API-CONTRACT.md` §2.
3. Bila M3 median > 2.000 ms → naikkan `LIVE_CAMERA_TIMEOUT_S` ke 5; bila < 300 ms → boleh 2.
4. Bila `L0b` (< 32 kbps) muncul > 30% waktu pengamatan → T1 tetap sah, tetapi pemantauan
   kontinu tidak realistis di lokasi itu; catat di laporan, jangan naikkan ke T2 atas dasar
   satu lokasi.

## 6. Yang tidak diukur di sini

Latency end-to-end (capture → tampil) dan p95 server. Keduanya butuh deploy; belum ada
Dockerfile (gap #6 `05-TRACEABILITY.md`). Jangan menulis p95 apa pun sebelum ada URL demo.
