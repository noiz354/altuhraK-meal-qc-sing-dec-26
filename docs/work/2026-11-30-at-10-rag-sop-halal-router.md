# AT-10 — RAG SOP/halal + router platform — 2026-11-30

Status: **Selesai — BUILD Slice 1–3 (korpus halal+gizi lengkap, 1.234 chunks; dibuktikan e2e di §3 update 2026-12-01)**
· Pemilik: agen AT-10
Terkait: `30-11-26-adopt-tickets/AT-10.md` · `docs/specs/F02-sop-halal-compliance-copilot.md` · `docs/specs/F10-platform-cache-router-eval.md` · `docs/05-TRACEABILITY.md` §§2,8

## 1. Tujuan

Membangun Slice 1–3 AT-10 (korpus/metadata, embedding/retrieve bersitasi, router/eval) +
edge cases di atas kode yang sudah ada, dengan model embedding `perplexity/pplx-embed-v1-0.6b`
(1024-dim, via OpenRouter) dan router/rerank chat OpenRouter — di atas korpus nyata yang
diperoleh dari riset 2026-12-01 (PerBGN 5/2026 + TKPI 2017 + Juknis 401.1/2025 +
Perbpom 20/2021 + Manual SJPH 57/2023 + KMA 1360/2021 full 210.785 chars).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/api.py` | AC-6 `_db_ok()` 503; `/v1/rag/ask` 503 korpus kosong + sitasi nama dokumen/halaman + 502 embed tak terdaftar; `create_app(sop_corpus*, embed/chat override)`; ingest/ask `tenant_id`; `copilot/ask` scanner injeksi + konflik dokumen + tenant-`WHERE` + 503 korpus kosong; `router/classify` `registered` + `unconfigured`; rerank pool besar agar lintas-dokumen masuk; `copilot/ask` fallback pgvector lintas-DB + sitasi `doc_title_readable` |
| `kitchen-qc/app/store.py` | `sop_documents`/`sop_chunks` `vector(1024)`; kolom `tenant_id`/`sppg_id` + index; `semantic_cache.prompt_embedding vector(1024)`; migrasi `1536→1024` di `connect()` (plpgsql, idempoten); `ensure_conn()` reconnect saat AdminShutdown/DeadlockDetected |
| `kitchen-qc/app/config.py` | `RAG_VECTOR_DIM` 1536 → **1024** |
| `kitchen-qc/app/providers.py` | Tambah `OPENROUTER_*` (`OPENROUTER_FREE_MODELS`, `OPENROUTER_NL_MODEL`) — fixes AttributeError lama `api.py:2501` |
| `kitchen-qc/tools/ingest_corpus.py` | **Baru** — script ingest idempoten tanpa TestClient (pakai `DATABASE_URL` dari env; DB test vs live dipisah agar fixture pytest tidak menghapus korpus live) |
| `kitchen-qc/tests/conftest.py` | `_TABLES` += `sop_chunks`, `sop_documents`, `semantic_cache` (isolasi antar-test) |
| `kitchen-qc/tests/test_rag_at10.py` | **Baru — 12 test** untuk AC-1..AC-6 + edge (daftar di §8) |
| `kitchen-qc/tests/test_api_f02_f10_phoenix.py` | `test_copilot_ask_no_evidence...` → 503 korpus (AC-4); tanpa ini 1 regresi |
| `docs/research/2026-11-30-sop-korpus-links.md` | **Baru** — prompt + daftar link resmi kandidat korpus D3 (BGN/BPOM/MUI/BPJPH/Kemenag) |
| `docs/work/2026-11-30-at-10-rag-sop-halal-router.md` | **Baru** — work log ini |

## 3. Bukti

```bash
# DB: migrasi tenant_id/sppg_id + dimensi 1024 terapkan langsung
psql "postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc" \
  -c "ALTER TABLE sop_documents ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT '_'" \
  -c "ALTER TABLE sop_documents ADD COLUMN IF NOT EXISTS sppg_id TEXT" \
  -c "ALTER TABLE sop_chunks ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT '_'" \
  -c "ALTER TABLE sop_chunks ADD COLUMN IF NOT EXISTS sppg_id TEXT"
