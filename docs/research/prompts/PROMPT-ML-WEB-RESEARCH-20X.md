# Prompt Riset Web 20× — Lanjutan ML Capability Map

Tanggal: 2026-11-17 · Ticket: SDD-KITCHEN-QC · Status: siap dipakai
Lanjutan dari: `ML-CAPABILITY-MAP.md` (M1–M8, D37–D40)

## 0. Cara pakai

1. Buka sesi agent baru (konteks bersih), tempel **seluruh isi §1–§7** sebagai prompt pertama.
2. Agent menjalankan **iterasi 1**, lalu berhenti dan menanyakan `lanjut?`.
3. Balas **`lanjut`** untuk iterasi berikutnya. Balas `stop` untuk berhenti. Jangan pernah
   membalas lebih dari satu kata itu — agent dilarang melanjutkan tanpa itu.
4. Target: **20 iterasi**, setiap iterasi **wajib menambah sumber baru** (0 duplikat).
   Iterasi 21–22 opsional, hanya jika diminta.

---

## 1. Konteks yang sudah dikunci (jangan diriset ulang)

- Produk: Kitchen QC / SPPG-MBG, 6 peran, offline-first, multi-tenant RLS.
- **P1**: semua inferensi lewat `https://api.vultrinference.com/v1`; model lokal/fine-tune dilarang.
- **P4**: output AI advisory. **A2**: tanpa `evidence` tidak boleh lolos.
- Model terpasang (D1 RESOLVED): `deepseek-v4.1-flash-1017`, `glm-5.3`, `qwen3-embedding-4b`,
  `bge-reranker-v2-m3`, `whisper-large-v3-turbo`, `qwen3-tts-12hz-1.7b`, `clef-flash` (router).
- Harga VERIFIED 17 Nov 2026: `deepseek` $0,15/$0,60 per 1M; `glm-5.3` $0,75/$3,00;
  embed/rerank $0,05/1M; whisper $0,0000111/dtk; TTS $0,00028/dtk.
- 8 kapabilitas M1–M8 dan 6 anti-rekomendasi sudah final di `ML-CAPABILITY-MAP.md`.
- Tugas riset ini **tidak mengubah** daftar M1–M8. Tugasnya: mengisi angka, ambang, dan
  bukti yang masih kosong (D2, D4, D37–D40) + memvalidasi harga/limit vendor.

## 2. Aturan keras

1. **Satu iterasi per balasan.** Setelah selesai, cetak blok laporan (§3) lalu berhenti.
   Dilarang menjalankan iterasi berikutnya sebelum user mengetik `lanjut`.
2. **Nol duplikat.** Sebelum mencari, baca tabel `Sumber` di berkas ledger. URL yang sudah
   ada tidak boleh dikutip lagi. Jika hasil pencarian hanya URL lama: jalankan **query
   cadangan** pada baris yang sama; jika tetap kosong, tandai `JENUH — 0 sumber baru` dan
   jangan mengulang query yang sama di iterasi lain.
3. **Tanpa angka karangan.** Setiap angka wajib punya URL + tanggal akses + kutipan ≤ 25 kata.
   Tidak ketemu → tulis `tidak terverifikasi`. Dilarang menebak, membulatkan, atau memakai
   ingatan model.
4. **Sumber primer diutamakan**: dokumentasi vendor, regulator (BPOM/BGN/MUI/Kemenkes),
   paper (arXiv/PubMed/DOI), spesifikasi resmi. Blog/forum hanya pelengkap dan diberi label.
5. **Segarkan vs lama**: sumber > 12 bulan ditandai `[lama]`; klaim harga/limit hanya boleh
   dari sumber ≤ 6 bulan atau dokumentasi live.
6. **Satu berkas ledger** yang sama untuk semua iterasi; append-only, jangan menimpa.
7. Dilarang membuka paywall, membeli, atau mendaftar akun. Dilarang mengubah kode repo.

## 3. Format laporan tiap iterasi (cetak persis blok ini)

```
ITERASI <n>/20 — <topik>
Query: <query utama> | cadangan: <query cadangan>
Sumber baru: <k> · Duplikat dibuang: <d> · Status: BARU|JENUH
Temuan (maks 5 baris, tiap baris: klaim — angka — URL — tanggal):
1.
...
Dampak ke dokumen: <D2|D4|D37|D38|D39|D40|M1..M8|harga> — <satu kalimat>
Ledger: WEB-RESEARCH-ML-2026-11-17.md (baris <x–y>)
Lanjut? (balas "lanjut" untuk iterasi <n+1>, atau "stop")
```

## 4. Berkas ledger (buat saat iterasi 1, append setelahnya)

`_docs/tasks-2026-11-17/SDD-KITCHEN-QC/WEB-RESEARCH-ML-2026-11-17.md`

```markdown
# Ledger Riset Web ML — 2026-11-17
## Query terpakai
| # | Query | Hasil baru | Status |
## Sumber
| URL | Judul | Penerbit | Tanggal terbit | Diakses | Primer? | Dipakai di |
## Temuan yang mengubah dokumen
| Klaim | Angka | Sumber | Dokumen target | Status |
```

Aturan tabel: URL unik; satu baris per URL; `Status` temuan = `VERIFIED|tidak terverifikasi|BENTROK`.

## 5. Dua puluh iterasi (query tidak boleh sama)

