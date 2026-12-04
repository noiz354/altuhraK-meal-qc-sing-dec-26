# AGENTS.md — ai-builder-cup-26-hackathon

Platform **Meal QC / MBG-SPPG** untuk AI Builder Cup '26. Hero flow: **Kitchen Owner** menilai sisa ompreng Q1–Q4 + sinyal lapangan → memutuskan revisi menu, pengalihan sisa, atau tindak lanjut insiden.

Berkas ini untuk agen yang menulis kode di folder ini. Sumber requirement: `docs/research/source/meal-qc-requirements.txt`; inferensi: `docs/archive/MEAL-QC-INFERENCE.md`; 25 alur: `docs/specs/SEQUENCES.md`.

## 1. Kondisi kode (terverifikasi 2026-11-28)

| Hal | Nilai |
|---|---|
| Test | **200 lulus, 1 dilewati** (dengan `ENV=LOCAL` + `DATABASE_URL` PostgreSQL ter-set: `env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc .venv/bin/python -m pytest kitchen-qc/tests -q` → `200 passed, 1 skipped`) |
| Endpoint | **155 route** di `kitchen-qc/app/api.py` (4.613 baris, terhitung 2026-12-02) — hero: `POST /v1/qc/photos` (F01), `POST /v1/kitchen-logs/voice` (F03 FR-1); kontrak: `docs/api/openapi.yaml` |
| Kode | `kitchen-qc/app/` — `api.py`, `config.py`, `store.py` (PostgreSQL via `psycopg`), `cache.py`, `metrics.py`, `otlp.py`, `ml/m1..m9`, `adapters/` (gateway OpenAI-compatible), `workers/` (ARQ) |
| Framework | FastAPI 0.163.1, httpx, Pillow, pillow-heif, PostgreSQL (`store.py`) |
| UI | aplikasi Vite + React 19 per-peran di `frontend/` (admin/dapur/medis/owner/sekolah/sopir/public); prototipe statis `docs/inspiration/`; desain kanonik `docs/design-system/00-MASTER.md` |
| Deploy | **`ENV=LOCAL|DOCKER|CLOUD`** (default LOCAL) memilih target semua koneksi; `.env` = LOCAL; Docker hanya bila `ENV=DOCKER`; cloud bila `ENV=CLOUD` (DATABASE_URL wajib eksplisit). Lihat §3 |

Status fitur (level fitur): **1 BUILD, 6 PARTIAL, 4 SPEC_ONLY** — matriks di `docs/05-TRACEABILITY.md`. Level requirement lebih tinggi (5 BUILD). Jangan menaikkan status tanpa test.

## 2. Command (jangan mengarang yang lain)

Perintah test ke user WAJIB verbose (`-vv --tb=long`) agar akar gagal langsung
terlihat tanpa putaran ulang. Larangan: `tail -3` / `-q` saja untuk test gagal —
itu menyembunyikan traceback yang dibutuhkan untuk memperbaiki.

