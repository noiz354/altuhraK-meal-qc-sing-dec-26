# ADR-0008 — aivokey menggantikan Vultr sebagai satu-satunya penyedia inferensi

Status: **Accepted** · Tanggal: 2026-11-27 · Menggantikan: `ADR-0001`

## Konteks

`ADR-0001` dan Konstitusi **P1** menetapkan bahwa semua inferensi wajib lewat Vultr
Serverless Inference API (`https://api.vultrinference.com/v1`), dan melarang model lokal.

Pada 2026-11-27 pemilik produk memutuskan mengganti penyedia ke **aivokey** untuk semua hal.
Alasan operasional: kredensial Vultr yang tersedia tidak valid
(`POST /v1/chat/completions` → `401 Invalid API key`), sementara aivokey terbukti bekerja.

## Keputusan

**aivokey** (`https://api.aivokey.dev/v1`, [OI]-compatible) menjadi satu-satunya penyedia
inferensi. P1 tetap berlaku dalam bentuk yang sama — hanya nama penyedianya berubah:

- Semua inferensi lewat API, tidak ada model lokal (Ollama, ONNX, whisper.cpp, LoRA lokal).
- Secret hanya dari env (`AIVOKEY_API_KEY` / `KEY`). Tidak pernah di-commit.
- Output tetap `AiResult` (confidence + evidence + model + prompt_version).

## Kapabilitas yang terverifikasi (2026-11-27)

Diuji langsung terhadap `https://api.aivokey.dev/v1`, bukan dari dokumentasi:

| Modalitas | Status | Bukti |
|---|---|---|
| Chat / teks | **bekerja** | `deepseek-v4.1-flash-1017` → `"ok"` |
| Vision (F01) | **bekerja** | foto dapur → `{"verdict":"PASS","confidence":0.9,"evidence":[...]}` |
| Vision lewat adapter | **bekerja** | `AivokeyVision.classify()` → `WARN`, confidence `0.7`, gate `auto`, latency `8658 ms`, evidence menyebut tangan tanpa sarung tangan |
| STT (F03) | **bekerja** | `whisper-large-v3` → `{"text": "I'm going to show you how to make a salad...", "duration": 30.87}` |
| Daftar model | 245 model | `GET /v1/models` |

## Kapabilitas yang HILANG — ini konsekuensi terpenting

Dari 245 model yang tersedia, **tidak ada**:

| Modalitas | Dipakai oleh | Akibat |
|---|---|---|
| **Embedding** | F02 SOP/Halal RAG (`m2_rag`) | RAG **tidak bisa jalan**. Tidak ada pengganti di penyedia ini. |
| **Rerank** | F02 (tahap rerank) | Idem. |
| **TTS** | F03 FR-2 (konfirmasi 2 kalimat) | TTS **tidak bisa jalan**. |
| **Decision router** | F10 (`clef-flash`, SystemOne) | Router harus diganti heuristik atau LLM biasa. |

Nama model yang hilang juga berubah: `whisper-large-v3-turbo` → `whisper-large-v3`
(aivokey tidak punya varian `-turbo`). Model image/video juga berganti
(`qwen-image-2.1` → `gpt-image-1.5`, `minimax-h3` → `minimax-m3`).

`config.py` sekarang menyetel `EMBED_MODEL`, `RERANK_MODEL`, `TTS_MODEL`, dan `ROUTER_MODEL`
ke **string kosong**. Fitur yang membutuhkannya harus menolak jalan dengan pesan jelas,
bukan diam-diam memakai model yang tidak ada.

## Konsekuensi

1. **P1 tetap mengikat**, tetapi menyebut aivokey. Konstitusi diamandemen (dicatat di
   `00-CONSTITUTION.md` §Amandemen).
2. **`app/adapters/vultr_vision.py` → `aivokey_vision.py`**, `VultrVision` → `AivokeyVision`;
   `vultr_stt.py` → `aivokey_stt.py`, `VultrSTT` → `AivokeySTT`.
3. **Env berubah**: `VULTR_INFERENCE_API_KEY` → `AIVOKEY_API_KEY`,
   `VULTR_INFERENCE_BASE` → `AIVOKEY_BASE`. Nama lama tidak lagi dibaca.
4. **F02 (RAG) dan F03 FR-2 (TTS) turun status** menjadi terblokir penyedia, bukan
   sekadar menunggu korpus/data. Dicatat di `05-TRACEABILITY.md`.
5. **Dokumen riset historis tidak ditulis ulang.** `docs/research/SKILLS-AND-VULTR-BUDGET.md`,
   `TECH-STACK-NOV2026-RECOMMENDATION.md`, dan `docs/archive/**` adalah catatan pengukuran
   yang memang tentang Vultr. Menimpanya akan memalsukan bukti. Ketiganya diberi banner
   bahwa penyedia sudah berganti.

## Alternatif yang ditolak

| Alternatif | Alasan ditolak |
|---|---|
| Tetap Vultr, minta key baru | Pemilik produk memutuskan pindah, bukan menunggu kredensial |
| Dua penyedia (Vultr untuk embedding, aivokey untuk sisanya) | Melanggar "satu penyedia" dan menambah satu set kredensial + kuota untuk satu modalitas |
| Jalankan embedding lokal | Dilarang P1 sejak awal |
| Diam-diam membiarkan `EMBED_MODEL` berisi nama model yang tidak ada | Gagal saat runtime dengan error penyedia yang membingungkan; lebih buruk daripada gagal di awal |

## Rujukan

- `docs/00-CONSTITUTION.md` P1 + §Amandemen
- `docs/adr/0001-vultr-only-inference.md` (digantikan)
- `docs/05-TRACEABILITY.md` §5C
- `docs/work/2026-11-27-migrasi-aivokey.md` (bukti perintah + hasil)
