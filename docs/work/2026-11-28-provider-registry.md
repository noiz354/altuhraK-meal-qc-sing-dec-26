# Provider registry tanpa vendor lock-in — 2026-11-28

Status: **Selesai (+ ADK 2026-11-28)** · Pemilik: opencode
Terkait: `specs/Fxx-*.md` · `docs/03-ARCHITECTURE-SPEC.md` · `docs/adr/0010-provider-registry-no-vendor-lock-in.md`

## 1. Tujuan

Ganti vendor lock-in (satu vendor di kode/env) dengan pola pendaftaran
provider: Google + API kompatibel-OpenAI apa pun, dipilih per kemampuan lewat
halaman Admin, secret hanya nama env (`api_key_env`).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/agents.py` | Baru: `RegistryAgent` + `copilot_agent` + `model_for_registry()` — LiteLlm `openai/<model>` + `api_base/api_key` dari baris registry; ADK hanya orkestrasi, bukan bypass |
| `kitchen-qc/tests/test_agents_adk.py` | Baru: 4 test (available, prefix+base+key, tolak model/base kosong, copilot tool) — tanpa jaringan |
| `kitchen-qc/requirements.txt` | Pin `google-adk==2.15.1`, `litellm==1.111.0` |
| `kitchen-qc/app/providers.py` | Baru: registry, `resolve()` request-time tanpa cache, `fetch_models()` (`GET /models`), `ping()`; preset Google = endpoint kompatibel-OpenAI resmi, bukan jalur kode khusus |
| `kitchen-qc/app/store.py` | Baru: tabel `providers` + CRUD (`list/get/create/update/delete_provider`); `conftest` truncate mencakup `providers` |
| `kitchen-qc/app/api.py` | Baru: 7 endpoint `/v1/providers*` (CRUD + default + models + test); helper `_vision_now/_stt_now/_embed/_chat` resolve per kemampuan |
| `kitchen-qc/app/adapters/llm_*.py` | Baru: `GatewayVision/GatewaySTT/GatewayChat/GatewayEmbed/GatewayTTS` generik; hapus `aivokey_*` + `openai_*` lama |
| `kitchen-qc/app/config.py` | Fallback generik `LLM_BASE_URL/LLM_API_KEY` + `default_model_for()`; tanpa nama vendor |
| `kitchen-qc/app/workers/*`, `kitchen-qc/app/ml/*` | Wiring ke `providers.resolve()` generik, bukan adapter vendor |
| `kitchen-qc/tests/test_providers_registry.py` | Baru: CRUD + preset Google + `resolve` default→any + `/models` mock + 502 saat unreachable |
| `kitchen-qc/tests/test_api_f01.py`, `test_ml_m1_vision.py` | Label model dummy vendor → `test-vision-model` (sisa 2 dari sweep 2026-11-28) |
| `frontend/admin/src/Providers.jsx`, `api.js` | Baru: halaman daftar/daftar-model/tes/default provider; form hanya terima nama env |
| `docs/api/openapi.yaml` | Skema `Provider/ProviderInput` + 7 path `/v1/providers*` (`x-status: implemented`); Bruno diregenerasi |
| `docs/adr/0010-*.md` | Baru: gantikan ADR-0001/0008 (kini arsip `0001/0008-inference-history.md`, nama vendor dihapus) |
| Kanonis (`00`–`06`, `FEATURE-FLAGS`, `05-TRACEABILITY`, `03`, `fitur-layar/45`, `PETA/MATRIKS/PROMPT-*`, `README/CONTRIBUTING/AGENTS/.env.example`) | Hapus vendor/model lama; F45 LOCKED→RETIRED; kemampuan tanpa model = terbatas konfigurasi |

## 3. Bukti

```bash
env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5434/mealqc .venv/bin/python -m pytest kitchen-qc/tests -q
```
Hasil: **200 passed, 1 skipped** (32.16 dtk; +4 test ADK dari 196)

```bash
npm --prefix frontend/admin run build
```
Hasil: **sukses** (built 1.14 dtk, PWA precache 5 entries)

```bash
python3 scripts/check_api_contract.py
```
Hasil: **8 lulus, 2 gagal** — keduanya pre-existing, bukan registry:
`GET /v1/settings` dan `PUT /v1/settings/{key}` ada di `api.py:455,460`
(commit `e2d0ec8`) tanpa path di spec. Provider: 7/7 operationId punya `.bru`.

```bash
env -u DATABASE_URL python3 scripts/verify_docs.py
```
Hasil: **PASS penuh** (pytest 196 passed + mermaid 61 blok gagal 0)

```bash
grep -RIn -i "provider lama|vultr|openrouter|deepseek|whisper-large|gpt-image|minimax" kitchen-qc/app kitchen-qc/tests frontend/admin/src .env.example
```
Hasil: **tanpa hasil** (bersih; hanya `__pycache__` `.pyc` basi sebelum dibersihkan).

## 4. Keputusan

- Resolusi provider **request-time dari DB tanpa cache** — ganti default di Admin berlaku tanpa restart; biaya 1 query ringan per panggilan AI. Alternatif cache+invalidasi ditolak: menambah kerumitan tanpa kebutuhan ukur.
- Registry hanya simpan **nama env** (`api_key_env`), nilai key dari environment (P2). Alternatif simpan secret di DB ditolak: melanggar konstitusi + risiko bocor via backup/log.
- `kind=google` hanya **preset base_url + model awal**, bukan jalur kode khusus — Google masuk lewat endpoint kompatibel-OpenAI resminya. Adaptor tetap satu jalur (`/chat/completions`, `/audio/*`, `/embeddings`, `/models`).
- Google ADK = **lapisan orkestrasi di atas gateway, terpasang** (`google-adk==2.15.1` + `litellm==1.111.0`; `app/agents.py`): LiteLlm `openai/<model>` + `api_base/api_key` dari baris registry, secret tetap dari env (P2). Tanpa ADK modul menolak eksplisit (`AdkUnavailable`) — pemanggil wajib fail-open ke jalur sinkron. `Q-registry-adk` tertutup untuk pemasangan; tersisa kebutuhan tool-calling pertama.
- F45/`alt_provider` = **RETIRED**, bukan LOCKED — ganti provider kini konfigurasi registry, bukan feature flag.
- Modalitas tanpa model terdaftar = **terbatas konfigurasi** (gagal eksplisit/fail-open per kontrak fitur), bukan diblokir permanen dan bukan alasan memakai model lokal.

## 5. Open question

- `Q-registry-adk` **tertutup 2026-11-28** — ADK terpasang (`app/agents.py` + 4 test); tersisa kebutuhan tool-calling pertama di copilot SOP.
- `D-settings-spec` — `GET/PUT /v1/settings*` (commit `e2d0ec8`) belum ada di `openapi.yaml`; dampak: `check_api_contract.py` 2 FAIL persisten; pemutus: penulis endpoint settings (tambah path spec atau tandai `planned`).
- D2 ambang confidence, D3 korpus SOP, D4/D11 AKG, D12 ambang suhu — tetap OPEN (lihat `2026-11-27-yang-dilewati.md` §6).

## 6. Yang dilewati

- Pemasangan `google-adk` **selesai 2026-11-28** (`app/agents.py`, `requirements.txt`, 4 test; `uv pip install google-adk` lalu `"google-adk[extensions]"` tak bawa litellm → pasang `litellm` langsung).
- Perbaikan 2 FAIL `/v1/settings*` dilewati — pre-existing dari commit `e2d0ec8`, di luar lingkup registry; tindak lanjut: `D-settings-spec`.
- Panggilan gateway nyata (satu foto `assets/` ke vendor aktif) belum dijalankan ulang pasca-registry; bukti terakhir pra-registry tetap di work log sebelumnya. Dampak: klaim "jalan ke produksi" bertumpu pada mock + kontrak, bukan respons vendor live.
- Screenshot ulang mockup berisi teks vendor lama dilewati — hanya teks di `PROMPT-MOCKUP-*` yang dibersihkan; tangkapan layar basi dicatat di sana.

## 7. Next step

- [x] Pasang `google-adk` + dependensi (`Q-registry-adk` tertutup pemasangan).
- [ ] Sambungkan `copilot_agent` ke endpoint `/v1/copilot/ask` sebagai orkestrasi pertama (atau tutup bila jalur sinkron cukup).
- [ ] Putuskan `D-settings-spec` (tambah spec settings / tandai planned) agar `check_api_contract.py` hijau.
- [ ] Jalankan satu panggilan gateway nyata via registry (foto `assets/`) sebagai bukti live; simpan respons + perintah.
- [ ] Pasang `google-adk` bila ada kebutuhan orkestrasi agen pertama (`Q-registry-adk`).
- [ ] Commit fase registry (`M` + `D` + `??` ±381 path — selektif, tanpa `.venv`/`assets` besar/`.pyc`).

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Orkestrasi ADK (model dari registry) | `test_agents_adk.py::test_model_for_registry_uses_openai_prefix_and_base`, `::test_model_for_registry_rejects_missing_model_or_base`, `::test_copilot_agent_exposes_search_tool`, `::test_adk_available_when_installed` | Key ditambah tapi agen pakai model/base salah → tool-calling ke endpoint/model yang tidak dimaksud |
| Registry provider (daftar/ubah/hapus/default) | `test_providers_registry.py::test_create_list_update_delete_provider` | Admin tak bisa ganti provider; inferensi terkunci ke konfigurasi basi |
| Auth registry | `test_providers_registry.py::test_provider_requires_auth` | API key bocor → siapa pun bisa baca/ubah provider + nama env secret |
| Resolusi per kemampuan | `test_providers_registry.py::test_resolve_prefers_default_then_any` | Panggilan AI salah model / `provider_unavailable` padahal provider tersedia |
| Daftar model live | `test_providers_registry.py::test_fetch_models_parses_openai_shape`, `::test_models_endpoint_502_when_provider_unreachable` | Dropdown model kosong/menyesatkan; provider mati terlihat sehat |
| F01 foto → verdict (via GatewayVision) | `test_api_f01.py::test_good_photo_is_saved_and_audited` | Foto ompreng tak terverifikasi; batch macet di antrean QC |
| F03 voice → log (via GatewaySTT) | `test_api_f03_voice.py` (suite) | Voice note dapur tak tertranskripsi; log suhu/porsi hilang |
| Precheck M1 (tanpa model) | `test_ml_m1_vision.py::test_assess_short_circuits_bad_photo` | Foto buram lolos ke model berbayar; biaya + verdict sampah |
| Admin frontend build | `npm --prefix frontend/admin run build` | Halaman Provider blank; admin kembali ke edit env manual + restart |