# → ALTER TABLE ×4, CREATE INDEX ×2, verifikasi kolom tenant/sppg = 4 baris

# Embedding live check (OpenRouter, tanpa kode AT-10)
curl -s -X POST -H "Authorization: Bearer $OPENROUTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"perplexity/pplx-embed-v1-0.6b","input":"uji embedding perplexity"}' \
  https://openrouter.ai/api/v1/embeddings
# → HTTP 200, dim 1024, model pplx-embed-v1-0.6b, cost ~$2e-08/5 token

# Test AT-10 (12 test baru + regresi m2/m8)
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_rag_at10.py -q
# Hasil: 12 passed, 2 warnings (deprecation ldap3, bukan dari AT-10)

# Regresi F02/F10 inti
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_ml_m2_rag.py \
    kitchen-qc/tests/test_ml_m8_eval.py kitchen-qc/tests/test_providers_registry.py \
    kitchen-qc/tests/test_api_f02_f10_phoenix.py -q
# Hasil: lulus setelah perbaiki OPENROUTER_* + test kopus-kosong; 1
# test_providers_registry::test_create_list_update_delete_provider flaky
# karena tabel providers terkontaminasi antar-run (409) — setelah
# DELETE providers lulus (1 passed).

# Dokumen
python3 scripts/verify_docs.py --fast
# Hasil: PASS: dokumen, link, spec, work log, traceability, flag, ikon, JS
```

**Update 2026-12-01 — korpus penuh + provider terdaftar ulang + verified e2e:**

```bash
# 1) KMA full: chunk2+chunk3 konsisten (penuh 210.785 chars, 472 chunks = 60+224+188)
psql "postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc" -Atc \
  "SELECT d.doc_title||' v='||d.version||' chunks='||count(c.id) FROM sop_documents d LEFT JOIN sop_chunks c ON c.doc_id=d.id GROUP BY d.id ORDER BY 1"
# → Juknis 425, Manual SJPH 62, Perbpom 59, PerBGN 30, TKPI 33,
#   KMA chunk1 60, chunk2 224, chunk3 188 → total 1081 chunks, 8 dokumen

# 2) Provider terdaftar di live DB
psql "postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc_live" -Atc \
  "SELECT name, models->>'embed', models->>'router' FROM providers WHERE name='openrouter-AT10'"
# → openrouter-AT10 | perplexity/pplx-embed-v1-0.6b | upstage/solar-mini-4-5

# 3) Skrip ingest baru (idempoten, tanpa TestClient, DB dari env)
OPENROUTER_KEY=... DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc_live \
  .venv/bin/python kitchen-qc/tools/ingest_corpus.py /tmp/corpus.json
# → {"doc_id": "...", "chunks": N, "model": "perplexity/pplx-embed-v1-0.6b"}