```bash
# test — WAJIB dari root folder ini (ENV=LOCAL + DATABASE_URL test), verbose
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests -vv --tb=long -p no:cacheprovider 2>&1 | tail -40

# satu test (verbose penuh + traceback panjang)
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests -vv --tb=long -p no:cacheprovider -k replay 2>&1 | tail -40

# server dev LOCAL (terverifikasi: /openapi.json → 200, POST tanpa file → 422)
cd kitchen-qc && env ENV=LOCAL ../.venv/bin/python -m uvicorn app.api:create_app --factory --port 8000

# seed — WAJIB tiap DB di-recreate/reset (ciri: tabel kosong, mis. providers/batch
# 0 baris). Tanpa seed, endpoint 404/502 palsu (bukan bug kode). Urutan baku:
env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  QC_API_KEY=dev-admin-token .venv/bin/python scripts/seed_week_ahead.py \
  --api http://127.0.0.1:8000
# lalu lokasi sekolah (dropdown kiriman dapur butuh ini):
env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python - <<'PYEOF'
import psycopg
conn = psycopg.connect("postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc")
conn.execute("""INSERT INTO locations(kind, ref_id, lat, lon, jam_makan, updated_at)
VALUES ('sppg','SPPG-01',-6.2,106.8,'10:00',NOW()),
('school','SCH-05',-6.21,106.81,'09:30',NOW()),
('school','SCH-41',-6.22,106.82,'09:45',NOW()),
('school','SCH-01',-6.19,106.79,'09:15',NOW()),
('school','SCH-09',-6.23,106.83,'10:00',NOW()) ON CONFLICT DO NOTHING""")
conn.commit()
print("lokasi ok:", conn.execute("SELECT COUNT(*) FROM locations").fetchone()[0])
PYEOF
# lalu provider vision (tanpa ini POST /v1/qc/photos -> 502 UnsupportedProtocol):
curl -s -X POST -H "X-Api-Key: dev-admin-token" -H "Content-Type: application/json" \
  -d '{"name":"google-gemini","kind":"google","api_key_env":"GOOGLE_API_KEY","models":{"vision":"gemini-flash-lite-latest","chat":"gemini-flash-lite-latest","embed":"gemini-embedding-001"},"is_default":true,"enabled":true}' \
  http://127.0.0.1:8000/v1/providers
curl -s -X POST -H "X-Api-Key: dev-admin-token" -H "Content-Type: application/json" \
  -d '{"name":"openrouter-vision","kind":"openai_compatible","base_url":"https://openrouter.ai/api/v1","api_key_env":"OPENROUTER_KEY","models":{"vision":"deepseek/deepseek-v4.1-flash","chat":"mistralai/mistral-nemo"},"enabled":true}' \
  http://127.0.0.1:8000/v1/providers
# cek: providers/batch/locations harus > 0 sebelum klaim "bug 404/502"
# catatan: data seed adalah DEMO sintetis (P4), jangan dipakai klaim produksi.


# server Docker (ENV=DOCKER) — hanya bila butuh compose
docker compose up -d valkey postgres

# server CLOUD (ENV=CLOUD) — DB & co. di managed cloud; set DATABASE_URL eksplisit dulu
# env ENV=CLOUD DATABASE_URL=postgresql://user:pass@host-cloud:5432/mealqc \
#   cd kitchen-qc && ../.venv/bin/python -m uvicorn app.api:create_app --factory --port 8000

# render semua blok mermaid di docs/*.md → docs/diagrams/ (exit non-zero bila gagal)
./render-diagrams.sh

# verifikasi penuh: dokumen + link + spec + work log + traceability + sisa-toggle + ikon + JS
# + pytest + render mermaid
python3 scripts/verify_docs.py
# cepat (lewati pytest/mermaid)
python3 scripts/verify_docs.py --fast
```

Venv sudah ada di `.venv` (uv). Recreate: `uv venv .venv && uv pip install --python .venv/bin/python -r kitchen-qc/requirements.txt`.
Tidak ada linter/typecheck/CI. Jangan menambah `ruff`/`alembic`/`pytest-cov` tanpa diminta.

## 3. Batasan keras

- **ENV={LOCAL,DOCKER,CLOUD} (default LOCAL)** — satu env var memilih target semua koneksi di `config.py`. **LOCAL**: host `127.0.0.1` (DB port host **5433**, Valkey `localhost:6379`); **DOCKER**: nama service compose (`postgres:5432`, `valkey:6379`, port internal); **CLOUD**: managed cloud — `DATABASE_URL` (dan `VALKEY_HOST` bila dipakai) wajib eksplisit, tanpa default lokal, secret `dev-*` ditolak fail-closed. `KC_ENV=dev|production` tetap ada untuk fail-closed secret; `ENV` ≠ `KC_ENV`. **DB host 5433 (LOCAL) sudah vector-ready**: `mealqc` superuser, extension `vector`+`pgcrypto` terpasang (`CREATE EXTENSION` lulus, smoke `[1,2,3]::vector` ok). **Port 5433 dilarang hanya untuk DB host lama** sebelum migrasi 2026-11-29 (tanpa `vector`). Host→container mapping Docker tetap `5434:5432` (`docker-compose.yml:31`) karena host postgres 16 mengikat 5432; DB host 5433 ≠ container 5434. Panduan lengkap: `docs/DATABASE-ACCESS.md`. **`.env` = LOCAL** (di-`.gitignore`, jangan commit).
- **P1 — registry provider, tanpa vendor lock-in:** semua inferensi (chat, vision, STT, embedding, TTS, rerank, router) lewat provider yang didaftarkan di `/v1/providers` dengan API **kompatibel-OpenAI**. Google memakai endpoint kompatibel-OpenAI resminya; provider lain memakai `base_url` bebas. Registry menyimpan hanya nama env secret (`api_key_env`), bukan nilai key. Orkestrasi agen/tool-calling memakai **Google ADK** (`google-adk`) di atas gateway yang sama. **Model lokal (mis. YOLOv11, Whisper lokal, ONNX) BOLEH dipakai** — dicatat di work log + `03-ARCHITECTURE-SPEC.md`; yang dilarang hanya memanggil model secara langsung dari `app/` di luar adapter registry (tetap wajib lewat adapter agar tidak vendor lock-in dan tetap advisory `AiResult`). MediaMTX/RTSP/HLS untuk CCTV diizinkan sebagai transpor frame.
  **Kemampuan per modalitas bergantung vendor yang dikonfigurasi** — periksa `GET /v1/models` pada `base_url` aktif sebelum mengklaim fitur bisa jalan. Fitur yang modalitasnya belum tersedia (mis. embedding/rerank/TTS/router pada konfigurasi saat ini: F02, F03 FR-2, F10) ditandai **terbatas konfigurasi**, bukan diblokir permanen; boleh dialihkan ke model lokal.
