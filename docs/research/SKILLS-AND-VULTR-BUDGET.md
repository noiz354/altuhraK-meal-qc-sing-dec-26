# Skills Agent + Budget Vultr — Kitchen QC/SPPG-MBG

> **Catatan historis (2026-11-27).** Dokumen ini ditulis saat penyedia inferensi masih Vultr.
> Penyedia kini **aivokey** (`https://api.aivokey.dev/v1`, ADR-0008). Angka, model, dan harga
> di bawah adalah catatan pengukuran pada tanggalnya — **jangan dipakai sebagai rencana berjalan**.
> aivokey tidak punya embedding/rerank/TTS/decision router.

Tanggal: 2026-11-17 (revisi 2) · Ticket: SDD-KITCHEN-QC · Konteks: `00-CONSTITUTION.md`,
F01–F10 SPEC, `USER-JOURNEY-MOBILE-CCTV.md`, `kitchen-qc/app/`, `AGENTS.md`.

Revisi ini menjawab kritik yang valid: daftar skill sebelumnya cukup untuk **demo localhost**,
bukan untuk sistem yang dipakai dapur nyata atau dijual ke penyelenggara SPPG. Buktinya bukan
opini — grep seluruh SDD menunjukkan fitur produksi yang **tidak pernah disebut sama sekali**:

```bash
for k in 'queue|worker|celery|arq|taskiq' 'RLS|row.level' 'rate.limit|throttl' \
         'circuit|backoff' 'prompt.inject' 'RBAC|role|peran' 'pdf|excel|csv' \
         'observab|langfuse|opentelemetry|trace' 'blur|gelap|glare' \
         'compress|resize|pillow' 'structured|instructor|pydantic'; do
  printf '%-40s ' "$k"; rg -ic "$k" *.md | awk -F: '{s+=$2} END{print s+0}'
done
# queue/worker 0 · RLS 0 · rate-limit 0 · circuit/backoff 0 · prompt-injection 0
# RBAC 0 · pdf/excel 0 · observability 0 · blur/glare 0 · compress 0 · structured 0
```

## 0. TL;DR

**Fase MVP/Pilot (0 → 5 SPPG): 9 skill, sudah terpasang.** Cukup untuk membangun alur
foto → verdict → bukti → rekap harian di satu dapur, dengan webhook aman dan RAG dasar.

**Fase Production & Commercial Launch (1 penyelenggara berbayar): +15 skill, terpasang 17 Nov 2026**
(default stack §6). Queue, RLS multi-tenant, structured vision, PWA frontend, observability
(Arize Phoenix self-host), audit immutable, dan laporan resmi sudah dibekali skill —
implementasi kodenya belum ada.

| Fase | Skill | Biaya infra Vultr/bulan | Per SPPG/bulan |
|---|---|---|---:|
| MVP/Pilot 5 SPPG | 9 (terpasang) | $71 (± Rp 1,30 jt) | ± Rp 260 rb |
| Production 5 SPPG | +15 | $96 (± Rp 1,75 jt) | ± Rp 351 rb |
| Production 50 SPPG | +15 | $303 (± Rp 5,54 jt) | ± Rp 111 rb |
| Production 200 SPPG | +15 | $833 (± Rp 15,2 jt) | ± Rp 76 rb |

Biaya AI tetap kecil: **$2,64/SPPG/bulan** (± Rp 48 rb) setelah overhead 30%. Biaya produksi
yang mahal bukan token, tapi **keandalan**: worker, queue, observability, dan isolasi tenant.