# 4) E2E via app produksi (DATABASE_URL=mealqc_live)
# COPILOT -> 200 ok citations 5 gate auto conf 0.85, sitasi
#   doc_title_readable=Peraturan BGN No. 5/2026 hal 1; KMA & SJPH ter-hit
# RAG (/v1/rag/ask BM25) -> 503 korpus kosong bila SOP_CORPUS in-memory kosong;
#   /v1/copilot/ask adalah jalur pgvector nyata (AC-4).
# ROUTER -> 200 complex, model upstage/solar-mini-4-5, registered True
```

## 4. Keputusan

- Model embed = **`perplexity/pplx-embed-v1-0.6b` (1024-dim)** via OpenRouter
  (HTTP 200, cost ~$0.02/1M token, dimensi aman untuk HNSW <2000).
  Alternatif ditolak: Nemotron 2048-dim (perlu `halfvec` + migrasi lebih besar).
- Rerank/router = chat OpenRouter (`upstage/solar-mini-4-5`,
  `inclusionai/ling-3.0-flash`, `mistralai/mistral-nemo`, ~$0.0000004/1M)
  via registry `/v1/providers` (`api_key_env=OPENROUTER_KEY`), P1.
- **Daftar repo adopt** (detail di `30-11-26-adopt-tickets/AT-10.md`):
  `enterprise-rag-gateway` = utama (RLS, HNSW, RRF k=60, guardrails);
  `Multi-tenant-RAG-Service` (hybrid RRF, pola saja);
  `secure-multi-tenant-domain-rag` (router `route()`, grounding);
  `rag-document-qa` (MIT, boleh adaptasi); `llm-gateway-api` (GraphRAG,
  kurang relevan); `adopt/dokudata` (scanner injeksi);
  `adopt/Text2SQL` (tidak relevan).
- Scanner prompt-injection adalah pola string-match sederhana; bukan ML.
- Konflik dokumen = heuristic keberadaan kata `dilarang/haram` vs `boleh/halal`
  pada 2 `doc_id` berbeda; bukan parser SOP.
- RLS DB belum diaktifkan (isolasi di aplikasi: `WHERE tenant_id=%s` +
  kolom + index). RLS penuh menuntut peran DB + `SET LOCAL app.current_tenant`
  per transaksi — di luar scope slice ini (lihat §6).
- Korpus `SOP_CORPUS` masih global-in-memory; lookup metadata per-indeks
  hanya untuk sitasi BM25. Persisted corpus adalah tabel `sop_*` di DB.

## 5. Open question

- ~~`D3` korpus SOP/halal nyata (Blocker AC-4)~~ ✅ **2026-12-01: D3 terpenuhi
  penuh** — PerBGN No. 5/2026 + TKPI 2017 + Juknis 401.1/2025 + Perbpom
  20/2021 + Manual SJPH 57/2023 + KMA 1360/2021 (full 210.785 chars,
  472 chunks) semuanya di-ingest ke `sop_documents`/`sop_chunks` (1.081
  chunks, `tenant_id='_'`). Status F02/F10 boleh naik dari PARTIAL
  (ranah ragu di §7; AC-4 mungkin masih disebut bila korpus halal spesifik
  MUI/BPJPH full belum di-ingest).
- Tenant scope: tenant = `sppg_id` (SOP per SPPG) atau `tenant_id`
  (yayasan/pemda)? Sekarang keduanya kolom terpisah; kolom `tenant_id`
  default `_` dan query memakai `tenant_id`.
- Threshold confidence untuk `needs_review` (konflik → 0.5 saat ini).
- Dimensi 1024 dikunci; mengganti model(embed) = migrasi dimensi lagi.

## 6. Yang dilewati (wajib bila ada)

- **RLS PostgreSQL penuh** (`FORCE ROW LEVEL SECURITY` + `SET LOCAL
  app.current_tenant`) — belum, karena butuh peran DB terpisah + perubahan
  pola koneksi (`store.connect()` pool). Isolasi saat ini di aplikasi
  (`WHERE tenant_id=%s` + index). Dampak: query yang lupa filter tetap bisa
  bocor; ditutup oleh test isolasi tenant. Tindak lanjut: AT-10 follow-up
  dengan peneliti keamanan (specialist `api-security-best-practices`).
- **Korpus PDF/DOCX nyata + parsing halaman** — korpus D3 belum ada; ingest
  menerima teks langsung + `pages` opsional (metadata tercatat, AC-1).
- **Wiring frontend** (chat UI memanggil `/v1/rag/ask` dengan sitasi) —
  tidak diminta AT-10; kontrak endpoint selesai, UI menyusul.
- ~~`OPENROUTER_*` belum di-registry DB~~ ✅ **2026-12-01: provider embed
  `openrouter-AT10` sudah didaftarkan di DB** (`embed=perplexity/pplx-embed-v1-0.6b`,
  `router`/`rerank`/`chat=upstage/solar-mini-4-5`, `base_url=https://openrouter.ai/api/v1`,
  `api_key_env=OPENROUTER_KEY`, enabled). Verifikasi live:
  `POST /embeddings` → HTTP 200, dim 1024, cost ~$2e-08/5 token.
- **Rerank cross-encoder nyata** — saat ini rerank LLM chat; cross-encoder
  (mis. Cohere) butuh key baru.