- **P2 — secret hanya dari env.** `.env` tidak ada di folder ini; mulai dari `.env.example`. `KC_ENV=production` membuat `import config` gagal bila secret kosong/lemah (fail-closed).
- **P3 — webhook wajib HMAC + anti-replay** (`security.verify()`, toleransi 300 dtk). Jangan bikin jalur webhook tanpa `verify()`.
- **P4/A1–A5 — output AI advisory.** Setiap hasil memakai `AiResult` (confidence + evidence + model + prompt_version); tanpa `evidence` → `needs_review`.
- **Observasi ≠ kesimpulan.** Sisa Q4 bukan bukti selera; foto bukan bukti gizi/keracunan/fraud; sisa piring bukan otomatis layak donasi.
- **Framework/stack frontend dan library UI bebas dipilih** (2026-12-01, keputusan owner): **CSS tidak wajib vanilla** — Tailwind CSS, shadcn/ui, dan library komponen sejenis **boleh masuk** (Vite + React 19 tetap; `design-tokens.css`/token di `docs/design-system/` tetap sumber kebenaran nilai token, Tailwind `@theme` memetakan token tersebut — lihat `docs/design-system/DESIGN.md`). Library UI/form/push/QR/PDF (mis. `lucide-react`, `react-hook-form`+`zodResolver`, `html5-qrcode`, `pdfjs-dist`/`mammoth`, Web Push) boleh ditambahkan per kebutuhan dengan catatan di work log; tetap dilarang tanpa diminta eksplisit hanya untuk **backend**: framework backend kedua, queue/DB kedua, vendor AI di luar adapter registry (P1), atau pindah ke Next.js/Supabase (tetap Vite/nginx per `frontend/Dockerfile.frontend`).
- **Aset 753 MB** (`assets/`) jangan di-`git add`; cukup sampel kecil.

## 3A. Fitur media & spasial — lazy-load wajib, wajib bukti

Empat kategori: **visual** (foto/verdict, CCTV, live monitor), **audio** (voice note, TTS),
**video** (klip insiden), **spasial** (denah 3D/SVG). Aturan ini berlaku mulai kode pertama,
bukan setelah fitur jadi.

**Feature flag dihapus 2026-12-01** (keputusan owner): tidak ada `FEATURE-FLAGS.md`, tidak ada
`data-flag-toggle`, tidak ada label "Eksperimen · data simulasi". Fitur lab selalu tampil —
yang membedakan hanyalah **lazy-load**: modul berat tidak boleh termuat sebelum pengguna membuka
layar/komponennya. `face_login_server` yang dulu LOCKED kini **diperbolehkan** (ADR-0007 direvisi;
tetap tunduk P4, DPIA/consent tetap wajib sebelum data wajah nyata diproses).