```mermaid
flowchart LR
  PWA["PWA dapur<br/>kamera + antrean offline"] -->|"upload + idempotency_key"| API["FastAPI<br/>auth + tenant"]
  API -->|enqueue| Q[("Valkey<br/>queue + rate limit")]
  Q --> W["Worker<br/>vision / STT / RAG"]
  W --> IMG["Preprocess + quality gate<br/>blur · gelap · glare"]
  IMG -->|lolos| LLM["Vultr Inference<br/>structured output"]
  LLM --> GATE{"AiResult<br/>confidence + evidence"}
  GATE -->|auto / needs_review| DB[("Postgres<br/>RLS tenant_id")]
  DB --> AUD[("Audit append-only<br/>hash chain")]
  DB --> PX["Arize Phoenix (self-host)<br/>trace + eval + cost per tenant"]
  DB --> REP["PDF / XLSX<br/>rekap bertanda tangan"]
```

## 1. Metode & tingkat bukti

| Data | Sumber | Status |
|---|---|---|
| Harga token/audio/embed/rerank | `api.vultrinference.com/docs/models` (17 Nov 2026) | VERIFIED |
| Katalog model + harga audio | `GET /v1/models`, `GET /v1/audio/models` (key repo) | VERIFIED |
| Harga compute / PG / object storage / LB | docs.vultr.com + 3 mirror harga resmi (10–16 Nov 2026) | VERIFIED |
| Kurs USD/IDR 18.273,21 | open.er-api.com (17 Nov 2026 00:02 UTC) | VERIFIED |
| Install count & audit keamanan skill | skills.sh per skill (17 Nov 2026) | VERIFIED (angka registry) |
| Kebutuhan queue/RLS/observability | grep SDD = 0 penyebutan + review arsitektur | VERIFIED (gap) |
| Volume foto/audio/aduan per SPPG | Tidak ada trafik nyata | **ASSUMPTION** |

## 2. Audit production-readiness — 5 blind spot

Skor: 0 = tidak ada di spec/kode, 1 = disebut tapi tanpa desain, 2 = desain ada, 0 implementasi,
3 = production-ready.

| # | Blind spot | Bukti di repo | Yang gagal di dapur nyata | Skor |
|---|---|---|---|---:|
| 1 | Vision & media pipeline | F01 hanya `upload → verdict`; 0 kode preprocessing; tidak ada quality gate | Foto blur/gelap/glare tetap dinilai; model mengarang PASS dengan confidence tinggi; retake rate & biaya token meledak | 1 |
| 2 | NL→SQL guardrail & tenant isolation | F07 sudah punya allowlist SELECT/CTE, timeout 10 dtk, limit 1000, audit (bagus); **0** RLS/tenant_id/prompt-injection | Analyst melihat SPPG lain; query lintas tenant lolos; full scan mengunci DB produksi | 2 |
| 3 | Async queue & resilience | F01 punya `idempotency_key`; P6 retry 2×; `send_webhook` retry 3×; **0** queue/worker/circuit/rate-limit | Request FastAPI menggantung 30–120 dtk; retry Meta menggandakan aduan; 429 Vultr merambat jadi outage | 1 |
| 4 | Frontend/PWA | M13 menuntut antrean offline; DESIGN-SYSTEM ada; **0** framework, state, conflict policy | Operator tangan basah tidak bisa pakai; edit supervisor tertimpa saat sinkron; cache menyajikan SOP lama | 1 |
| 5 | Commercial readiness | 0 tenant/RBAC/PDF/Excel/observability; `ADMIN_TOKEN` statis | Tidak bisa membuktikan siapa menyetujui buang batch; tidak bisa menagih per SPPG; audit dinas ditolak | 0 |

Rincian yang harus jadi kode, bukan sekadar skill:

### 2.1 Blocker produksi per fitur

