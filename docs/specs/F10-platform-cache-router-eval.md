# F10 SPEC — Platform: Semantic Cache + Model Router + RAG-Eval

> **Feature ID** F10 · **Spec** v0.2 · **Spec status** Draft · **Impl status** PARTIAL
> **Owner** TBD · **Diperbarui** 2026-11-27 · **Layar** —
> **Endpoint** — · **Modul** `app/ml/m8_eval.py`
> **Test** `test_ml_m8_eval` · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & Sasaran
Biaya token 10 fitur bisa membengkak dan mutu jawaban compliance bisa turun diam-diam saat prompt berubah. Layer ini (dipakai bersama F01–F09) menyediakan: **semantic cache** (hemat token untuk pertanyaan berulang), **model router + fallback** (model murah untuk tugas sederhana, cadangan saat 5xx), dan **RAG-eval** (golden set + gate regresi sebelum rilis).

## 2. Cerita Pengguna
- Sebagai platform engineer, saya membatasi biaya inference dengan cache pertanyaan berulang.
- Sebagai QA, saya memblokir rilis yang menurunkan akurasi retrieval F02 di bawah baseline.

## 3. Fungsional & Acceptance Criteria
- FR-1: Semantic cache — key = embeddings (P1) dari prompt + hash konteks; kecocokan **cosine ≥ 0,95** + TTL **24 jam** → kembalikan respons tersimpan dengan `cache_hit:true`.
  - Given prompt "berapa lama makanan matang di suhu ruang?" sudah di-cache, When masuk varian "makanan matang tahan berapa jam di suhu ruang?" (cosine ≥ 0,95), Then respons berisi payload sama + `cache_hit:true`, latency **≤ 300 ms**, dan **nol** panggilan model (dicek counter `inference_calls`).
  - Given prompt tidak mirip, Then `cache_hit:false`, jawaban dari model, lalu di-cache.
  - Metric harian: `cache_hit_ratio` per fitur diekspos di `GET /v1/platform/metrics`.
- FR-2: Model router (SystemOne, P1): klasifikasi `simple|complex` → simple = model kecil/murah, complex = model besar (`OPEN-QUESTION (D1)` daftar model). Fallback: model primer mengembalikan **5xx sebanyak 2×** → otomatis pindah model sekunder, total ≤ **30 detik**, `fallback_count` +1 di metric.
  - Given model primer down (mock 5xx ×2), When request fitur F02, Then jawaban tetap terisi dari model sekunder dalam ≤ 30 detik dan `fallback_count` bertambah **1**.
- FR-3: RAG-eval (`POST /v1/platform/eval/ragas`, admin): eksekusi golden set **50** pertanyaan F02 → laporan `recall@5`, `MRR`, `faithfulness` (skala 0–1; faithfulness = proporsi klaim jawaban yang didukung kutipan).
  - Gate rilis: `MRR` turun > **0,05** dibanding baseline terakhir → respons berisi `"release_gate":"BLOCKED"`; selain itu `"release_gate":"PASS"`.
  - Given baseline MRR 0,80 dan run baru 0,74, Then `release_gate:"BLOCKED"` (selisih 0,06 > 0,05).
- FR-4: Fail-open konstitusi P6 tetap berlaku untuk fitur yang tidak lewat router.

## 4. Data Model
`semantic_cache(id, prompt_hash, embedding vector, response jsonb, hit_count int, expires_at)` · `inference_metrics(day, fitur, inference_calls, cache_hits, fallback_count)` · `eval_runs(id, suite, recall_at5 numeric, mrr numeric, faithfulness numeric, release_gate text, created_at)`

## 5. Antarmuka
- `GET /v1/platform/metrics` (200) · `POST /v1/platform/eval/ragas` (200, admin token) · `GET /v1/platform/eval/runs` (riwayat + baseline).

## 6. Pemetaan provider gateway (ADR-0010)
Serverless Inference: embeddings (cache key) + SystemOne routing + chat (evaluator faithfulness) · Managed PostgreSQL + pgvector.

## 7. Non-Goals
- Cache untuk output vision/video (hanya teks). Manajemen billing. A/B testing UI.

## 8. Open Question
- `D1` daftar model + harga per model (global). `OPEN-QUESTION (D16)` (baru): baseline awal MRR — golden set 50 butuh jawaban benar versi ahli sebelum baseline ditetapkan.

## 9. Verifikasi
Uji cache: 20 pasang prompt paraphrase (10 ≥ 0,95, 10 < 0,95) → klasifikasi hit/miss **20/20** benar; uji fallback mock 5xx → ≤ 30 dtk + counter benar; uji gate: 2 run mock (0,80→0,74 = BLOCKED; 0,80→0,77 = PASS) → **2/2** sesuai aturan FR-3.

## 10. Pecahan Tugas
- [ ] Semantic cache (embeddings key, cosine 0,95, TTL 24 jam, counter `inference_calls`)
- [ ] Router SystemOne simple/complex + fallback 5xx ×2 → sekunder
- [ ] Endpoint metric harian (`cache_hit_ratio`, `fallback_count`)
- [ ] RAG-eval runner (recall@5, MRR, faithfulness) + gate MRR −0,05
- [ ] Golden set 50 Q/A F02 (versi ahli) + baseline awal
