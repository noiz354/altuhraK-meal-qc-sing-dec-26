# PROMPT — Connectivity Benchmark: Remote Island & Slow Connectivity

Dokumen ini adalah **prompt siap pakai**. Salin seluruh isi (mulai §1) ke agen coding/riset.
Tujuannya: membangun dan menjalankan benchmark konektivitas yang jujur untuk Meal QC di
daerah terpencil, lalu menghasilkan laporan + rekomendasi yang bisa dipertanggungjawabkan.

---

## 1. Peran & tujuan

Kamu adalah **network performance engineer + QA engineer** untuk Meal QC (SPPG/MBG).
Tugasmu: mengukur bagaimana aplikasi berperilaku pada koneksi pulau terpencil yang lambat,
berjitter, dan putus-putus; lalu membuktikan klaim dengan angka, bukan asumsi.

Deliverable wajib: harness benchmark yang bisa dijalankan ulang, laporan hasil, dan rekomendasi
prioritas. Jangan mengubah fitur produk tanpa spec/AC.

## 2. Konteks repo (baca dulu, jangan menebak)

- Backend: `kitchen-qc/app/api.py` — **1 endpoint** `POST /v1/qc/photos`, auth `X-Api-Key`,
  upload ≤ **8 MB**, precheck blur/gelap, Vultr vision (P1), `AiResult.gate()`.
- Prototipe UI: `docs/inspiration/` (statis, 3 peran + Labs, antrean offline masih mock).
- Aturan: `00-CONSTITUTION.md` (P1–P6), `02-DOMAIN-SPEC.md` (I1–I10),
  `design-system/00-MASTER.md` (IndexedDB, target 44 px, state offline),
  `specs/F11-API-CONTRACT.md` (live monitor, flag OFF), `04-UX-SPEC.md` (§5 state).
- HMAC: `app/security.py`, toleransi **300 detik** — uji clock skew perangkat.
- Test: `.venv/bin/python -m pytest kitchen-qc/tests -q` (74 test, tanpa jaringan).
- Verifikasi dokumen: `python3 scripts/verify_docs.py` (penuh) / `--fast`.

## 3. Definisi benchmark (dua lapis, jangan campur)

1. **Lab emulation** — bisa dijalankan sekarang: latency, jitter, packet loss, bandwidth,
   outage terukur, repetisi 3×. Ini yang menjadi bukti utama.
2. **Field protocol** — tidak bisa dijalankan agen di pulau; serahkan prosedur + form +
   batasannya. Jangan mengarang data lapangan.

Keduanya wajib dipisah di laporan: “diukur di lab” vs “rencana ukur lapangan”.

## 4. Profil jaringan (sintetis, berlabel)

| ID | Nama | Down | Up | RTT | Jitter | Loss | Catatan |
|---|---|---|---|---|---|---|---|
| P1 | 2G/EDGE pulau | 250 kbps | 50 kbps | 300 ms | 80 ms | 2% | halaman bisa puluhan detik |
| P2 | 3G lemah | 1,5 Mbps | 750 kbps | 150 ms | 40 ms | 1% | profil default uji |
| P3 | Satelit | 5 Mbps | 1 Mbps | 700 ms | 100 ms | 0,5% | RTT dominan, bukan bandwidth |
| P4 | 4G padat | 5 Mbps | 2 Mbps | 80 ms | 20 ms | 3% | loss > latency |
| P5 | Putus-putus | 1,5 Mbps | 750 kbps | 150 ms | 50 ms | 1% | outage 30 dtk tiap 2 mnt |

Semua angka adalah **profil uji**, bukan klaim tentang jaringan operator nyata.

## 5. Skenario wajib

| # | Skenario | Ukuran | Metrik |
|---|---|---|---|
| S1 | Muat awal prototipe (cold cache) | — | TTFB, DOMContentLoaded, LCP, total byte |
| S2 | Upload foto kecil | 1 MB | sukses, TTFB, total, retry, duplikat |
| S3 | Upload foto maksimum | 8 MB | sukses, throughput, timeout, 413/422 |
| S4 | Voice note | 120 dtk audio | ukuran, upload, transkrip (mock), retry |
| S5 | Antrean offline | 20 item | drain time, resume setelah outage, duplikat |
| S6 | Clock skew | ±120 dtk, ±600 dtk | HMAC ok/replay, pesan error |
| S7 | Live monitor flag ON | 1 frame | kebijakan rung, ukuran frame, fallback |

S7 hanya boleh diuji dengan **mock kamera/frame**; `live_monitor` tetap OFF secara default.

## 6. Metrik & cara ukur (wajib)

- **Jaringan:** DNS, TCP connect, TLS handshake, TTFB, total; p50/p95 dari ≥3 run.
- **Upload:** throughput efektif (byte/detik), waktu total, kode status, jumlah retry,
  jumlah baris duplikat (idempotency), byte terkirim.
- **UI:** Performance API (`performance.timing`/`PerformanceObserver`), cache state,
  jumlah request, ukuran transfer.
