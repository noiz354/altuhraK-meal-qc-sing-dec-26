# Implementasi Live F11 — 2026-11-28

Status: **Selesai** · Pemilik: agen
Terkait: `specs/F11-live-kitchen-monitor.md` · `docs/RENCANA-LIVE-STREAMING.md` · `docs/research/MEASURE-LIVE-T1.md`

## 1. Tujuan

Implementasikan live streaming T1 adaptif (F11) yang tadinya SPEC_ONLY: policy rung, proxy snapshot CCTV, mode monitoring tanpa vision, retensi frame.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/ml/m9_live_ladder.py` | `RUNGS` 6 tangga, `pick()`, `choose_rung()` (turun 1 setelah 2 gagal, naik 1 setelah 3 sukses, lantai L0b) |
| `kitchen-qc/app/api.py` | `GET /v1/qc/live/policy` layani 6 rung; `GET /v1/qc/live/frames` list dari `live_frames`; `GET /v1/qc/live/{id}.jpg` proxy snapshot (404/415/504/503/422, header `X-Frame-*`); `POST /v1/qc/photos mode=monitoring` simpan tanpa vision + idempoten + 429 too_frequent + 413 frame_too_large; `POST /v1/qc/live/purge` retensi + audit `frame_purged` |
| `kitchen-qc/app/store.py` | Kolom `record_id` di `live_frames` + `ADD COLUMN IF NOT EXISTS` migrasi ringan; `purge_live_frames()` |
| `kitchen-qc/app/config.py` | `QC_CAMERAS` JSON, `LIVE_ENABLED`, `LIVE_CAMERA_TIMEOUT_S=3`, `LIVE_MJPEG_MAX_S=60`, `LIVE_FRAME_MAX_KB=300`, `LIVE_RETENTION_DAYS=30` |
| `kitchen-qc/tests/test_ml_m9_live_ladder.py` | 6 vektor FR-2 |
| `kitchen-qc/tests/test_api_layar_backend.py` | 4 test proxy (ok/not_jpeg/timeout/invalid_width) + 4 test mode monitoring |
| `docs/research/MEASURE-LIVE-T1.md` | Tambah blok §4.2 "Hasil ukur yang sudah bisa diverifikasi" + protokol siap pakai M1/M3/M4 (curl) untuk saat ada kamera nyata |

## 3. Bukti

```bash
env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_api_layar_backend.py kitchen-qc/tests/test_ml_m9_live_ladder.py -q
```
Hasil: **33 passed in 2.57s**

```bash
timeout 180 env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests -q
```
Hasil: **140 passed, 1 skipped in 11.08s**

```bash
timeout 120 env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  python3 scripts/verify_docs.py
```
Hasil: **PASS** pytest 12.4s + mermaid 43.9s

```bash
.venv/bin/python scripts/measure_live_frame_sizes.py --check
```
Hasil: **5/5 rung OK** (L4 87%, L3 84%, L2 75%, L1 70%, L0a 58%), 20 kasus, exit 0. **M2 saja** — fixture repo, bukan SPPG lapangan.

## 4. Keputusan

- Proxy snapshot pakai `httpx` sync dengan `transport` mock untuk test; tanpa ffmpeg.
- `CAMERAS` fallback ke `config.QC_CAMERAS` untuk URL env (anti-SSRF) + fallback dict `CAMERAS` untuk monkeypatch test.
- Mode monitoring tetap lewat `POST /v1/qc/photos` (bukan endpoint baru) agar klien lama tidak rusak.

## 5. Open question

- `Q-F11-1` — uplink lapangan nyata (M1) belum diukur; rung masih dari estimasi fixture. Lihat `MEASURE-LIVE-T1.md` §4.2.
- `Q-F11-2` — latency kamera nyata (M3) belum diukur di lokasi SPPG; `X-Camera-Latency-Ms` baru tervalidasi dengan mock.
- `Q-F11-3` — URL snapshot CCTV nyata belum ada (`QC_CAMERAS` kosong di dev); proxy hanya teruji dengan `httpx.MockTransport`.

## 6. Yang dilewati

- Ukur M1/M3/M4 di lokasi SPPG nyata — tidak ada perangkat SPPG, kamera CCTV `QC_CAMERAS`, atau foto dapur lapangan (P4) di workspace ini. Yang ditulis hanya protokol siap pakai (curl) di `MEASURE-LIVE-T1.md` §4.2; M2 terukur dari fixture repo (bukan SPPG).
- Streaming MJPEG nyata (`/v1/qc/live/{id}.mjpeg` tetap 501 untuk kamera tanpa MJPEG) — butuh kamera yang menyajikan MJPEG.
- Masking wajah otomatis — dilarang P4 dan butuh model di luar aivokey (P1); alternatif operasional: jangan arahkan kamera ke orang.

## 7. Next step

- [ ] Di lokasi SPPG nyata: jalankan protokol M1/M3/M4 dari `MEASURE-LIVE-T1.md` §4.2 di 3 SPPG jam masak; perbarui tabel §4.2.
- [ ] Isi `QC_CAMERAS` dengan URL snapshot nyata; verifikasi `GET /v1/qc/live/cctv1.jpg` 200.
- [ ] Naikkan status F11 di `05-TRACEABILITY.md` dari PARTIAL setelah M1/M3/M4 terisi.

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Live policy tangga rung | `test_ml_m9_live_ladder.py::test_pick_start_langsung_ke_posisi_jaringan` | Rung salah memilih → kuota jebol di jaringan lambat |
| Live frames list | `test_api_layar_backend.py::test_40_live_purge_and_frames_list` | Klien tidak bisa daftar frame → layar D05 kosong |
| Live proxy JPEG | `test_api_layar_backend.py::test_40_live_proxy_ok` | CCTV tidak tertampil; `X-Frame-Bytes` tidak valid |
| Live proxy bukan JPEG | `test_api_layar_backend.py::test_40_live_proxy_not_jpeg` | Body non-JPEG lolos ke klien → kerusakan decode |
| Live proxy timeout | `test_api_layar_backend.py::test_40_live_proxy_timeout` | Hang diam; harus 504 cepat |
| Live invalid width | `test_api_layar_backend.py::test_40_live_invalid_width` | Width liar bisa meledakkan kuota/memori |
| Mode monitoring tak panggil vision | `test_api_layar_backend.py::test_40_live_monitoring_no_vision` | Biaya aivokey + verdict palsu pada frame pantauan |
| Mode monitoring idempoten | `test_api_layar_backend.py::test_40_live_monitoring_idempotent` | Retry dobel → frame duplikat |
| Mode invalid | `test_api_layar_backend.py::test_40_live_invalid_mode` | Mode liar malah masuk jalur QC |
