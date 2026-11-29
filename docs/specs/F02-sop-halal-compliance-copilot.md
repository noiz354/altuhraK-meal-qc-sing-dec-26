# F02 SPEC — SOP & Halal Compliance Copilot (RAG)

> **Feature ID** F02 · **Spec** v0.2 · **Spec status** Draft · **Impl status** PARTIAL
> **Owner** TBD · **Diperbarui** 2026-11-27 · **Layar** —
> **Endpoint** `POST /v1/rag/ask` (target) · **Modul** `app/ml/m2_rag.py`
> **Test** `test_ml_m2_rag` · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & Sasaran
Pertanyaan operasional ("bolehkah saus dipanaskan ulang?", "logo halal wajib di kemasan porsi?") dijawab konsisten berdasar dokumen resmi (SOP SPPG/BGN, HACCP, halal MUI, aturan label BPOM) dengan **kutipan sumber** — tanpa halusinasi.

## 2. Cerita Pengguna
- Sebagai petugas dapur, saya bertanya soal aturan suhu/penyimpanan dan mendapat jawaban + kutipan halaman SOP.
- Sebagai auditor, saya memastikan setiap jawaban bisa ditelusuri ke dokumen & versinya.

## 3. Fungsional & Acceptance Criteria
- FR-1: Ingest dokumen PDF/DOCX → potong chunk **512 token** overlap **64 token** → embeddings (P1) → pgvector; tiap chunk menyimpan `doc_title`, `version`, `page`.
  - Given PDF 40 halaman, When ingest selesai, Then jumlah chunk ≥ 35 dan setiap chunk punya `page` terisi (kode **200** ringkasan `{"chunks":N}`).
- FR-2: `POST /v1/copilot/ask` (field `question`, `sppg_id` opsional) → jawaban wajib berisi `citations[]` (minimal 1: `chunk_id`, `doc_title`, `page`) ATAU `status:"no_evidence"` dengan teks persis **"Tidak ditemukan di dokumen yang tersedia."**
  - Given pertanyaan "Berapa lama makanan matang boleh di suhu ruang?", When dijawab, Then `citations` tidak kosong dan jawaban menyebut angka jam dari dokumen (nilai angka = isi dokumen `OPEN-QUESTION (D3)`) — tanpa kutipan, sistem WAJIB memilih `no_evidence`, bukan menjawab dari pengetahuan umum.
  - Given pertanyaan di luar korpus ("Siapa presiden Indonesia?"), Then `status:"no_evidence"` (kode 200).
- FR-3: Retrieval hybrid (pgvector top-**20**) → rerank cross-encoder (P1) → top-**5** ke LLM. Latency p95 < **8 detik**.
- FR-4: Setiap sesi mencatat `model`, `chunks_used`, `latency_ms` untuk evaluasi F10.

## 4. Data Model
`documents(id, doc_title, version, uploaded_at)` · `chunks(id, doc_id fk, page int, content text, embedding vector(1536))` — dimensi embeddings mengikuti model terpilih (`OPEN-QUESTION (D1)`).

## 5. Antarmuka
- `POST /v1/copilot/documents` (upload, 201) · `POST /v1/copilot/ask` (200) · `GET /v1/copilot/documents` (daftar + versi).

## 6. Pemetaan provider gateway (ADR-0010)
Serverless Inference: embeddings + rerank + chat (RAG) · Managed PostgreSQL + pgvector · Object Storage (dokumen asli).

## 7. Non-Goals
- Menjawab pertanyaan di luar korpus (wajib `no_evidence`). Terjemahan dokumen. Edit dokumen sumber.

## 8. Open Question
- `D3` korpus resmi & hak pakai (global). `D1` model embeddings (dimensi vektor). `OPEN-QUESTION (D8)` (baru): kebijakan versi dokumen — berapa lama versi lama dipertahankan di indeks saat SOP direvisi?

## 9. Verifikasi
Golden set 20 pertanyaan (15 ada di korpus + 5 di luar korpus): 15 jawaban ber-kutipan dengan `page` benar; 5 bernilai `no_evidence` **100%** (nol halusinasi); recall@5 ≥ 0,80 pada 15 pertanyaan dalam korpus (diukur F10).

## 10. Pecahan Tugas
- [ ] Pipeline ingest (chunk 512/64, metadata page+versi, embeddings)
- [ ] Hybrid retrieval top-20 + rerank top-5
- [ ] Prompt "jawab hanya dari konteks; kalau tidak ada → no_evidence" + schema `citations[]`
- [ ] Logging pemakaian model & latency
- [ ] Golden set 20 pertanyaan + skrip cek kutipan
