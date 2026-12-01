# Rencana Adaptasi AT-08 — Fitur adopt/* (diabaikan lisensi)

Status: **Rencana** · Pemilik: OpenCode
Terkait: `30-11-26-adopt-tickets/AT-08.md` · worktree `at-08` · `docs/03-ARCHITECTURE-SPEC.md` · `docs/05-TRACEABILITY.md`

## 1. Tujuan

Ambil fitur yang bisa dipakai dari `adopt/*` untuk VLM advisory F01 (foto ompreng → `verdict` + `confidence` + `evidence`) di belakang registry provider, dengan model vision **OpenRouter murah** (<0.5 USD/1jt token). Satu repo satu baris; yang tidak ada fitur tambahannya dicatat. Lisensi diabaikan atas instruksi.

## 2. Pilihan model vision murah (OpenRouter, terverifikasi dari `/api/v1/models` 2026-11-30)

| Model id (OpenRouter) | Prompt USD/1jt | Completion USD/1jt | Keterangan |
|---|---|---|---|
| `deepseek/deepseek-v4-flash` | 0.09 | 0.18 | **Pilihan utama (termurah vision-capable)** — endpoint kompatibel-OpenAI siap pakai via `POST /chat/completions` |
| `deepseek/deepseek-v4-flash-vision-exp` | 0.2156 | 0.6468 | Jalur vision eksplisit bila butuh varian vision khusus |
| `google/gemini-2.5-flash-lite` | 0.10 | 0.40 | Cadangan 2 (image-capable, termurah Google) |
| `google/gemini-2.5-flash` | 0.30 | 2.50 | Bukan di bawah 0.5 untuk completion — **tidak dipilih** kecuali kualitas dibutuhkan |
| `qwen/qwen3-vl-8b-instruct` | 0.25 | 0.75 | Cadangan 3 (VL murni, di atas 0.5 untuk completion) |

> **Jalur:** semua di atas mudah diakses dari registry Meal QC: `kind=openai_compatible`, `base_url=https://openrouter.ai/api/v1`, `api_key_env=OPENROUTER_KEY` (dari `~/.bashrc`), `models.vision=<id>`. **Tanpa vendor lock-in** (P1) — ganti model = ganti baris provider di registry.
> **Key `OPENROUTER_KEY`:** di `~/.bashrc`, dibaca registry hanya lewat nama env (`api_key_env`), bukan disalin ke DB/kode (P2).

## 3. Fitur yang diambil, per repo (dan tujuan)

### 3.1 `adopt/yolo-cctv-vlm/nurby/` — utama

- `frontend/src/lib/provider-presets.ts` — registry satu sumber kebenaran: `ALL_PROVIDERS` (`kind/url/model/needsKey`) + `ONBOARDING_PRESETS` (`kind/base_url/default_model/keyRequired`) + `PROVIDER_KINDS` (openai/anthropic/google/ollama). **Tujuan:** padanan di Meal QC sudah `GET /v1/providers` (`kind/base_url/default_model/key_required/has_key`).
- `frontend/src/components/OnboardingWizard.tsx` — langkah provider: `createProvider`/`testProvider`, `markDismissed`, funnel event. **Tujuan:** alur pendaftaran provider (UI admin sudah ada di `frontend/admin/src/Providers.tsx` — diselaraskan).
- `services/perception/prompt_registry.py` — registry prompt berversi + `sha`: `attributes/anomaly/temporal/summary/verify/repair/live_caption/action_classify/agent_analyzer`, `content_hash()` (sha1[:12]), `version_for()`, `UNREGISTERED="v0-unregistered"`. **Tujuan:** stamp `prompt_version` pada setiap `AiResult`; promosi prompt via/version eksplisit.
- `services/agent/failure.py` — `classify_status(status, body, headers)` + `classify(exc)` → `Failure(kind/action/message/status_code/retry_after)`, `_describe()` tanpa membocorkan body provider/secret. **Tujuan:** pemetaan `502 {"detail":"vision_gagal:…"}` (AC-5) dan retry/abort/fallback.
- `services/agent/eval/golden/providers.py` — `CaptionProvider/AnswerProvider`, `ReplayCaptionProvider` (deterministik dari `mock_prediction`, tanpa model/key) vs `LiveVLMCaptionProvider` (`frame_loader` injeksi, lazy import `call_vlm_structured`), `RunConfig(mode=replay/live, provider/model/prompt_version)`. **Tujuan:** pola test `FakeVision` (sudah ada) dan atribusi kualitas (prompt v3 + model + mode).

### 3.2 `adopt/yolo-cctv-vlm/Trace/` — F11 → `IncidentCard` + `VisionAgentView`

- `IncidentCard` — 1 baris padat: `timestamp/event_type/class_name/confidence`, `classifyEventSeverity(event_type)` (`danger/warning/info`), klik → Replay. **Tujuan:** feed insiden F11 (baris tunggal, tanpa dekorasi badge).
- `VisionAgentView` — `queryAgent`, `ToolCallPill` (expand JSON tool), `dedupeEventRefs`/`extractEventRefs`, contoh query, jujur-bukan-fabrikasi (“no matching events”). **Tujuan:** agent tanya jawab berbasis event (tidak menilai orang; F11 tetap snaphop/frame saja).
- `VisionSettings` — setting vision terstruktur (default terpin) + service-mesh split. **Tujuan:** flag & setting terstruktur F11 (bukan hardcode model).

