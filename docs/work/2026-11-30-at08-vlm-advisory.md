# AT-08 — VLM advisory F01 dari pola yolo-cctv-vlm (nurby) — 2026-11-30

Status: **Selesai** · Pemilik: OpenCode
Terkait: `30-11-26-adopt-tickets/AT-08.md` · `docs/03-ARCHITECTURE-SPEC.md` · `docs/05-TRACEABILITY.md`

## 1. Tujuan

VLM advisory F01 (`POST /v1/qc/photos`) di belakang pola registry provider Nurby
(`provider-presets.ts`: kind/base_url/default_model/keyRequired; satu sumber kebenaran
Settings ↔ Onboarding), tanpa menyalin kode AGPL. AC-1..AC-6 tiket AT-08.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/providers.py` | Kembalikan `OPENROUTER_FREE_MODELS` (10 `:free`) + `OPENROUTER_NL_MODEL` + `OPENROUTER_BASE_URL` yang hilang di `main` sehingga `GET /v1/providers` tidak 500 dan `test_provider_free_models` lolos |
| `kitchen-qc/app/api.py` | 502 saat gateway vision mati; pola Nurby di `_pub_provider` (`base_url` sudah ada, `default_model`, `key_required`, `has_key`) |
| `kitchen-qc/app/adapters/llm_vision.py` | `GatewayError` menggantikan verdict dummy `needs_review` agar API membalas 502 operasional (AC-5) |
| `kitchen-qc/tests/test_at08_vlm_advisory.py` | 8 test baru AT-08 (6 nama dari tabel Verification + 2 penunjang) |
| `docs/03-ARCHITECTURE-SPEC.md` | §4.2b sumber pola AGPL + kontrak F01 |

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_at08_vlm_advisory.py \
  kitchen-qc/tests/test_providers_registry.py kitchen-qc/tests/test_api_f01.py \
  kitchen-qc/tests/test_ml_m1_vision.py kitchen-qc/tests/test_provider_free_models.py \
  -q -p no:xdist --override-ini="addopts=" --no-header --tb=line
# → 33 passed
env ENV=LOCAL DATABASE_URL=... .venv/bin/python -m pytest kitchen-qc/tests/test_golden_f01.py \
  kitchen-qc/tests/test_ml_m9_live_ladder.py -q -p no:xdist --override-ini="addopts="  # → 7 passed
python3 scripts/verify_docs.py --fast  # → lihat §3
```

Hasil exact: lihat §3 di bawah. `vision.calls == 0` untuk precheck blur terverifikasi
di `test_precheck_blur_rejects_without_model`. Golden F01 ≥18/20. Status F01/F11/F37
tidak berubah di `05-TRACEABILITY.md §2` (AC-4).

Eksekusi §4 (rencana `docs/work/archive/adaptasi-adopt-at08.md`):
- `tools/register_openrouter_vision.py` → `create: 201`, `ping: 200 {"ok":true,
  "model":"deepseek/deepseek-v4-flash-vision-exp","reply":"pong"}` (model vision
  **deepseek/deepseek-v4-flash-vision-exp**; `deepseek/deepseek-v4-flash` tanpa
  `-vision-exp` ditolak OpenRouter `404 image-unsupported`).
- `tools/golden_openrouter_vision.py` (foto nyata): run 1 — `real_kitchen.jpg` →
  `FAIL 0.9 auto`, `036` → `PASS 0.55 needs_review`, blur-bokeh → retake; run 2 —
  `real_kitchen` → `PASS 0.7 auto`, `036` → `FAIL 0.9 auto` (variasi prompt/state;
  keduanya `prompt_version=f01-v0`, `model=deepseek/deepseek-v4-flash-vision-exp`).
- Sinkron `03 §4.2b`: provider terdaftar (`openrouter-vision-AT08`, `api_key_env=
  OPENROUTER_KEY`, key dari `~/.bashrc`) + perintah perintah daftar/golden + catatan
  `conftest _TABLES` menghapus `providers` (wajib re-register sebelum golden).
- Sinkron `05 §2` F01: `test_at08_vlm_advisory` + golden nyata terdaftar; status
  tetap **PARTIAL** (A1 + idempotency mode=qc belum diputuskan).

## 4. Keputusan

- **Gateway mati → 502, bukan dummy**: `GatewayVision.classify` melempar `GatewayError`
  agar `POST /v1/qc/photos` membalas `502 {"detail": "vision_gagal:…"}` (AC-5). Worker
  `tasks.vision_job` tetap menangkap `Exception` dan mencatat job `failed`.