| Fitur | Blocker yang belum ada di spec/kode |
|---|---|
| F01 | Quality gate foto, antrean worker, EXIF/GPS strip, UX retake, retensi bukti |
| F02 | Korpus resmi + versi, faithfulness terukur, mode `no_evidence`, injeksi lewat dokumen RAG |
| F03 | WER pada kebisingan dapur, antrean STT, koreksi suara ("bukan 62, 52") |
| F04 | Confidence per field, review kuning, mapping nota → tabel bahan (D4 RESOLVED) |
| F05 | Status kepatuhan menunggu ambang per porsi (D4 RESOLVED), sinyal plate waste, versi menu + approval ahli gizi |
| F06 | Vendor sensor terkalibrasi, eskalasi berjenjang + ack tracking, alert ≤ 2 menit |
| F07 | RLS/tenant, prompt injection, definisi D13, uji lintas-tenant di golden set |
| F08 | WABA resmi, severity ≥ 3 ditinjau medis, dedupe webhook Meta |
| F09 | Review ahli sebelum tayang, remedial per topik, biaya video $36–$540/modul |
| F10 | Metering `cost_per_sppg_per_day`, eval gate aktif, invalidasi cache, isolasi tenant |

1. **Vision:** quality gate sebelum inferensi (Laplacian variance untuk blur, histogram
   brightness, deteksi glare), strip EXIF GPS (P4), resize ±768 px, schema output ketat
   (`verdict`, `findings[]`, `confidence`, `evidence[]`), dan tolak `422 photo_unusable`
   tanpa memanggil model. Golden set wajib memuat foto blur/gelap/glare sebagai negatif.
2. **F07:** role DB `analyst_ro` dengan `default_transaction_read_only=on` dan
   `statement_timeout=10s`; RLS `tenant_id = current_setting('app.tenant_id')`; parser
   allowlist sudah ada di spec — tambahkan uji lintas-tenant dan prompt-injection di
   golden set 25 pertanyaan; `EXPLAIN` biaya sebelum eksekusi.
3. **Queue:** worker terpisah; idempotensi di DB (`unique(endpoint, idempotency_key)`);
   dedupe webhook Meta berdasarkan `message.id`; backoff + jitter; circuit breaker per
   upstream; DLQ; prioritas (alert suhu > laporan).
4. **PWA:** React 19 + Vite + TypeScript + Tailwind + shadcn; Dexie/IndexedDB sebagai
   sumber kebenaran lokal; `_syncStatus/_lastModified/_localVersion` + tombstone; kebijakan
   konflik eksplisit (LWW per field + override supervisor); target sentuh 44 px.
5. **Commercial:** `tenant_id` di semua tabel + RLS; 6 peran (Kru, Supervisor, Kepala SPPG,
   Admin Wilayah, Auditor Dinas read-only, Superadmin); audit append-only hash-chain;
   ekspor PDF + XLSX harian; Arize Phoenix tag `tenant_id`/`sppg_id`/`user_id` + biaya per model.

## 3. Skills Fase MVP/Pilot — 9, sudah terpasang

Cukup untuk pilot, **tidak cukup untuk kontrak**. Terpasang di `.agents/skills/`, lock 9 entri.

| Skill | Install | Untuk |
|---|---:|---|
| `fastapi` | 15,7K | Endpoint F01/F03/F06 |
| `design-postgres-tables` | 5,8K pack | Skema awal |
| `pgvector-semantic-search` | idem | RAG F02 |
| `postgres-database-migration` | idem | Migrasi aman |
| `python-fastapi` | 4★ repo | Pola async + JWT/RBAC + `statement_timeout` |
| `ragas` | 6 | Eval RAG (review dulu) |
| `web-pwa-offline-first` | 147 | Dexie + antrean sync M13 |
| `web-pwa-service-workers` | 115 | Cache/update PWA |
| `whatsapp-webhooks` | hookdeck | Verifikasi `X-Hub-Signature-256` |

Yang sudah tercakup skill global (jangan duplikasi): `security-and-hardening`,
`monitoring-expert`, `ci-cd-and-automation`, `spec-driven-development`, `verification-methodology`.

## 4. Skills Fase Production & Commercial — 15, terpasang 17 Nov 2026

Semua angka install dari skills.sh (17 Nov 2026). Semua punya hasil audit Gen/Socket/Snyk;
status **warn** atau install rendah ditandai agar `SKILL.md` dibaca dulu sebelum pakai:
Socket warn = `building-pydantic-ai-agents`, `image-processing`, `shadcn`,
`prompt-injection-test`; Snyk warn = `prompt-injection-test`.

