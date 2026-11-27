# SDD Constitution — Kitchen QC & National School Meal (SPPG/MBG)

Tanggal: 2026-11-17 · Diperbarui: 2026-11-27 · Ticket: SDD-KITCHEN-QC · Cakupan: 10 fitur (F01–F10) · Status: Draft

Prinsip di bawah mengikat semua spec F01–F11. Perubahan prinsip = amandemen dicatat di file ini.

## P1. Inferensi
- SEMUA inferensi (LLM, vision, embeddings, rerank, STT, TTS, image, video) WAJIB lewat **Vultr Serverless Inference API** (`https://api.vultrinference.com/v1`).
- DILARANG menjalankan model lokal (Ollama, ONNX, whisper.cpp lokal, LoRA lokal) atau clone bobot model.

## P2. Data & Secret
- Vultr Managed PostgreSQL + pgvector → metadata + indeks RAG. Object Storage (S3-compatible) → foto, nota, audio, video.
- Secret (API key, HMAC secret) hanya via environment / secret store; tidak pernah di-commit.

## P3. Webhook
- Webhook masuk WAJIB HMAC-SHA256: header `X-Signature: sha256=<hex(hmac_sha256(secret, raw_body))>`.
- Wajib ada header `X-Timestamp` (unix seconds); selisih > 300 detik dari server = replay → tolak.
- Signature tidak valid / basi → HTTP **401** dengan body `{"error":"<invalid_signature|replay>"}`.

## P4. Privasi & Keamanan Pangan
- Foto QC: minimalkan wajah siswa (frame talam/dapur); retensi foto default **30 hari** lalu auto-purge.
- PII terbatas: nama sekolah + kode SPPG; TIDAK menyimpan nama siswa.
- Output AI bersifat **advisory** — keputusan akhir keamanan pangan tetap petugas HACCP / dinas.
- **Biometrik:** wajah/biometrik siswa dilarang. Login staf memakai PIN + **passkey perangkat**
  (WebAuthn; template tidak keluar perangkat). Face recognition di server dilarang
  (amandemen 2026-11-27, `adr/0007-staff-auth-passkey.md`).

## P5. Acceptance Criteria
- Format Given/When/Then dengan **nilai eksak** (angka, kode status, durasi, ukuran, field persis).
- Nilai harapan belum diketahui → tandai `OPEN-QUESTION (D<n>)`; jangan dianggap lulus.
- Golden set minimal 20 kasus (input + output harapan) per fitur sebelum rilis.

## P6. Bahasa & Resiliensi
- Bahasa antarmuka id-ID (istilah teknis boleh Inggris); STT/TTS id-ID.
- Inference 5xx → retry 2× (backoff 2 dtk, 6 dtk) lalu fail-open ke antrean review manual, kecuali F10 Router yang punya fallback model sendiri.
- Latency p95 per endpoint dinyatakan di masing-masing spec.

## Daftar Open Question global
| ID | Pertanyaan | Dampak |
|---|---|---|
| D1 | ~~Daftar model persis Vultr Serverless Inference~~ **RESOLVED 2026-11-17 via `GET /v1/models` (33 model)**: chat/vision `deepseek-v4.1-flash-1017` (primer) + `glm-5.3` (kompleks/sekunder) · embeddings `qwen3-embedding-4b` · rerank `bge-reranker-v2-m3` · STT `whisper-large-v3-turbo` · TTS `qwen3-tts-12hz-1.7b` · image `qwen-image-2.1` · video `minimax-h3` · decision router `clef-flash` | Semua fitur — nama model & batas kemampuan |
| D2 | Ambang skor QC (porsi/higiene/kesegaran) per jenis menu — kalibrasi ahli gizi SPPG | F01 |
| D3 | Korpus dokumen resmi: SOP SPPG/BGN, HACCP, halal MUI, aturan label BPOM — versi & hak pakai | F02 |
| D4 | Tabel AKG Kemenkes per kelompok usia + komposisi gizi bahan lokal per 100 g | F05, F04 |
| D5 | Batas durasi/ukuran & harga job text-to-image / text-to-video Vultr | F09 |
| D6 | Kanal & format integrasi resmi BGN / dinas pendidikan (asumsi sementara: webhook + JSON/CSV) | F06, F07, F08 |

## Struktur artefak

- `00-CONSTITUTION.md` (file ini) — prinsip mengikat.
- `01-PRODUCT-SPEC.md` · `02-DOMAIN-SPEC.md` · `03-ARCHITECTURE-SPEC.md` · `04-UX-SPEC.md` ·
  `05-TRACEABILITY.md` · `06-SDD-PROCESS.md`.
- `specs/F01..F10-*.md` (1 file per fitur) + `specs/SEQUENCES.md`.
- `adr/` untuk keputusan arsitektur; `design-system/` untuk token & layar.
- `FEATURE-FLAGS.md` untuk eksperimen di luar MVP.
- `research/` (bukti) dan `archive/` (read-only).

Tiap spec: Metadata → Masalah → Cerita Pengguna → Fungsional + AC → Data Model → Antarmuka →
Pemetaan Vultr → Non-Goals → Open Question → Verifikasi → Pecahan Tugas.

**Deviasi sementara:** P2 menetapkan Postgres + Object Storage, tetapi prototipe memakai SQLite.
Dicatat di `adr/0004-sqlite-prototype-deviation.md` dengan syarat keluar; bukan amandemen P2.

Amandemen prinsip wajib dicatat di file ini dan ditinjau lewat `06-SDD-PROCESS.md` §6.