| Kategori | Permukaan | Kode | Status sebenarnya |
|---|---|---|---|
| Visual | Foto ompreng → verdict (F01) | `app/api.py` | **BUILD**, `test_api_f01` + `test_golden_f01` |
| Visual | Tile CCTV + skor kru | mock di `docs/inspiration/` | placeholder; test: `test_prototype_contracts` |
| Visual | Live pantau dapur (F11) | belum ada | **SPEC_ONLY** (ADR-0005: snapshot, bukan WebRTC); test: `test_prototype_contracts` |
| Spasial | Dapur 3D 6 zona | `docs/inspiration/kitchen-3d.js` | **BUILD di prototipe**; test: `test_3d_module_contract`, `test_heavy_modules_are_lazy_loaded` |
| Audio | Voice note → log (F03 FR-1) | `app/api.py` + `adapters/` (STT via gateway) + `docs/inspiration/media-capture.js` | **BUILD** rekam+validasi+STT+ekstraksi; TTS/triase/webhook belum; test: `test_api_f03_voice`, `test_adapter_stt`, `test_wav_encoder_writes_valid_riff_header` |
| Audio | TTS konfirmasi 2 kalimat (F03 FR-2) | adaptor TTS gateway (`adapters/openai_tts.py`) | **PARTIAL** — adaptor+endpoint ada; butuh model TTS pada konfigurasi aktif (P1) |
| Video | Klip insiden 10–30 dtk | `docs/inspiration/media-capture.js` (MediaRecorder) | **BUILD di prototipe**: rekam+simpan antrean lokal, tanpa endpoint/analisis; test: `test_media_module_contract` |

Aturan:

1. **Lazy-load wajib.** Modul berat (`three.js`, muxer, ONNX, `media-capture.js`, `live-monitor.js`,
   `kitchen-3d.js`) hanya boleh masuk lewat `import()` dinamis di dalam handler klik — tidak ada
   `<script>` top-level. Bukti: test `test_heavy_modules_are_lazy_loaded` + daftar request `script`
   di Chrome DevTools (0 byte sebelum dibuka).
2. **Tidak ada klaim "sudah dibangun".** Status hanya naik lewat `05-TRACEABILITY.md` dengan
   bukti: test lulus, atau tangkapan layar + perintah yang bisa diulang. Data simulasi harus
   dilabeli sebagai simulasi di UI (budaya P4 tetap: observasi ≠ kesimpulan).
3. **P1 berlaku untuk semua kategori.** VAD lokal, Whisper lokal, pose/face lokal, ffmpeg.wasm
   dengan model lokal **diizinkan** (dicatat di work log + ADR). Inferensi
   tetap lewat adapter registry (`app/adapters/`); audio/video diproses di klien hanya untuk
   format/ukuran, inferensi berat di server/adapter bila memungkinkan.
4. **Tidak ada klaim “sudah dibangun”.** Status hanya naik lewat `05-TRACEABILITY.md` dengan
   bukti: test lulus, atau tangkapan layar + perintah yang bisa diulang. AGENTS.md mencatat
   kebijakan, bukan menyelesaikan pekerjaan.
5. **Setiap fitur punya test yang bisa disebut namanya.** Fitur baru tanpa baris test
   eksak (`file::test`) di work log §8 tidak boleh ditandai selesai. Untuk kode JS statis,
   test-nya di `kitchen-qc/tests/test_prototype_contracts.py` (kontrak file, bukan klik manual).
6. **Setiap tugas menyebut dampaknya.** Work log §8 wajib berisi tabel
   `Fitur | Test | Dampak bila rusak`; `verify_docs.py` gagal bila bagian `Dampak` hilang.
7. **Jangan menambah mesin render kedua.** Spasial: `three.js` 0.187.0 yang sudah di-vendor;
   alternatif SVG (`panzoom`, MIT) hanya bila WebGL gagal di tablet target. Audio: Web Audio +
   encoder WAV; Video: WebCodecs + `mediabunny` (MPL-2.0) bila klip diminta.

## 3B. Ban CSS primitif — pakai elemen shadcn/UI (keputusan owner 2026-12-03)

Status: **berlaku dimanapun di proyek ini** (scope cek: `frontend/{owner,dapur,sekolah,public,sopir,admin,medis}/src` + `frontend/shared/packages`; di luar `frontend/adopt/*` dan `docs/inspiration/*`).

- **Ban:** `style={{...}}` statis + tag `<style>` di luar `design-tokens.css` + class CSS ad-hoc baru.
- **Bukan primitif (tetap boleh):** util Tailwind yang memetakan token (`bg-surface`,
  `text-status-ok`, `border-status-ok/35`, `min-h-12`, `flex gap-3`, `tnum`, `kpi-num`,
  `skeleton-bar`, `tag`) + komponen `shared/packages/ui/shadcn/*`
  (`Card`/`Badge`/`Button`/`Alert`/`Table`/`Sheet`/`Skeleton`, `cn()`) + `EmptyState`.
- **Satu-satunya pengecualian** — nilai yang benar-benar dinamis runtime (lebar `qbar`
  `%`, `viewBox` SVG, warna dari array, ukuran video/canvas). Wajib marker di baris yang
  sama / 2 baris sebelumnya, bila tidak `verify_docs.py` gagal:
  ```tsx
  // PRIMITIVE-ALLOW: lebar dinamis runtime, tidak bisa di Tailwind statis
  <i style={{ width: `${pct}%` }} />
  ```