| Gap | Skill + perintah | Install | Kenapa ini |
|---|---|---:|---|
| 3 Queue | `wshobson/agents --skill python-background-jobs` | **11,8K** | Celery/RQ/Dramatiq, idempotensi, state machine, at-least-once |
| 3 Resilience | `yonatangross/orchestkit --skill distributed-systems` | 282 | Circuit breaker, retry+jitter, idempotency key, rate limit; ada script Python |
| 1 Structured output + vision | `pydantic/skills --skill building-pydantic-ai-agents --skill pydantic` | **6,4K + 2,9K** | Schema ketat, retry validasi, image input, OpenAI-compatible ke Vultr |
| 1 Image preprocessing | `jezweb/claude-skills --skill image-processing` | 2,5K | Resize/compress/EXIF dengan Pillow (Socket: warn — review) |
| 2 RLS + performa | `supabase/agent-skills --skill supabase-postgres-best-practices` | **488K** | RLS, index, query plan, pooling — resmi Supabase |
| 4 Frontend | `vercel-labs/agent-skills --skill vercel-react-best-practices` | **906K** | 70 aturan React/Next, waterfall, re-render — resmi Vercel |
| 4 UI komponen | `shadcn-ui/ui --skill shadcn` | **151K** | Komponen + Tailwind resmi, aksesibel, target sentuh |
| 5 Observability + evals | `arize-ai/phoenix --skill phoenix-tracing --skill phoenix-evals --skill phoenix-cli` | pack **5,8K** (1,8K/1,7K/1,8K) | OTel (OpenInference), evaluator + CI gate (pytest), query GraphQL — **Phoenix self-host sudah dipakai**; menggantikan peran Langfuse |
| 5 Audit immutable | `terminalskills/skills --skill audit-logging` | **10** | Tabel append-only + hash chain + trigger tolak UPDATE/DELETE; diuji PG18 40 insert |
| 5 Laporan | `anthropics/skills --skill pdf --skill xlsx` | **231K + 197K** | PDF resmi + Excel; resmi Anthropic |
| 2 LLM security | `owasp/secure-agent-playbook --skill prompt-injection-test` | 198 | Uji OWASP LLM01 untuk F02/F07/F08; resmi OWASP |

Conditional, jangan pasang sekarang:

| Skill | Kapan | Alasan ditunda |
|---|---|---|
| `auth0/agent-skills --skill auth0-fastapi-api` (461) | Hanya bila membeli IdP | `python-fastapi` sudah menutup JWT + `require_role`; Auth0 menambah biaya & vendor lock |
| `anthropics/skills --skill frontend-design` | Bila DESIGN-SYSTEM tidak dipakai | Arah visual sudah dikunci di `DESIGN-SYSTEM-KITCHEN-QC.md` |
| `wshobson/agents --skill async-jobs` / `celery-task` | Bila pilih Celery + pola canvas | Tumpang tindih dengan `python-background-jobs` |
| Flutter/Dart, LiveKit, MediaMTX, YOLO | Tidak | Mobile = PWA; tidak ada voice agent dua arah; model lokal dilarang P1 |

## 5. Perintah install

MVP/Pilot — **sudah dijalankan 17 Nov 2026** (lihat §3).

Production — **sudah dijalankan 17 Nov 2026** dengan default stack §6 (15 skill; `langfuse`
dilepas setelah konfirmasi pemakaian Arize Phoenix self-host):

