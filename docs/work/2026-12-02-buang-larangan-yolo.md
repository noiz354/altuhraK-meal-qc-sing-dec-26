# Buang larangan YOLO + MediaMTX (amandemen P1 total) — 2026-12-02

Status: **Selesai** · Pemilik: agen (perintah owner sesi 2026-12-02)
Terkait: `docs/00-CONSTITUTION.md` (P1) · `docs/adr/0013/0010/0005` · `AGENTS.md` · `test_live_backend.py`

## 1. Tujuan

Buang larangan YOLO/model lokal/MediaMTX total (opsi "Semua"): amandemen P1, hapus test pengunci, bersihkan dokumen. Commit tiket AT: `eb64e26` (AT-01) + `309fb32` (AT-02 s.d. AT-15 sekaligus, termasuk AT-07/08).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/00-CONSTITUTION.md` | P1: model lokal/YOLO/MediaMTX diizinkan tanpa persetujuan per kasus + baris amandemen 2026-12-02 |
| `docs/adr/0013-local-model-allowed-by-owner.md` | Status revisi total; keputusan tanpa approval; streaming dibuka |
| `docs/adr/0010-provider-registry-no-vendor-lock-in.md` | Alih ke lokal tanpa persetujuan |
| `docs/adr/0005-live-monitor-t1-adaptive.md` | Inferensi lokal diizinkan |
| `AGENTS.md` | 4 baris P1 diselaraskan (registry, terbatas konfigurasi, §3A, skill) |
| `kitchen-qc/tests/test_live_backend.py` | `test_live_module_has_no_inference_imports` → `test_live_module_has_no_person_judgment` (yolo/ultralytics/torch/mediapipe boleh; person tetap dilarang) |

Tidak diubah: `yolov8n-coco` (label string alert CCTV, bukan import), `test_at08` (cek pola registry, bukan larangan), docs riset historis P1-KONFLIK (fakta saat ditulis).

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  OTEL_SDK_DISABLED=true .venv/bin/python -m pytest kitchen-qc/tests/test_live_backend.py -q -p no:cacheprovider
```
Hasil: 38 passed.

```bash
git log --oneline --all -- 30-11-26-adopt-tickets/ | head
git ls-files | grep -cE "AT-[0-9]+\.md"
```
Hasil: `309fb32` (AT-02..15) + `eb64e26` (AT-01); 15 file tracked.

## 4. Keputusan

- **`person` tetap dilarang di `app/live.py`.** Alasan: yang dibuang larangan YOLO/inferensi, bukan penilaian orang; privasi person/skor kru tetap dijaga test baru.
- **Adapter tetap wajib.** Alasan: tanpa adapter = vendor lock-in; P1 registry tidak berubah, hanya izin lokalnya.
- **Docs riset tidak ditulis ulang.** Alasan: fakta historis (tag P1-KONFLIK saat ditulis benar); yang diubah hanya aturan aktif.

## 5. Open question

- OPEN-QUESTION kanonis AGENTS.md §8 tidak tersentuh.

## 6. Yang dilewati (wajib bila ada)

- Full pytest + `verify_docs.py` tidak dijalankan (hanya file terkait).
- Dokumen `docs/design-system/01-FITUR-DAN-LAYAR.md:245`, `docs/RENCANA-LIVE-STREAMING.md:75`, riset P1-KONFLIK tidak diubah (historis).
- `FEATURE-FLAGS.md`/`05-TRACEABILITY.md` tech-debt larangan lama (sudah dicatat di ADR-0013 sejak 2026-11-28) tidak dibersihkan sesi ini.

## 7. Next step

- [x] Amandemen P1 + ADR + AGENTS.md + test 38 hijau
- [ ] Bersihkan tech-debt FLAG/TRACEABILITY bila diminta
- [ ] Tulis adapter YOLO pertama bila mau dipakai nyata

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Live monitor tanpa vonis orang (`app/live.py`) | `test_live_backend.py` (38 passed) | YOLO bebas tapi penilaian orang lolos tanpa gate |
| Kontrak P1 registry | `test_providers_registry`, `test_at08_vlm_advisory` | Model lokal dipakai tanpa adapter = lock-in |
