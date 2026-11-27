# Ledger Riset Web ML — 2026-11-17

> **Catatan historis (2026-11-27).** Dokumen ini ditulis saat penyedia inferensi masih Vultr.
> Penyedia kini **aivokey** (`https://api.aivokey.dev/v1`, ADR-0008). Angka, model, dan harga
> di bawah adalah catatan pengukuran pada tanggalnya — **jangan dipakai sebagai rencana berjalan**.
> aivokey tidak punya embedding/rerank/TTS/decision router.

Laporan lama (iterasi 2–20 berisi "temuan" kosong berlabel JENUH) dihapus, tidak diaudit.
Berkas ini hanya memuat baris bersumber.

Catatan metode: mesin pencari web mati pada sesi ini (`No search results found` untuk semua
query sejak iterasi 4). Iterasi 4–20 dikerjakan lewat sumber primer langsung: API/docs Vultr,
Hugging Face, arXiv API, PubMed E-utilities, MDN, RAGAS docs. Yang tidak bisa diakses ditandai
`tidak terverifikasi` + alasannya — tidak dikarang.

## Iterasi 1 (dikoreksi) — katalog & harga Vultr

| Model (D1) | Harga | Konteks | Limit | Status |
|---|---|---|---|---|
| `deepseek-v4.1-flash-1017` | $0,15 in / $0,60 out per 1M | 1M | — | VERIFIED |
| `glm-5.3` | $0,75 in / $3,00 out per 1M | 1M | 30 rpm / 8 konkuren | VERIFIED |
| `glm-5.3-flash` | $0,10 in / $0,35 out per 1M | 1M | — | VERIFIED |
| `qwen3-embedding-4b` | $0,05 per 1M | 32K | 120 rpm / 16 konkuren | VERIFIED |
| `bge-reranker-v2-m3` | $0,05 per 1M | 8K (truncate senyap, tetap ditagih) | 120 rpm / 16 konkuren | VERIFIED |
| `whisper-large-v3-turbo` | $0,0000111 / detik | — | — | VERIFIED |
| `qwen3-asr-1.7b` | $0,0000075 / detik | — | — | VERIFIED |
| `granite-speech-5.0-2b` | $0,00000555 / detik | — | — | VERIFIED |
| `qwen3-tts-12hz-1.7b` | $0,00028 / detik | — | — | VERIFIED |
| `clef-flash` | $0,05 per 1M | 256K | — | VERIFIED |

Sumber: https://api.vultrinference.com/docs/models · `GET /v1/models` (33 model, tanpa harga).

## Iterasi 2 — Managed Postgres + pgvector

| Klaim | Angka | Sumber | Status |
|---|---|---|---|
| pgvector aktif di Vultr Managed PostgreSQL | `CREATE EXTENSION vector` | docs.vultr.com/ai-powered-search-with-pgvector-and-vultr-managed-database-for-postgresql | VERIFIED |
| Koneksi base plan | 100 total / 3 reserved / 97 klien | docs.vultr.com PDF managed-database-postgresql-management | VERIFIED |
| Pooling | session / transaction / statement | docs.vultr.com connection best-practices | VERIFIED |
| Batas pgvector | vector ≤2.000 dim · halfvec ≤4.000 · HNSW m=16 ef=64 | github.com/pgvector/pgvector | VERIFIED |
| Versi pgvector di Vultr | — | — | tidak terverifikasi |

## Iterasi 3–20 — hasil