```bash
cd ~/vult_integration

npx skills add wshobson/agents -s python-background-jobs -a opencode -y
npx skills add https://github.com/yonatangross/orchestkit -s distributed-systems -a opencode -y
npx skills add https://github.com/pydantic/skills -s building-pydantic-ai-agents -s pydantic -a opencode -y
npx skills add https://github.com/jezweb/claude-skills -s image-processing -a opencode -y
npx skills add https://github.com/supabase/agent-skills -s supabase-postgres-best-practices -a opencode -y
npx skills add https://github.com/vercel-labs/agent-skills -s vercel-react-best-practices -a opencode -y
npx skills add https://github.com/shadcn-ui/ui -s shadcn -a opencode -y
npx skills add https://github.com/anthropics/skills -s pdf -s xlsx -a opencode -y
npx skills add arize-ai/phoenix -s phoenix-tracing -s phoenix-evals -s phoenix-cli -a opencode -y
npx skills add https://github.com/terminalskills/skills -s audit-logging -a opencode -y
npx skills add https://github.com/owasp/secure-agent-playbook -s prompt-injection-test -a opencode -y
```

Aturan supply chain: install project-scope (tanpa `-g`), baca `SKILL.md` sebelum memberi akses
ke repo berisi foto anak, dan commit `skills-lock.json`. `npx skills remove` pernah melaporkan
sukses tanpa menghapus salinan project — verifikasi folder setelahnya.

## 6. Keputusan stack yang menahan fase produksi

Instalasi skill 17 Nov 2026 sudah mengunci **arah library** berikut (default). Konfirmasi ulang
saat implementasi: library konkret (Celery vs ARQ, Vite vs Next) bisa berubah, tapi skill
terpasang mencakup dua opsi utama.

| ID | Keputusan | Default yang disarankan | Dampak |
|---|---|---|---|
| P1 | Queue: Celery+Valkey vs ARQ | **Celery + Vultr Managed Valkey** | Skill 11,8K cocok; ARQ lebih ringan tapi ekosistem kecil |
| P2 | Frontend: React+Vite vs Next.js | **React 19 + Vite PWA** | SPA offline; Next hanya bila butuh halaman publik/SEO |
| P3 | Identitas: JWT sendiri vs Auth0 | **JWT + `require_role`** | Hindari biaya per-MAU Auth0 |
| P4 | Isolasi tenant: RLS + session var vs schema-per-tenant | **RLS + `app.tenant_id`** | Satu DB, migrasi sederhana, risiko salah set variable |
| P5 | Retensi audit vs foto | **Foto 30 hari (P4), audit 1 tahun** | Audit lebih murah dari foto; wajib untuk dinas |
| P6 | Observability: Arize Phoenix | **Self-host — sudah dipakai** | $0 tambahan; OTel/OpenInference; evaluator jadi satu tempat |

## 7. Asumsi pemakaian per SPPG per hari (ASSUMPTION — wajib diukur di pilot)

| Fitur | Volume/hari | Token/unit |
|---|---|---|
| F01 Vision QC | 15 foto (3 batch × 5) | 1.400 in + 150 out/foto |
| F03 Voice log | 3 × 90 dtk | STT 90 dtk; ekstraksi 600/200; TTS 10 dtk |
| F04 Invoice | 2 nota | 1.500/400; mapping 800/300 |
| F02 RAG SOP | 20 pertanyaan | 2.000/300; rerank 1.500 tok/chunk |
| F08 Aduan | 5 | 600/200 |
| F05 Menu | 1 | 3.000/1.000 (glm-5.3) |
| F07 NL→SQL | 10 | 2.500/400 (glm-5.3) |
| F10 Router | 60 | 500 tok (clef-flash) |

F09 video generatif tidak dihitung harian: 1 modul 10 menit = 600 dtk × $0,06–$0,90 =
$36–$540 per video. Tetap ditunda.

## 8. Biaya inference per SPPG per hari

Harga satuan (VERIFIED, `api.vultrinference.com/docs/models`, dikonfirmasi ulang 2026-11-17):
`deepseek-v4.1-flash-1017` $0,15/$0,60 per 1M; `glm-5.3` $0,75/$3,00; `glm-5.3-flash`
$0,10/$0,35; embed/rerank $0,05; whisper $0,0000111/dtk; `qwen3-asr-1.7b` $0,0000075/dtk;
`granite-speech-5.0-2b` $0,00000555/dtk; TTS $0,00028/dtk; `clef-flash` $0,05;
`qwen-image-2.1` free (evaluation). Limit: GLM 30 rpm / 8 konkuren; embed & rerank
120 rpm / 16 konkuren.