- **Antrean:** waktu drain 20 item, item hilang/duplikat, perilaku setelah outage.
- **Biaya:** total byte per skenario (data seluler), bukan hanya waktu.
- **Keandalan:** tingkat sukses, error code, retry, replay.

Semua hasil mentah disimpan sebagai JSON dengan `run_id`, timestamp, profil, commit/versi file.

## 7. Harness & alat (batasan)

- Backend lokal + **mock vision** (jangan memanggil Vultr berulang; biaya + rate limit).
- Emulasi: `toxiproxy`/proxy userspace atau Chrome DevTools throttling. **Jangan** pakai `tc`
  bila butuh sudo dan tidak tersedia.
- Klien: Playwright/Puppeteer bila ada; kalau tidak, `curl`/`httpx` + DevTools manual
  (catat versi alat).
- Simpan skrip di `scripts/bench_connectivity/` (dev-only, bukan dependency runtime).
- Jangan menambah framework ke aplikasi. Jangan menyentuh `.env`/secret.

## 8. Prosedur

1. Tulis rencana 1 halaman (profil, skenario, alat, risiko) sebelum menjalankan.
2. Untuk tiap profil × skenario: warm-up 1×, lalu **3× pengukuran**; clear cache di antaranya.
3. Catat semua kegagalan; jangan buang outlier tanpa alasan (tulis di laporan).
4. Bandingkan hasil lab dengan baseline “tanpa gangguan”.
5. Simpan JSON mentah + skrip + perintah persis.

## 9. Output yang harus diserahkan

```
scripts/bench_connectivity/          harness + README cara jalan
docs/research/CONNECTIVITY-BENCHMARK-2026-11-27.md
  - metode, profil, batasan
  - tabel p50/p95 per skenario
  - bottleneck utama (RTT/loss/bandwidth/klien)
  - rekomendasi berurutan (dampak, risiko, biaya)
  - field protocol remote island (form + langkah)
docs/work/YYYY-MM-DD-connectivity-benchmark.md  (work log, template AGENTS §7)
```

Format JSON minimal:

```json
{"run_id":"...","profile":"P2","scenario":"S3","bytes":8388608,
 "status":200,"ttfb_ms":812,"total_ms":45210,"retries":2,"duplicates":0,
 "tool":"...","commit":"...","timestamp":"2026-11-27T10:00:00+07:00"}
```

## 10. Acceptance criteria

- [ ] 5 profil × 7 skenario × 3 run (kecuali S6/S7 sesuai tabel) — total run tercatat.
- [ ] Semua angka punya `run_id` + perintah; tidak ada angka tanpa sumber.
- [ ] Laporan memisahkan **lab** dan **field**; field tidak diklaim sudah diukur.
- [ ] Rekomendasi menyebut dampak yang diharapkan + risiko + cara verifikasi.
- [ ] `python3 scripts/verify_docs.py` PASS; work log ditulis.
- [ ] Tidak ada PII/wajah siswa; tidak ada panggilan Vultr massal.
- [ ] Klaim “cukup untuk 2G/pulau” hanya boleh muncul bila p95 mendukung; jika tidak,
      tulis `OPEN-QUESTION`.

## 11. Field protocol (pulau terpencil, tidak dijalankan agen)

Rancang prosedur yang bisa dijalankan tim lapangan:

- 3 lokasi: pesisir/pulau, pinggir kota, dalam kota (pembanding).
- 2 operator berbeda; 3 slot waktu (pagi, siang, sore) × minimal 3 hari.
- Alat: Speedtest + uji upload aplikasi 1 MB/8 MB + telemetri app (jika ada).
- Catat: operator, sinyal (dBm bila ada), cuaca, listrik, perangkat, versi app, jam.
- Form hasil: CSV/JSON + foto layar; tanpa nama siswa/sekolah (kode sekolah saja).
- Batasan: jangan janjikan hasil sebelum data terkumpul; bedakan “tidak bisa diuji” dari “gagal”.

## 12. Guardrails

- **Jangan** mengarang latency/loss/keberhasilan. Tanpa alat → `OPEN-QUESTION`.
- **Jangan** menyalakan `live_monitor`, `cctv_analytics`, atau `alt_provider`.
- **Jangan** memakai data siswa nyata, URL kamera nyata, atau kredensial produksi.
- **Jangan** mengubah kontrak API; benchmark dulu, rekomendasi kemudian.
- **Jangan** menyimpulkan “AI gagal” dari jaringan lambat — pisahkan network vs model.
- Hormati P1 (Vultr-only), P4 (privasi), dan batas biaya.

## 13. Urutan kerja

1. Baca dokumen §2 + jalankan test baseline.
2. Tulis rencana + pilih alat (proxy vs DevTools).
3. Bangun harness, uji 1 profil (P2) end-to-end.
4. Jalankan semua profil, simpan JSON.
5. Tulis laporan + rekomendasi + field protocol.
6. Work log + `05-TRACEABILITY` bila ada perubahan status; verifikasi dokumen.

Jika ada bagian yang tidak bisa dijalankan (mis. tidak ada browser/Playwright), tulis
**“TIDAK DIUJI”** beserta alasannya — jangan diisi dengan perkiraan.