| # | Topik | Temuan (angka) | Sumber | Status |
|---|---|---|---|---|
| 3 | STT Indonesia | Whisper turbo FLEURS id 6,31% WER; Qwen3-ASR 1.7B 4,91%; Whisper large-v2 7,1% (paper) | whispernotes.app/blog/qwen3-asr-vs-whisper; github.com/openai/whisper/discussions/2363 | PARTIAL (benchmark pihak ketiga, 150 kalimat) |
| 4 | Reranker | bge-reranker-v2-m3 = multilingual, 8K window, truncate senyap | huggingface.co/BAAI/bge-reranker-v2-m3 · docs Vultr | VERIFIED spesifikasi; nDCG Indonesia **tidak terverifikasi** |
| 5 | Embedding | Qwen3-Embedding-4B: 2.560 dim bawaan, 32–2.560 (MRL), 32K konteks | huggingface.co/Qwen/Qwen3-Embedding-4B | VERIFIED; skor MTEB 4B tidak ditangkap → tidak terverifikasi |
| 6 | Porsi dari 1 foto | Dua paper estimasi porsi berbasis DL; MAE absolut tidak ada di abstrak | arxiv.org/abs/2004.13188 · arxiv.org/abs/2102.00645 | PARTIAL; angka galat **tidak terverifikasi** |
| 7 | Higiene visual (hairnet/glove) | arXiv 0 hasil untuk "kitchen hygiene" + computer vision | — | tidak terverifikasi |
| 8 | Suhu HACCP/BPOM | Halaman primer tidak dapat diakses (mesin pencari mati) | — | tidak terverifikasi |
| 9 | SOP/pelaporan SPPG-BGN | — | — | tidak terverifikasi |
| 10 | Halal MUI HAS 23000 | — | — | tidak terverifikasi |
| 11 | Menu ILP/CP-SAT | arXiv 0 hasil untuk frasa "school meal" + "integer programming" | — | tidak terverifikasi |
| 12 | Forecast porsi | arXiv 0 hasil | — | tidak terverifikasi |
| 13 | Klaster wabah | arXiv 0 hasil untuk "outbreak detection" + food | — | tidak terverifikasi |
| 14 | Anomali sampel kecil | Hasil arXiv yang muncul = anomali jaringan, bukan deret waktu sampel kecil | — | tidak terverifikasi |
| 15 | Ambang RAG eval | RAGAS faithfulness = klaim didukung / total klaim (0–1); tidak ada ambang kanonik | docs.ragas.io/.../faithfulness/ | VERIFIED definisi; ambang D16 tetap OPEN |
| 16 | LLM-as-judge | GPT-4 judge >80% sepakat dengan manusia; bias position/verbosity/self-enhancement | arxiv.org/abs/2306.05685 | VERIFIED |
| 17 | Foto daur ulang | imagehash: aHash/pHash/dHash/wHash + jarak Hamming, ambang bisa diatur | github.com/JohannesBuchner/imagehash | VERIFIED metode; ambang D39 OPEN |
| 18 | Kuota offline | Chromium ≤60% disk total; Firefox min(10% disk, 10 GiB); persist() jarang ditolak; eviction jarang | developer.mozilla.org/.../Storage_quotas_and_eviction_criteria | VERIFIED |
| 19 | Semantic cache | Hit 61,6–68,8%; panggilan API turun 68,8%; positive hit >97% | arxiv.org/abs/2411.05276 | PARTIAL (satu paper, domain chatbot) |
| 20 | VLM vs CNN | MultiFoodChat: VLM zero-shot menang vs few-shot/unsupervised untuk klasifikasi makanan | arxiv.org/abs/2510.13889 | PARTIAL; biaya per 1.000 gambar **tidak terverifikasi** |

## Iterasi 8b — Singapura sebagai acuan sementara (SFA)

Mesin pencari tetap mati; sumber diambil langsung dari situs regulator. Yang ditemukan:

| Aturan | Angka | Sumber | Status |
|---|---|---|---|
| Temperature Danger Zone | **5 °C – 60 °C** | SFA "Proper Temperature for hot foods" (PDF, 1 hlm) | VERIFIED |
| Hot holding | di atas **60 °C** setelah masak & selama pengiriman | idem | VERIFIED |
| Batas waktu hot holding | tidak boleh di bawah 60 °C lebih dari **4 jam** setelah disiapkan — wajib untuk katering | idem | VERIFIED |
| Reheat | inti ≥ **75 °C selama ≥ 2 menit**, hanya boleh **sekali** | idem | VERIFIED |
| Chill untuk dipakai ulang | turun ke bawah **5 °C dalam 4 jam** setelah masak | idem | VERIFIED |
| Frozen transport | **≤ −18 °C**, suhu inti ≤ **−12 °C** | SFA "Transport Frozen and Chilled Food" (PDF) | VERIFIED |
| Chilled transport | **≤ 4 °C**, suhu inti ≤ **7 °C** | idem | VERIFIED |
| Kerangka halal | MUIS: skema sertifikasi + HCA + pengakuan FHCB; klausul rinci tidak di halaman publik | muis.gov.sg/halal | PARTIAL |
| Food Regulations SG (SFA1973-RG1) | **tidak memuat** ketentuan suhu; suhu ada di pedoman SFA, bukan di regulasi | sso.agc.gov.sg/SL/SFA1973-RG1 | VERIFIED (bahwa tidak ada) |

Bentrok dengan kode saat ini (`kitchen-qc/app/config.py:44-46`): `SUHU_DINGIN_MAX = 8.0`
lebih longgar dari SFA (4 °C simpan / 7 °C inti transport); `SUHU_HANGAT_MIN = 60.0` sudah
sama; tidak ada ambang beku (−18 °C) dan tidak ada aturan 4 jam / reheat 75 °C.

**Keputusan 2026-11-17: `config.py` tidak diubah.** Nilai berjalan tetap `SUHU_DINGIN_MAX=8.0`,
`SUHU_HANGAT_MIN=60.0`, `PELANGGARAN_MENIT=15`. Angka SFA hanya acuan dokumentasi sampai
BPOM/BGN keluar; jangan "memperbaiki" config tanpa keputusan baru.

## Konsekuensi angka

1. **Dimensi**: `qwen3-embedding-4b` bawaan 2.560 > batas `vector` 2.000 → wajib `dimensions`
   ≤ 2.000, atau `halfvec` bila versi pgvector Vultr ≥ 0,7 (belum terbukti).
2. **STT**: qwen3-asr-1.7b lebih murah 32% dan (benchmark pihak ketiga) lebih akurat di id.
   Selisih biaya absolut kecil: 270 dtk/hari × $0,0000036 = $0,00097/hari/SPPG.
3. **Router/analis**: `glm-5.3-flash` $0,10/$0,35 adalah 7,5×/8,6× lebih murah dari `glm-5.3`.
   F07 turun $0,03075 → $0,00390/hari (−87%), F05 $0,00525 → $0,00065. Total inference
   $0,0677 → $0,0363/hari (−46%), bulanan $2,64 → $1,41. **Belum diuji kualitas** — wajib
   lolos gate F10 sebelum jadi default.
4. **Limit**: embedding/rerank 120 rpm & 16 konkuren; GLM 30 rpm & 8 konkuren. Di 200 SPPG
   (beban puncak siang) ini plafon nyata; belum ada angka beban puncak.

## Sumber unik (ringkas)

S1 api.vultrinference.com/docs/models · S2 .../docs/models/qwen3-embedding-4b ·
S3 .../docs/models/bge-reranker-v2-m3 · S4 huggingface.co/Qwen/Qwen3-Embedding-4B ·
S5 docs.vultr.com pgvector guide · S6 Vultr Managed PG PDF · S7 Vultr pool best-practices ·
S8 github.com/pgvector/pgvector · S9 docs.vultr.com serverless overview ·
S10 api.vultrinference.com/docs · S11 huggingface.co/BAAI/bge-reranker-v2-m3 ·
S12 whispernotes.app/blog/qwen3-asr-vs-whisper · S13 github.com/openai/whisper/discussions/2363 ·
S14 arxiv.org/abs/2004.13188 · S15 arxiv.org/abs/2510.13889 · S16 docs.ragas.io faithfulness ·
S17 arxiv.org/abs/2306.05685 · S18 developer.mozilla.org storage quotas ·
S19 github.com/JohannesBuchner/imagehash · S20 arxiv.org/abs/2411.05276