- **Penegakan:** `check_primitive_css()` di `scripts/verify_docs.py` (jalan di `--fast`,
  tanpa pytest). Pagu per file: `frontend/shared/packages/ui/primitive-allowlist.txt`
  (280 titik kakek 2026-12-03 — nilai awal, hanya boleh turun). File baru tanpa allowlist
  yang berisi primitif = FAIL. Aturan skill yang berlaku: `shadcn` (`className` untuk layout,
  warna semantik, `gap-*` bukan `space-*`, `size-*`, `cn()`, tanpa `z-index` manual di overlay).

## 4. Agent skills

Dua lokasi, keduanya sudah ada di folder ini:

- `.agents/skills/<id>/` — 24 skill pihak ketiga (dipin `skills-lock.json`).
- `.opencode/skills/` — skill proyek lama bentuk API kompatibel-OpenAI. Dipertahankan sebagai referensi bentuk API saja; **bukan** ketergantungan vendor (P1 kini gateway generik).
- Global `~/.agents/skills/` (167 skill) juga terlihat; muat lewat ID nama direktori.

**Aturan:** maksimal **2 skill per task**; muat hanya jika task benar-benar menyentuh domainnya; `npx skills add` boleh dipakai bila perlu skill khusus (atau bila skill global di `~/.agents/skills/` tidak cukup); jangan mengubah isi `.agents/skills/`.

### Peta skill → pekerjaan

| Fase | Skill ID | Muat saat | Batas |
|---|---|---|---|
| Scope | *(mode ponytail)* | memilih fitur / memotong | jangan pakai untuk menulis spec lengkap |
| Scope | `verification-methodology` | sebelum bilang "selesai" | butuh kriteria lulus eksplisit |
| Backend | `python-fastapi` | endpoint, dependency, error, pagination | pilih ini **atau** `fastapi`, jangan dua-duanya |
| Backend | `pydantic` | schema request/response, validator | — |
| Data | `design-postgres-tables` | merancang tabel baru | pilih satu dengan `supabase-postgres-best-practices` |
| Data | `postgres-database-migration` | mengubah schema yang sudah ada | wajib ada rollback |
| Data | `pgvector-semantic-search` | F02 SOP/halal RAG (`m2_rag`) | korpus SOP belum ada (D3 OPEN) |
| Audit | `audit-logging` | ledger hash-chain, bukti tak dapat diubah | jangan klaim blockchain publik |
| Ketahanan | `distributed-systems` | idempotency event, retry, lock | jangan bikin queue baru |
| Keamanan | `api-security-best-practices` | auth, rate limit, upload | — |
| Keamanan | `prompt-injection-test` | input lapangan dipakai di prompt | foto/voice note = input tidak tepercaya |
| Async | `python-background-jobs` | analisis > 2 dtk, batch 100 foto | demo tetap butuh hasil sinkron |
| Gateway | *(tanpa skill vendor)* | memanggil model chat/vision/STT/embedding/TTS | semua lewat `app/adapters/` (gateway OpenAI-compatible, env); orkestrasi agen via Google ADK (`google-adk`) bila perlu tool-calling |
| Vision | `image-processing` | resize/EXIF/HEIC/thumbnail foto ompreng | jangan ganti `precheck()` tanpa kalibrasi ulang |
| Eval | `ragas` + `phoenix-evals` | mengukur kualitas jawaban/SOP | butuh dataset; maks 2 skill ini bersamaan |
| Observability | `phoenix-tracing` | trace panggilan model saat debug | hanya jika Phoenix tersedia |
| Lapangan | `web-pwa-offline-first` + `web-pwa-service-workers` | upload foto dari sekolah sinyal buruk | pilih satu sesuai kebutuhan antrean |
| Integrasi | `whatsapp-webhooks` | laporan masuk via WhatsApp | opsional, di luar hero flow |
| UI | `shadcn` / `vercel-react-best-practices` | komponen UI/form, styling Tailwind | frontend React 19 + Vite (Tailwind/shadcn diperbolehkan sejak 2026-12-01); token tetap dari `docs/design-system/` |
| Laporan | `pdf`, `xlsx` | ekspor laporan owner | jangan taruh di jalur demo utama |
| Publikasi | `engineering-blog-post` | menulis/editing Medium (technical blog, "how we built it", postmortem, benchmark) untuk developer sceptical | pilih ini **atau** `blog-writing-guide`, jangan dua-duanya; cocok untuk draft Top 50 Stories |
| Publikasi | `blog-writing-guide` | review/improve blog teknis gaya Sentry | alternatif `engineering-blog-post` |
| Publikasi | `data-storytelling` | narasi angka/impact untuk stakeholder (angin benchmark, dampak ke anak/dapur) | pelengkap blog/LinkedIn, bukan pengganti engineering post |
| Publikasi | `linkedin-posts` | copy LinkedIn post (feed, engagement) | dipasang setelah Medium terbit; format 1080×1080 |
| Publikasi | `banner-design` | thumbnail/banner sosial (Medium 1200×630, LinkedIn 1080×1080) | platform LinkedIn/Medium; gaya bold typography |