### 3.3 `adopt/yolo-cctv-vlm/basira-video-intelligence/` — arsitektur F11

- Aturan: **“CV produces the facts; the AI layer judges and explains”** + 3 lapis (perception → intelligence/VLM-verification → product/API+dashboard+copilot). **Tujuan:** boundaries F11/F37 (deteksi/acak ≠ vonis orang).
- Zone analytics: restricted-zone (sekali-per-entry), loitering (dwell), crowding (limit+cooldown), line-count in/out. **Tujuan:** event F11 (sudah ada `POST /v1/qc/photos mode=monitoring` + m9 + purge).

### 3.4 `adopt/yolo-cctv-vlm/argus/` — F11 risk engine

- Risk engine kontekstual (zona/arm/dwell/asal/perilaku/waktu/kontak/otorisasi) → **1 alert per insiden, bukan per frame**. **Tujuan:** agregasi event F11.
- Estimasi metrik hanya setelah kalibrasi ground-plane 4-titik. **Tujuan:** larangan mengarang metrik.
- Security Console: arm/disarm, grant pengunjung/kendaraan, timeline risiko, escalation feed. **Tujuan:** UI F11.
- Tenant-aware auth + stream-URL validation + retention controls. **Tujuan:** keamanan & retensi F11.

### 3.5 `adopt/yolo/*` (25 repo, `YOLO-REPOS.md`) — F37 (luar AT-08)

- **Top Pick #1 KitchenGuard-AI** (YOLOv11s+FastAPI+Telegram): cocok untuk flag `cctv_analytics`/skor kru (F37).
- **Top Pick #2 YOLOv8-CCTV-Analytics** (ByteTrack, zone/line-crossing, heatmap, event log, PDF, SQLite): pola event-log F11/F37.
- Kategori A (dapur langsung): `food-hygiene-vision`, `ppe-compliance-detection-restaurants-`, `canteen-hygiene-detection` — pola kamera dapur F37.
- Kategori B (CCTV/tracking) dan C (PPE) — pola tracking dan PPE safety, tidak dipakai untuk verdict foto ompreng.

### 3.6 `adopt/kitchen-rag-repos/llm-gateway-api/` + `enterprise-rag-gateway/` — pola gateway

- Gateway terpusat multi-model (pola): diselaraskan dengan `adapters/`+registry di Meal QC (bukan import kode).

### 3.7 Bounding-box untuk evidence visual — `adopt/frontend-library-adopt/03-alx-react-bounding-box/` + `12-devjanar...`

- Bounding-box menandai lokasi di foto (talam/nasi/area) — evidence visual pelengkap teks evidence (`talam: nasi 1/2`).

### 3.8 `adopt/kitchen-rag-repos/` (lainnya) + `adopt/low?` — tidak ada

| Repo | Fitur | Keputusan |
|---|---|---|
| `adopt/yolo-cctv-vlm/SpatioScribe/` | **Tidak ada** (folder kosong) | — |
| `adopt/kitchen-cctv-repos-v2/` + `adopt/kitchen-gallery-cctv-repos/` | Script setup/klon galeri CCTV | Galeri F11/F37 (script), bukan registry |
| `adopt/Text2SQL/` | Text2SQL | F07, bukan AT-08 |
| `adopt/Voice_Module/` | Voice | F03, bukan AT-08 |
| `adopt/dokudata/` | Data/doc pipeline | — |
| `adopt/meal-waste-repos/` | Waste | — |
| `adopt/clinic-cold-chain/` + `adopt/Transport_Temparature_Alert/` | Coldchain | F06, bukan AT-08 |
| `adopt/face-attend-repos/` | Face attendance | — |
| `adopt/clones/*` + `adopt/git-clones/Vigileye` | Klon/UI | — |

## 4. Rencana eksekusi — profil `deepseek-v4` vision (OpenRouter murah)

| # | Langkah | File yang disentuh |
|---|---|---|
| 1 | Daftarkan provider di registry: `POST /v1/providers` (`kind=openai_compatible`, `base_url=https://openrouter.ai/api/v1`, `api_key_env=OPENROUTER_KEY`, `models={"vision":"deepseek/deepseek-v4-flash"}`, `is_default=true`) via API/UI — tanpa commit secret | `GET/POST /v1/providers` (sudah ada) |
| 2 | Verifikasi health registry: `POST /v1/providers/{id}/test` (ping chat minimum) | `providers.ping` (sudah ada) |
| 3 | Foto ompreng nyata → verdict: `POST /v1/qc/photos` dengan `api_key_env=OPENROUTER_KEY` (di `~/.bashrc`) | Sudah jalan bila provider terdaftar; tanpa itu `_vision_now()` → fallback `unconfigured` → `502 {"detail":"vision_gagal:…"}` |
| 4 | Ganti model cukup ganti baris `models.vision` (P1) | `providers.resolve(conn, "vision")` |