| Komponen | Biaya/hari |
|---|---:|
| F01 15 foto | $0,00450 |
| F03 STT + ekstraksi + TTS | $0,01203 |
| F04 OCR + mapping | $0,00153 |
| F02 RAG + rerank | $0,01110 |
| F08 5 aduan | $0,00105 |
| F05 menu (glm-5.3) | $0,00525 |
| F07 NL→SQL 10× (glm-5.3) | $0,03075 |
| F10 router | $0,00150 |
| **Total** | **$0,0677** |
| +30% retry/overhead | $0,0880/hari |
| **Per bulan** | **$2,64** (± Rp 48 rb) |

### 8a. Kandidat penghematan terverifikasi (belum diuji kualitas)

| Perubahan | Dampak/hari | Dampak/bulan | Risiko |
|---|---:|---:|---|
| F07 NL→SQL + F05 menu pindah ke `glm-5.3-flash` ($0,10/$0,35) | −$0,0316 | **$0,0677 → $0,0363/hari; $2,64 → $1,41/bln** | SQL/menu bisa lebih salah; wajib lolos gate MRR/faithfulness F10 dulu |
| F03 STT pindah ke `qwen3-asr-1.7b` ($0,0000075/dtk) | −$0,0010 | −$0,03/bln | benchmark id-id pihak ketiga (WER 4,91% vs whisper 6,31%), belum diuji di audio dapur |
| F03 STT pindah ke `granite-speech-5.0-2b` ($0,00000555/dtk) | −$0,0015 | −$0,045/bln | belum ada benchmark id-id sama sekali |

Angka per baris memakai volume §7 (F05 3.000/1.000; F07 10×2.500/400; F03 270 dtk/hari).
Hemat absolut kecil untuk STT; yang besar hanya F07+F05. Jangan pindah model sebelum
golden set F10 ada — penghematan $1,23/bln/SPPG tidak sepadan dengan satu laporan dinas salah.

F07 = 45% biaya AI. Pindah ke `deepseek-v4.1-flash-1017` menurunkan total ± 26% — keputusan
kualitas vs biaya. Biaya ini baru akurat setelah Arize Phoenix mencatat token nyata per tenant (B1).

## 9. Budget infra Vultr

Harga satuan (VERIFIED): compute 1 vCPU/2 GB $10, 2/4 $20, 4/8 $40; Managed PostgreSQL
1/1 $15, 2/4 $60, 4/16 $120; Managed Valkey $15; Object Storage $18 (1 TB + 1 TB egress);
load balancer $10; backup VM +20%; region sgp.

### 9.1 MVP/Pilot (belum ada worker/queue/observability)

| Komponen | Dev 1 dapur | Pilot 5 SPPG |
|---|---:|---:|
| App VM | $10 | $20 |
| Managed PostgreSQL | $15 | $15 |
| Object Storage | $18 | $18 |
| Backup VM | $2 | $4 |
| Inference | $3 | $13 |
| **Total** | **$48** (± Rp 877 rb) | **$71** (± Rp 1,30 jt) |

### 9.2 Production delta

| Komponen | 5 SPPG | 50 SPPG | 200 SPPG |
|---|---:|---:|---:|
| Managed Valkey | $15 | $15 | $15 |
| Worker VM | $10 | $20 | $40 |
| Arize Phoenix (self-host — sudah dipakai) | $0 | $0 | $0 |
| **Delta** | **$25** | **$35** | **$55** |
| **Total production** | **$96** | **$303** | **$833** |
| **IDR/bulan** | ± 1,75 jt | ± 5,54 jt | ± 15,2 jt |
| **Per SPPG** | ± Rp 351 rb | ± Rp 111 rb | ± Rp 76 rb |