**Jangan pakai untuk proyek ini:** semua `aws-*`, `amazon-bedrock`, `cloudflare-*`, `vercel-*` (deploy). Model lokal/`ollama` **diizinkan** (P1 baru) — dicatat di work log + ADR; tetap wajib lewat adapter registry.

## 5. Peta folder

```
kitchen-qc/app/api.py            155 route FastAPI (terhitung 2026-12-02; hero: POST /v1/qc/photos, POST /v1/kitchen-logs/voice)
kitchen-qc/app/config.py         semua env, dibaca saat import (gateway: *_BASE_URL/*_API_KEY/*_MODEL)
kitchen-qc/app/ai_contract.py    AiResult + gate()
kitchen-qc/app/security.py       HMAC sign/verify, send_webhook retry
kitchen-qc/app/store.py          PostgreSQL (psycopg) + audit hash-chain + tabel batch/live/invoice
kitchen-qc/app/adapters/         gateway OpenAI-compatible: vision, STT, chat, embedding, TTS (semua via env)
kitchen-qc/app/ml/m1..m9         precheck, RAG, triage, menu, forecast, risk, coldchain, eval, live ladder
kitchen-qc/tests/                191 test lulus; pola test baru ikuti test_api_f01.py / test_api_f03_voice.py
kitchen-qc/tests/test_prototype_contracts.py  kontrak JS prototipe: tanpa-toggle-flag (dihapus), lazy-load modul berat, encoder WAV, cleanup
kitchen-qc/tests/fixtures/       foto nyata + HEIC + blur-calibration.json
docs/                            00–06 SDD, specs/, adr/, design-system/, research/, archive/, inspiration/
docs/04-UX-SPEC.md              kontrak UX (layar, token, state, A1–A5)
docs/diagrams/                   64 SVG hasil render (semua blok mermaid di docs/)
assets/                          753 MB media demo (video/foto/audio)
```

## 6. Jebakan

- `config.py` membaca env **sekali saat import**; mengubah `os.environ` setelah import tidak berefek. Untuk test, spawn subprocess (contoh `test_production_fails_closed_without_secrets`) atau reload modul.
- `verify()` punya parameter `now=` — pakai itu untuk test replay, jangan `sleep`.
- Test tidak boleh menyentuh jaringan. `httpx.MockTransport` untuk adaptor; jangan set `WEBHOOK_OUT_URL`.
- `MAX_UPLOAD_MB=8`; HEIC butuh `pillow_heif.register_heif_opener()` (sudah dipanggil di `m1`).
- Endpoint mengembalikan 401 tanpa `X-Api-Key` (`QC_API_KEY`, dev: `dev-admin-token`).
- Repo ini **punya `.codegraph/`** (daemon berjalan): pencarian simbol/flow wajib `codegraph_explore` dulu; `rg` hanya setelah 5 query codegraph berbeda gagal (catat ke-5 query itu).

## 7. Dokumentasi pengerjaan (wajib)

Setiap tugas — kode, dokumen, desain, riset, QA — meninggalkan **dua artefak**:

1. perubahan pada dokumen kanonik yang relevan (§7.2), dan
2. **work log** di `docs/work/YYYY-MM-DD-<slug>.md`.

Jawaban chat bukan dokumentasi. Tulis work log saat kerja, bukan hanya di akhir.

