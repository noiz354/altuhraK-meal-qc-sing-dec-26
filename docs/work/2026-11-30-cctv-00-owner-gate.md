# CCTV-00 — OWNER approval arsitektur (gate) — 2026-11-30

Status: **Diblokir — menunggu persetujuan owner** · Pemilik: agen (paket disiapkan)
Terkait: `docs/adr/integrasi-cctv/0001-arsitektur.md` … `0008-live-monitor.md` · `docs/adr/integrasi-cctv/README-RENCANA-ITERATIF.md`

## 1. Tujuan

OWNER memutuskan: apakah arsitektur CCTV (MediaMTX → HLS/WHEP → `HlsPlayer.tsx`, FastAPI satu-satunya backend, worker YOLO terpisah) boleh dieksekusi mulai CCTV-01. Tanpa persetujuan ini, tidak ada worker/backend CCTV nyata yang dijalankan (ADR 0001 status Draft).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/adr/integrasi-cctv/00-README.md` | Isi: ringkasan paket approval (dibuat sesi ini) |
| `docs/work/2026-11-30-cctv-00-owner-gate.md` | File ini |
| (tidak ada kode) | CCTV-00 murni gate keputusan — tanpa perubahan kode/runtime |

## 3. Bukti

```bash
ls docs/adr/integrasi-cctv/0001-arsitektur.md docs/adr/integrasi-cctv/0002-backend.md docs/adr/integrasi-cctv/0003-frontend.md docs/adr/integrasi-cctv/0004-yolo.md docs/adr/integrasi-cctv/0005-machine-learning.md docs/adr/integrasi-cctv/0006-adk.md docs/adr/integrasi-cctv/0007-genai.md docs/adr/integrasi-cctv/0008-live-monitor.md
grep -c "^| CCTV-" docs/adr/integrasi-cctv/README-RENCANA-ITERATIF.md
```

Hasil: 8 file ADR ada; 12 baris tiket (`CCTV-00` + `CCTV-01` … `CCTV-10` + baris header/tabel skill, `grep -c "^| CCTV-"` = 12). `python3 scripts/verify_docs.py --fast` dicek ulang setelah file ini dibuat.

## 4. Keputusan

- **Ponytail scope — satu stack CCTV sudah cukup:** MediaMTX (binary, bukan framework/kode) sebagai proxy RTSP→HLS/WHEP; tidak ada Django/Bun/Next.js kedua; tidak ada queue kedua (ARQ tetap); P1 gateway OpenAI-compatible tetap utuh (YOLO bukan LLM, jadi worker vision tidak menyentuh `app/adapters/`).
- **Urutan eksekusi (executive-summary-first, tidak terbalik):** CCTV-00 gate → CCTV-01 MediaMTX proxy → CCTV-02 YOLO+ByteTrack worker → CCTV-03 schema `cameras`+`alerts` → CCTV-04 FastAPI adaptor → CCTV-05 tile frontend → CCTV-06 alert gallery → CCTV-07 DVR → CCTV-08 WHEP phased (butuh ADR baru, ADR-0005 snapshot tetap berlaku) → CCTV-09 zone rules → CCTV-10 verifikasi P1.
- **Lisensi (diputuskan sebelum eksekusi):** 5 repo CCTV utama (vanshit, sunil, vijay, oloye, vigil) tidak punya file LICENSE → pola saja, jangan salin verbatim. Clone `adopt/cctv-skill-repos/` (mediamtx, webrtc-player, react-hls-player, KotoTV) semua MIT terverifikasi → boleh di-extract. `HlsPlayer.tsx` sudah terpasang di `frontend/shared/packages/camera/` — tidak perlu repo baru untuk viewer.
- **Flag:** `live_monitor` (OFF = 0 byte, lazy HLS) sudah terdaftar di `docs/FEATURE-FLAGS.md`; tidak ada flag baru di CCTV-00.
- **Fail-open:** tanpa kamera nyata / tanpa MediaMTX, dashboard tetap jalan (tile kosong + banner, bukan crash).

## 4b. Persetujuan owner (2026-11-30)

- **Owner setuju (2026-11-30):** arsitektur ADR 0001–0008 diterima as-is; status Draft → Accepted di 8 file ADR; eksekusi CCTV-01…10 boleh dimulai.
- **Urutan dikunci:** CCTV-01 proxy → CCTV-02 worker → CCTV-03 schema → CCTV-04 API → CCTV-05 tile → CCTV-06 gallery → CCTV-07 DVR → CCTV-08 WHEP → CCTV-09 zone → CCTV-10 P1 verify. Tidak terbalik.
- **Open question D-CCTV-00-1 → ditutup** oleh persetujuan owner. **D-CCTV-00-2** (jadwal CCTV-08) tetap menunggu eksekusi sampai CCTV-07.

## 5. Open question

- `D-CCTV-00-1` — OWNER menyetujui isi ADR 0001–0008 as-is, atau meminta perubahan sebelum CCTV-01? Dampak: menentukan apakah eksekusi boleh dimulai. Yang memutuskan: owner.
- `D-CCTV-00-2` — Apakah CCTV-08 (WHEP phased upgrade) boleh disiapkan sebagai ADR baru sekarang, atau tetap menunggu sampai CCTV-07 selesai? Dampak: jadwal CCTV-08. Yang memutuskan: owner.

## 6. Yang dilewati (wajib bila ada)

- Persetujuan owner sendiri (D-CCTV-00-1) — bukan keputusan agen; menunggu jawaban owner.
- Tidak ada eksekusi CCTV-01…10 pada sesi ini — sesuai gate (1 tiket 1 pipeline, CCTV-00 dulu).

## 7. Next step

- [ ] Owner menjawab D-CCTV-00-1 (setuju / setuju dengan perubahan / tolak).
- [ ] Bila setuju: status ADR 0001–0008 Draft → Accepted, lalu mulai CCTV-01 (MediaMTX compose terpisah di `infra/mediamtx/`).
- [ ] Catat keputusan di work log ini §4 + ubah status ADR.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| CCTV-00 gate (ADR 0001–0008 + rencana iteratif) | `test_prototype_contracts::test_every_lab_flag_has_a_toggle` | Bila gate di-skip, worker CCTV jalan tanpa persetujuan arsitektur — risiko vendor lock-in + lisensi verbatim dari repo tanpa LICENSE. |