Belum termasuk pajak, biaya Meta WhatsApp, dan biaya orang. PDF/XLSX tidak menambah infra.
200 SPPG: retensi foto 30 hari ± 1,35 TB → overflow storage ± $6.

## 10. Implikasi harga (bukan rekomendasi harga)

Batas bawah biaya per SPPG/bulan = (infra tetap ÷ jumlah SPPG) + inference:

- 5 SPPG: $83 ÷ 5 + $2,64 = **$19,2** → Rp 351 rb.
- 50 SPPG: $171 ÷ 50 + $2,64 = **$6,06** → Rp 111 rb.
- 200 SPPG: $305 ÷ 200 + $2,64 = **$4,17** → Rp 76 rb.

Menjual di bawah ± Rp 120 rb/SPPG/bulan pada skala 50 SPPG tidak menutup infra + AI,
sebelum biaya orang. Harga final menunggu `cost_per_sppg_per_day` terukur dan D2/D12.

## 11. Verifikasi sesi ini

| Perintah | Hasil |
|---|---|
| `rg -ic` 15 keyword produksi di SDD | 0 untuk queue, RLS, rate-limit, circuit, prompt-injection, RBAC, pdf/excel, observability, blur/glare, compress, structured |
| `GET /v1/models` / `GET /v1/audio/models` | 33 model + harga audio, exit 0 |
| fetch `api.vultrinference.com/docs/models` | tabel harga lengkap, 200 |
| fetch `docs.vultr.com` object storage | $18/1 TB, 200 |
| fetch `open.er-api.com` | IDR 18.273,21, 200 |
| `curl vultr.com/pricing` | 403 (Cloudflare) → harga dari docs + 3 mirror |
| skills.sh per skill | install count + audit tercatat di §3–§4 |
| `pytest kitchen-qc/tests -q` | 6 passed |
| `npx skills add` ×13 (15 skill produksi) | exit 0 semua (termasuk `arize-ai/phoenix` ×3) |
| `langfuse` dilepas (ganti Phoenix) | `npx skills remove` exit 0 + hapus folder + lock manual |
| `npx skills list` / `skills-lock.json` | **24 skill**, 24 entri lock |
| risk scan `rm -rf|curl…\|sh|bash|sudo` di `.agents/skills` | 0 match; 3,3 MB |

## 12. OPEN-QUESTION

| ID | Pertanyaan | Menahan |
|---|---|---|
| B1 | Token gambar nyata per foto F01 | akurasi budget AI |
| B2 | Volume foto/audio/aduan nyata per SPPG/hari | sensitivitas budget |
| B3 | Minimum/prepaid Vultr Inference | cash flow |
| B4 | Region data: sgp vs residensi UU PDP | legal + latensi |
| B5 | Biaya WhatsApp Cloud API per percakapan | total cost |
| B6 | Pajak/VAT Vultr akun Indonesia | harga akhir |
| P1–P6 | Konfirmasi library konkret (Celery vs ARQ, Vite vs Next, IdP, isolasi tenant, retensi audit, kredensial Arize Phoenix) | implementasi produksi |

## 13. Yang sengaja tidak dipasang

- Skill Flutter/Dart, LiveKit, MediaMTX, YOLO/OCR lokal — tidak sesuai stack atau dilarang P1.
- `frontend-design` — arah visual sudah dikunci di design system.
- `auth0-fastapi-api` — baru relevan bila membeli IdP.
- Skill "AI agent framework" generik (LangChain/LangGraph) — menambah framework tanpa
  kebutuhan; Pydantic AI + OpenAI SDK cukup untuk F01–F10.
- `langfuse` — sempat terpasang, **dilepas** 17 Nov 2026 setelah konfirmasi pemakaian
  Arize Phoenix self-host untuk tracing + evaluasi; biaya per tenant dipakai tag Phoenix.
- `arize-ai/arize-skills` (AX/cloud) — bukan untuk Phoenix self-host; pakai `arize-ai/phoenix`.