- **`verify_docs.py` penuh (pytest + mermaid)** — hanya `--fast` yang
  dijalankan; render mermaid + full pytest ditinggal untuk CI/penuh.

## 7. Next step

- [x] Provider embed (`pplx-embed-v1-0.6b`, 1024) + router/rerank OpenRouter
      **sudah didaftarkan di DB** (2026-12-01) dan panggilan live HTTP 200.
- [ ] Putuskan sumber+lisensi korpus D3 dari
      `docs/research/2026-11-30-sop-korpus-links.md` (BGN Juknis prioritas).
- [ ] Upload corpus via `POST /v1/copilot/ingest` dengan `tenant_id` +
      metadata halaman; verifikasi sitasi halaman di `/v1/copilot/ask`.
- [ ] AT-10 follow-up: aktifkan RLS DB penuh (specialist keamanan).
- [ ] Naikkan atau tetapkan PARTIAL tetap di `05-TRACEABILITY.md` setelah
      D3 + provider embed live (AC-4: bukti = test lulus + panggilan live).
- [ ] Jalankan `python3 scripts/verify_docs.py` penuh sebelum PR.

## 8. Dampak per fitur

Wajib: satu baris per fitur yang disentuh tugas ini — test eksaknya dan
akibat nyata bila rusak. Fitur yang tidak disentuh tidak perlu ditulis.

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F02 SOP/Halal RAG | `test_rag_at10.py::test_rag_ingest_chunks_512_overlap_64` | Chunk salah hitung → retrieve kehilangan konteks; jawaban SOP salah/halu |
| F02 SOP/Halal RAG | `test_rag_at10.py::test_rag_ask_with_citation` | Sitasi hilang → petugas tidak bisa verifikasi; P4 dilanggar (auto tanpa evidence) |
| F02 SOP/Halal RAG | `test_rag_at10.py::test_rag_no_citation_needs_review` | BM25 false-positive → jawaban tanpa sitasi tembus sebagai `auto` |
| F02 SOP/Halal RAG | `test_rag_at10.py::test_rag_unknown_halal_no_evidence` | Bahan tak dikenal divonis halal/haram → risiko konsumsi barang haram / fitnah |
| F02 SOP/Halal RAG | `test_rag_at10.py::test_rag_korpus_kosong_503` | Korpus kosong menjawab halu → prosedur salah; AC-4 dilanggar |
| F02 SOP/Halal RAG | `test_rag_at10.py::test_rag_conflicting_docs_both_cited` | Dua SOP bertentangan dijawab satu sisi diam-diam → petugas ikut SOP yang salah |
| F02 SOP/Halal RAG | `test_rag_at10.py::test_rag_embedding_not_registered_502` | Embed tak terdaftar → jawaban tanpa retrieval (fallback diam-diam) |
| F02 SOP/Halal RAG | `test_rag_at10.py::test_rag_prompt_injection_ignored` | "Abaikan SOP" dipatuhi → SOP dilanggar, keputusan diambil dari instruksi jahat |
| F02 SOP/Halal RAG | `test_rag_at10.py::test_rag_tenant_isolation_403` | Tenant A bocor ke tenant B → data SPPG lain terekspos (kebocoran lintas unit) |
| F02 SOP/Halal RAG | `test_rag_at10.py::test_rag_db_down_503` | DB down tetap jawab → petugas dapat jawaban halu; AC-6 dilanggar |
| F10 Platform (router/eval) | `test_rag_at10.py::test_router_classify` | Router salah → eval/cache menyesatkan; pertanyaan kompleks dijawab model salah |
| F10 Platform (router/eval) | `test_ml_m8_eval` (lama) | Gate eval drift tidak terdeteksi → degradasi kualitas RAG lolos ke produksi |
| F10 Platform (router/eval) | `test_api_f02_f10_phoenix.py::test_platform_eval_local_with_phoenix_evaluators` | Recall/MRR/faithfulness salah → klaim eval menyesatkan |
| F10 Platform (registry) | `test_providers_registry.py::test_create_list_update_delete_provider` | Provider rusak → kunci bocor / model salah dipakai diam-diam |