**Yang dilewati wajib dicatat.** Setiap kalimat “saya lewati / tidak sempat / belum
diverifikasi / hanya simulasi” di jawaban chat harus punya baris di file md — di work log
tugas itu (§5/§6) atau di register akumulasi `docs/work/YYYY-MM-DD-yang-dilewati.md`.
Tanpa baris di md, klaim “selesai” tidak sah. Contoh pertama: `2026-11-27-yang-dilewati.md`
(§6: P1–P5, V1–V4, N1–N5, A1–A5, D1–D5, M1–M4, F1–F4).

### 7.1 Work log (selalu)

- Mulai dari `docs/work/_TEMPLATE.md`; satu file per tugas, nama `kebab-case`.
- Minimal: tujuan, perubahan, file yang disentuh, perintah + hasil **eksak**, keputusan,
  open question, next step.
- Jangan menyalin isi spec; tautkan path + bagian (`specs/F01-...md` §3).
- Tugas lanjutan memakai file yang sama (tambahkan tanggal), bukan file baru.

### 7.2 Dokumen kanonik yang wajib diperbarui

| Pekerjaan | Wajib diperbarui |
|---|---|
| Fitur / perilaku / AC | `specs/Fxx-*.md` + `05-TRACEABILITY.md` (+ test) |
| Kontrak / arsitektur / keamanan | `03-ARCHITECTURE-SPEC.md` + `adr/NNNN-*.md` |
| Aturan domain / invarian / open question | `02-DOMAIN-SPEC.md` |
| Lingkup / metrik / flag | `01-PRODUCT-SPEC.md` + `FEATURE-FLAGS.md` |
| UX / token / layar / state | `design-system/` + `04-UX-SPEC.md` |
| Proses / DoR-DoD / review | `06-SDD-PROCESS.md` |
| Riset / pengukuran | `research/<TOPIK>.md` + work log (metode + reproduksi) |
| Bug fix | work log + test regresi; spec hanya bila perilaku berubah |
| Deploy / ops | work log + `03`/README; jangan pernah menulis secret |
| Dokumen usang | pindah ke `archive/` + peta di `05` §8 |

### 7.3 Aturan bukti

- Setiap klaim: perintah + hasil eksak (angka, kode status, jumlah test).
- Tanpa bukti → `OPEN-QUESTION`, bukan “sudah jalan”.
- Setiap fitur yang disentuh: sebut nama test eksaknya (`file::test`) + dampak bila rusak
  di work log §8. Test yang tidak bisa dijalankan (perangkat, kamera, jaringan) dicatat
  sebagai baris "dilewati", bukan dihitung lulus.
- Diagram **mermaid** wajib dirender: `./render-diagrams.sh` → `gagal: 0`
  (work log ikut dipindai).
- Perubahan status fitur hanya lewat `05-TRACEABILITY.md`; jangan ubah angka di tempat lain.

### 7.4 Checklist akhir tugas

- [ ] Work log `docs/work/...` ditulis.
- [ ] Dokumen kanonik sesuai §7.2 diperbarui.
- [ ] `python3 scripts/verify_docs.py` → PASS penuh (pytest + mermaid).
- [ ] `05-TRACEABILITY.md` diperbarui bila status/bukti berubah.
- [ ] Test/lint/diagram dijalankan; hasil dicatat.
- [ ] Open question punya ID + dampak.
- [ ] Yang dilewati tercatat di md (work log §5/§6 atau `YYYY-MM-DD-yang-dilewati.md` §6).
- [ ] Tidak ada dokumen duplikat; tautkan yang sudah ada.

## 8. OPEN-QUESTION (jangan dikarang)

1. Ambang confidence untuk auto vs `needs_review` (D2).
2. Jumlah sampel minimum ompreng (berkas menyebut 10; belum tervalidasi).
3. Ambang suhu/rantai dingin (D12) dan AKG per porsi (D4/D11).
4. Korpus SOP/halal (D3) — belum ada dokumen sumber.
5. Arti "2 ORANG" di braindump: ukuran tim atau peran (belum terkonfirmasi).

## 8A. Keputusan arsitektur (layered modular monolith — bukan clean/hex)

Diputuskan **2026-11-28** (sesi observability + Valkey + F11 live).

### Bentuknya sekarang