| # | Topik | Query utama | Query cadangan | Keluaran yang diterima | Untuk |
|---|---|---|---|---|---|
| 1 | Katalog & harga Vultr live | `site:docs.vultr.com serverless inference models pricing` | `Vultr Inference API pricing per 1M tokens 2026` | Tabel harga 7 model + tanggal dokumen | Harga, D1 |
| 2 | Limit Managed Postgres + pgvector | `Vultr Managed PostgreSQL pgvector HNSW version limits` | `Vultr managed database connection limit statement_timeout` | Versi pgvector, RAM/plan, batas koneksi | M2, arsitektur |
| 3 | STT Indonesia | `whisper-large-v3-turbo Indonesian WER benchmark` | `akurasi transkripsi bahasa Indonesia whisper besar` | WER id-ID + kondisi audio | M4b/F03 |
| 4 | Reranker multilingual | `bge-reranker-v2-m3 multilingual benchmark Indonesian` | `bge reranker v2 m3 BEIR nDCG` | nDCG/akurasi rerank + bahasa | M2 |
| 5 | Embedding 4B | `qwen3-embedding-4b dimensions MTEB multilingual score` | `Qwen3 embedding 4B Matryoshka dimension truncation` | Dimensi, skor MTEB, truncation | M2, F10 cache |
| 6 | Estimasi porsi dari 1 foto | `food portion size estimation single image accuracy review` | `food volume estimation monocular image deep learning error` | Error % porsi + keterbatasan | M1, D2 |
| 7 | Deteksi higiene visual | `computer vision hairnet glove detection food safety dataset` | `kitchen hygiene compliance detection YOLO benchmark` | Dataset + mAP/precision | M1, D2 |
| 8 | Aturan suhu HACCP/BPOM | `BPOM HACCP danger zone 5 60 celsius time temperature control` | `standar suhu penyimpanan makanan Indonesia BPOM` | Ambang suhu + durasi maks | M7, F06, D2 |
| 9 | SOP & pelaporan SPPG/BGN | `SPPG MBG standar operasional pelaporan harian BGN 2026` | `Badan Gizi Nasional laporan harian SPPG format` | Format laporan resmi + kewajiban | F06, F07, D6 |
| 10 | Halal dapur | `MUI HAS 23000 kitchen cross contamination halal requirement` | `sertifikasi halal dapur produksi persyaratan MUI` | Aturan kontaminasi silang | M2/F02, D3 |
| 11 | Optimasi menu ILP | `school meal menu optimization integer linear programming nutrition` | `diet planning constraint programming CP-SAT school lunch` | Formulasi + hasil studi | M4 |
| 12 | Forecast porsi | `meal demand forecasting school canteen MAPE` | `school lunch count forecasting cold start` | MAPE pembanding + metode | M5, D38 |
| 13 | Deteksi klaster wabah | `syndromic surveillance outbreak detection school food poisoning algorithm` | `cluster detection complaint data early warning foodborne` | Metode + ambang klaster | M3, F08 |
| 14 | Anomali data kecil | `robust z-score MAD anomaly detection small sample time series` | `anomaly detection limited data vs machine learning benchmark` | Bukti z-score vs ML | M6, F07 |
| 15 | Ambang RAG eval | `RAGAS faithfulness recall@k threshold evaluation compliance` | `RAG evaluation recall at 5 MRR threshold production` | Ambang metrik + justifikasi | M2, M8, D16 |
| 16 | Keandalan LLM-as-judge | `LLM as judge calibration bias faithfulness study 2025` | `LLM evaluator agreement human annotation reliability` | Tingkat kesepakatan + bias | M8 |
| 17 | Deteksi foto daur ulang | `perceptual hash duplicate image detection dHash pHash benchmark` | `near duplicate image detection embedding vs hash accuracy` | Akurasi hash + ambang hamming | M1, D39 |
| 18 | Kuota offline Android | `IndexedDB storage quota low-end Android Chrome eviction` | `navigator.storage.persist PWA quota Android` | Kuota nyata + perilaku eviction | Offline, M1 |
| 19 | Semantic cache | `semantic cache LLM cost saving hit rate production study` | `prompt caching vs semantic caching latency saving` | Hit rate + penghematan terukur | F10 |
| 20 | VLM vs CNN untuk inspeksi | `vision language model food inspection accuracy vs CNN YOLO cost` | `VLM zero shot defect detection food manufacturing` | Perbandingan akurasi + biaya | M1, M2 |

Opsional (hanya bila diminta): **21** `UU ITE tanda tangan elektronik PSrE dokumen resmi`
(tanda tangan laporan, D2 §9 dokumen tech stack) · **22** `Vultr Object Storage lifecycle
policy S3 compatible 30 days` (retensi foto 30 hari).

## 6. Definisi selesai

- 20/20 iterasi dijalankan, masing-masing menyebut jumlah sumber baru; total **≥ 40 URL unik**.
- Tidak ada URL yang muncul di dua iterasi (ledger membuktikan).
- Setiap angka di `ML-CAPABILITY-MAP.md` yang masih `tidak terverifikasi` punya baris ledger:
  terverifikasi (dengan kutipan) atau tetap `tidak terverifikasi` dengan alasan.
- D37–D40 diusulkan jawabannya dengan bukti, bukan opini; yang tidak ada bukti tetap OPEN.
- Ringkasan akhir: 10 baris "yang berubah" + daftar temuan yang **membantah** asumsi dokumen.

## 7. Larangan

- Dilarang menggabungkan dua iterasi dalam satu balasan.
- Dilarang mengulang query/URL yang sudah ada di ledger.
- Dilarang menulis "menurut pengalaman" atau angka tanpa URL.
- Dilarang memperluas cakupan ke model lokal, fine-tune, atau CF recommender (sudah ditolak).
- Dilarang mengedit `kitchen-qc/` atau dokumen selain ledger + `ML-CAPABILITY-MAP.md`.