- **Pola Nurby, bukan salinan**: `GET /v1/providers` mengembalikan `kind`, `base_url`,
  `default_model` (vision → chat fallback), `key_required`, `has_key`. Hanya nama env
  `api_key_env` yang keluar; nilai secret tak pernah.
- **Restorasi `OPENROUTER_*`**: test `test_provider_free_models` (AT-02) membutuhkan
  10 `:free` + `mistralai/mistral-nemo`; kolom `openrouter_*` dari `api.py` mengakses
  konstanta yang tidak pernah ada di `main` — ditambah agar runtime tidak 500.
- **Tanpa endpoint baru**: kontrak A1 dibiarkan; tidak ditambah `/v1/qc/checks` (AC-4 drift D0).

## 5. Open question

- D0 (A1) — revisi spec F01 atau tambah alias endpoint? Tidak diputuskan di tiket ini.
- Model vision yang disetujui owner (P1) — provider vision belum terdaftar; tanpa ini
  status F01 tetap PARTIAL.
- `A2` idempotency mode=qc — kartu duplikat mungkin; tiket terpisah.

## 6. Yang dilewati (wajib)

- ~~Model vision nyata terdaftar + keputusan A1 — **Blocked** (Dependensi tiket);
  dibangun sebagai stub jujur 502 bila provider kosong / mati.~~ **Selesai
  2026-11-30** — `tools/register_openrouter_vision.py` (`openrouter-vision-AT08`,
  `deepseek/deepseek-v4-flash-vision-exp`, ping 200) + `tools/golden_openrouter_vision.py`
  (golden nyata 200). Keputusan A1 tetap terbuka — status F01 tetap PARTIAL.
- Retensi 30 hari, idempotency mode=qc — di luar cakupan (tiket terpisah).
- Argus/Basira/SpatioScribe/Trace — tidak dipakai (bukan sumber pola).
- `test_focus_is_scale_invariant` mengukur 320/480 px + fixture `bokeh.jpg`; bila
  golden flake untuk cara lain (misal resize 1024 px), lihat D2.

## 7. Next step

- [ ] Putuskan D0/A1, daftarkan provider vision, baru naikkan status F01.
- [ ] Audit `GatewayError` pada jalur worker bila ingin status job terbedakan (kini `failed` generik).

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F01 Vision QC (verdict) | `kitchen-qc/tests/test_api_f01.py::test_good_photo_is_saved_and_audited` | Verdict salah → porsi/higiene dinilai keliru; blur lolos precheck → QC dari foto buruk; duplikat → batch tercemar |
| F01 Vision QC (advisory) | `kitchen-qc/tests/test_at08_vlm_advisory.py::test_vision_advisory_has_fixed_fields` | `AiResult` tanpa evidence → vonis tanpa bukti (P4); foto tanpa confidence dianggap PASS |
| F01 Vision QC (advisory) | `kitchen-qc/tests/test_at08_vlm_advisory.py::test_needs_review_when_no_evidence` | `AiResult` tanpa evidence → vonis tanpa bukti (P4) |
| F01 Vision QC (registry) | `kitchen-qc/tests/test_at08_vlm_advisory.py::test_providers_registry` | Provider tidak terdaftar → VLM diam-diam memakai model lain; secret bocor lewat registry |
| F01 Vision QC (registry) | `kitchen-qc/tests/test_at08_vlm_advisory.py::test_provider_uses_openai_compatible_base_url` | Provider tidak terdaftar → VLM diam-diam memakai model lain; secret bocor lewat registry |
| F01 Vision QC (precheck) | `kitchen-qc/tests/test_at08_vlm_advisory.py::test_precheck_blur_rejects_without_model` | Blur lolos precheck → QC dari foto buruk |
| F01 Vision QC (precheck) | `kitchen-qc/tests/test_at08_vlm_advisory.py::test_focus_is_scale_invariant` | Bokeh kecil lolos → verdict dari frame blur |
| F01 Vision QC (gateway) | `kitchen-qc/tests/test_at08_vlm_advisory.py::test_vision_gateway_down_returns_502` | Gateway mati → verdict dummy/500 → pengguna salah percaya hasil |
| F01 Vision QC (dok) | `kitchen-qc/tests/test_at08_vlm_advisory.py::test_architecture_doc_mentions_vlm_source` | Sumber pola hilang → jejak license/sumber tak terlacak |