| Lapisan | Isi | Contoh nyata |
|---|---|---|
| `app/api.py` | 30+ endpoint FastAPI + middleware (rate limit, metrics, CORS) | `qc_photo`, `get_batch`, `get_live_frame` |
| `app/config.py` | **Semua env satu tempat**, dibaca sekali saat import; fail-closed bila kosong | `DATABASE_URL`, `RATE_LIMIT_*`, `VALKEY_*`, `QC_CAMERAS`, `CACHE_*`, `OTEL_*` |
| `app/store.py` | Persistensi PostgreSQL (tabel + audit hash-chain + `live_frames`/`invoices`/`incidents`/`redistributions`) | `create_batch`, `put_waste`, `purge_live_frames` |
| `app/ml/m1..m9` | Logika ML/aturan terisolasi dari HTTP | `m1.precheck`, `m9_live_ladder.choose_rung` |
| `app/adapters/` | Adaptor gateway OpenAI-compatible (vision/STT/chat/embedding/TTS, semua via env) | `openai_chat`, `openai_embed`, `openai_tts` + adaptor vision/STT |
| `app/api_layar/` | State machine batch + rate limiter (Redis/Valkey) | `BatchStateMachine`, `RateLimiter` |
| `app/cache.py` + `app/metrics.py` + `app/otlp.py` | Cache Valkey (`live:policy`, `batch:*`), metrics Prometheus (`http_requests_total`, histogram), trace OTLP | `ValkeyCache`, `MetricsRegistry` |
| `app/workers/` | ARQ task (8 fungsi) + `WorkerSettings` (max_jobs=4, retry 3x) | `vision_job`, `stt_extract_job` |
| `app/coldchain/`, `app/sop/` | Webhook coldchain + SOP retriever (BM25) | `verify`, `search` |

### Kenapa bukan clean architecture / hex

- Tidak ada **port/adapter** terpisah: domain tidak diisolasi dari infra — `store.py` langsung `psycopg`, `config.py` dibaca saat import (test ubah env harus spawn subprocess).
- `api.py` satu file raksasa (~700 baris) mencampur HTTP + validasi + DB + cache + metrics. Clean arch akan memecah jadi `routers/`, `services/`, `repositories/`, `schemas/`.
- Tidak ada **use-case boundary**: logika bisnis `m1..m9` tidak diisolasi dari framework (FastAPI/pydantic di `api.py`).

### Kenapa layered monolith adalah pilihan yang benar untuk fase ini

- Tim 1 slot + 140 test + hackathon ~1 slot: clean arch menambah lapisan tanpa membayar biaya kerumitan yang belum ada (1 proses, 1 Postgres, 1 Valkey).
- Yang **sudah dipisah** (baru dicicil dari 2026-11-28): `cache.py` (Valkey), `metrics.py` (Prometheus), `otlp.py` (OTLP), `m9_live_ladder.py` (rung). Pola ini membuat idempotency/cache/metrics bisa dites tanpa HTTP.
- Satu-satunya yang **jangan** diubah sembarangan: `config.py` tetap satu pintu env; jangan baca env di tempat lain.

### Kapan naik ke clean architecture (pemicu eksplisit)

1. `api.py` > 1.500 baris atau > 50 endpoint → pecah jadi `routers/`.
2. Ada 2+ instance API (rate limit/cache harus shared — sudah ke Valkey; berikutnya `store` harus pakai connection pool, bukan `psycopg.connect` per request).
3. Menambah modalitas/vendor gateway baru → tetap lewat `adapters/` + env (`*_BASE_URL`/`*_API_KEY`/`*_MODEL`); dilarang hardcode URL vendor atau memanggil API non-kompatibel-OpenAI langsung dari `api.py`/`ml/`.

### Yang sudah di luar kode (konfig, bukan hardcode)

Semua nilai operasional sekarang dari env — jangan taruh di `api.py`:
`RATE_LIMIT_PER_MINUTE/WINDOW_S`, `VALKEY_HOST/PORT/DB`, `CACHE_ENABLED/TTL_*`, `OTEL_*`, `MAX_UPLOAD_MB/AUDIO_SECONDS`, `HMAC_TOLERANCE_S`, `ALLOWED_*_EXTS`, `LIVE_*`, `QC_CAMERAS`, `ESCALATION_*`. Daftar lengkap di `config.example.env` dan `.env.example`.

## 9. Sebelum submit

1. `git init` + commit tanpa `.env`, `.venv`, `assets/` besar.
2. Prototipe 3 peran + Labs sudah ada di `docs/inspiration/`; sambungkan ke API sebelum submit.
3. Satu panggilan **gateway nyata** (vendor sesuai env aktif) dengan foto dari `assets/5-foto-foto-kafe-dapur-kota-desa/`, simpan bukti.
4. Dockerfile + URL demo.
5. README demo 3 menit; tandai item FAKE sebagai data simulasi.