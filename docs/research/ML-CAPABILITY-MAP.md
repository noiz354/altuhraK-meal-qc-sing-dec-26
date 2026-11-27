# ML Capability Map — Kitchen QC / SPPG-MBG

> **Catatan historis (2026-11-27).** Dokumen ini ditulis saat penyedia inferensi masih Vultr.
> Penyedia kini **aivokey** (`https://api.aivokey.dev/v1`, ADR-0008). Angka, model, dan harga
> di bawah adalah catatan pengukuran pada tanggalnya — **jangan dipakai sebagai rencana berjalan**.
> aivokey tidak punya embedding/rerank/TTS/decision router.

Tanggal: 2026-11-17 · Ticket: SDD-KITCHEN-QC · Status: Draft
Sumber: `00-CONSTITUTION.md` (P1–P6), `F01–F10_SPEC.md`, `AI-FIRST-GAP-ANALYSIS-SELLABLE.md`,
`SKILLS-AND-VULTR-BUDGET.md` (harga VERIFIED), `models.md`.

## 0. Vonis

"Daftar semua model ML" adalah pertanyaan yang salah. Dari 14 kandidat, **8 layak dibangun**
(empat sudah ada di spec: M1, M2, M3, dasar M8; empat belum: M4–M7), **6 sebaiknya tidak**, dan **nol** yang berbentuk
recommender system klasik (collaborative filtering). Yang benar-benar mengubah hasil di dapur
adalah: **vision lensa + RAG bersitasi + klaster aduan + optimasi menu + kalibrasi ambang**.
Model paling berharga justru yang tidak dipanggil per request: **loop label manusia → golden
set → ambang** (A4/A5), karena tanpa itu semua angka `confidence` hanya karangan.

Batas keras yang menyaring daftar: **P1** (semua inferensi lewat
`https://api.vultrinference.com/v1`, dilarang model lokal), **P4** (output advisory),
**A2** (tanpa `evidence` tidak boleh lolos). Model yang tidak bisa menyuplai `evidence`
tidak masuk daftar, sekelas apa pun akurasinya.

## 1. Peta kapabilitas

```mermaid
flowchart TB
  classDef ada fill:#dcfce7,stroke:#16a34a,stroke-width:2px,color:#052e16;
  classDef baru fill:#fef9c3,stroke:#ca8a04,stroke-width:2px,color:#422006;
  classDef tolak fill:#fee2e2,stroke:#dc2626,stroke-width:2px,stroke-dasharray:4 3,color:#450a0a;
  classDef data fill:#e0e7ff,stroke:#4f46e5,stroke-width:2px,color:#1e1b4b;

  subgraph SENSE["Sensor (persepsi)"]
    M1["M1 Vision QC + pre-gate foto<br/>F01"]:::ada
    M3["M3 Triage aduan + klaster wabah<br/>F08"]:::ada
    M4b["M4b STT/TTS log suara<br/>F03"]:::ada
  end
  subgraph GROUND["Grounding (bukti)"]
    M2["M2 RAG SOP+insiden bersitasi<br/>F02 + bge-reranker"]:::ada
    M8["M8 Eval gate + kalibrasi ambang<br/>F10 + Phoenix"]:::baru
  end
  subgraph DECIDE["Keputusan (ranking/optimasi)"]
    M4["M4 Menu 10 hari = CP-SAT<br/>bukan CF"]:::baru
    M5["M5 Forecast porsi (SQL musiman)"]:::baru
    M6["M6 Ranking risiko inspeksi<br/>skor transparan"]:::baru
    M7["M7 Prediksi cold-chain<br/>kurva Newton per box"]:::baru
  end
  subgraph NOPE["Tidak dibangun"]
    X1["CF / matrix factorization / two-tower"]:::tolak
    X2["CNN/YOLO lokal, fine-tune"]:::tolak
    X3["Chatbot kedua di luar F02"]:::tolak
    X4["GNN fraud / RL"]:::tolak
  end

  M1 --> M8
  M2 --> M8
  M3 --> M6
  M1 --> M6
  M4 -->|"qty/hari"| M5
  M7 --> M6
  M8 -.->|"ambang D2/D4"| M1
  M8 -.->|"gate MRR"| M2
```

## 2. Delapan yang layak

| ID | Kapabilitas | Fitur | Teknik (bukan buzzword) | Model / Vultr | Prasyarat data | Metrik lulus | Biaya delta |
|---|---|---|---|---|---|---|---|
| M1 | Skor porsi/higiene/kesegaran + tolak foto blur | F01 | VLM + quality pre-gate deterministik (Laplacian variance, luminance, dHash near-dup) | `deepseek-v4.1-flash-1017` | 20 foto golden per kategori (P5) | Golden set: verdict benar ≥ 18/20; foto blur ditolak sebelum panggil model | −10–20% token vision (pre-gate), sisa $0,0045/hari/SPPG |
| M2 | Jawab SOP/halal dengan kutipan halaman | F02 | chunk 300–500 tok → embed → top-k → rerank → jawab hanya dari chunk | `qwen3-embedding-4b`, `bge-reranker-v2-m3`, `deepseek-v4.1-flash-1017` | Korpus D3 (SOP BGN, HACCP, halal MUI) | `recall@5`, `MRR`, `faithfulness`; gate MRR −0,05 | $0,0111/hari/SPPG (sudah dihitung) |
| M3 | Klasifikasi aduan + klaster gejala wabah | F08 | Klasifikasi severity (temp 0) + embedding KNN + jendela waktu 24 jam | chat + `qwen3-embedding-4b` | 30 aduan berlabel | Klaster wabah palsu < 1/minggu; recall klaster nyata ≥ 0,8 | +$0,0002/hari/SPPG |
| M4 | Menu 10 hari patuh AKG/biaya/alergen | F05 | **Constraint optimization (CP-SAT/ILP)**, bukan collaborative filtering; LLM hanya usul kandidat & teks | `glm-5.3` (opsional) | Tabel AKG + gizi bahan (D4) | 100% menu memenuhi kalori/protein/budget; 0 alergen terlarang; gizi dihitung deterministik (FR-2) | $0,00525/hari/SPPG (produksi: solusi CPU $0) |
| M5 | Perkiraan porsi dimasak vs diterima | F05/F06 | Baseline musiman SQL (hari sekolah, libur, rolling median 4 minggu) — bukan model terserve | — (SQL) | 8–12 minggu histori | MAPE ≤ 10% setelah 12 minggu; sebelum itu jangan dipakai untuk belanja | $0 |
| M6 | Urutan kunjungan supervisor (top-N) | F07/F06/F08 | Skor risiko transparan (z-score porsi + pelanggaran suhu + klaster aduan + hasil audit terakhir); bobot integer di SQL, bukan model black-box | — (SQL), `clef-flash` opsional untuk narasi | 1 siklus inspeksi berlabel | Supervisor menemukan pelanggaran nyata di ≥ 5 dari 10 kunjungan teratas | $0 |
| M7 | "Box akan lewat 5 °C dalam X menit" | F06 (gap) | Kurva pendinginan Newton per box, fit dari 2 titik suhu + suhu ruang | — (Python deterministik) | 1 minggu log suhu per box | Peringatan ≥ 20 menit sebelum ambang; false alarm ≤ 1/hari/box | $0 |
| M8 | Gate rilis + kalibrasi ambang | F10 + A4/A5 | Golden set + LLM-as-judge (faithfulness) + label manusia; ambang D2/D4 diisi dari data, bukan tebakan | `glm-5.3` (judge), Phoenix evals | 20 kasus/fitur (P5), 2 ahli pangan | Run eval: MRR/faithfulness dilaporkan; rilis BLOCKED bila MRR −0,05 | ≈ $0,19/run (50 pertanyaan), mingguan |

Bukti harga: `SKILLS-AND-VULTR-BUDGET.md` §8 — embed/rerank $0,05/1M tok, `deepseek-v4.1-flash-1017`
$0,15/$0,60/1M, `glm-5.3` $0,75/$3,00/1M (VERIFIED 17 Nov 2026).

F03 (STT/TTS `whisper-large-v3-turbo` / `qwen3-tts-12hz-1.7b`) dan F04 (OCR nota lewat vision)
sudah berjalan di spec masing-masing dan tidak diulang di sini — keduanya model yang dipanggil,
bukan kapabilitas baru.

Sumber harga: `api.vultrinference.com/docs/models` + `GET /v1/models` (33 model, tanpa harga;
VERIFIED 2026-11-17). Batas yang mengikat: `qwen3-embedding-4b` bawaan **2.560 dimensi** >
batas `vector` 2.000 → wajib `dimensions` ≤ 2.000 (MRL 32–2.560) atau `halfvec` (butuh
pgvector ≥ 0,7 yang belum terbukti); `bge-reranker-v2-m3` 8K window dengan truncate senyap;
limit 120 rpm/16 konkuren untuk embed & rerank, 30 rpm/8 konkuren untuk GLM.
STT alternatif lebih murah: `qwen3-asr-1.7b` $0,0000075/dtk (whisper $0,0000111/dtk).

Acuan suhu interim sampai BPOM dikonfirmasi — **SFA Singapura** (akses 2026-11-17, sumber
primer): zona bahaya **5–60 °C**; hot holding **>60 °C** dan tidak boleh **>4 jam** di bawah
60 °C; chilled simpan **≤4 °C**, inti transport **≤7 °C**; frozen **≤−18 °C**, inti transport
**≤−12 °C**; reheat inti **≥75 °C ≥2 menit**, hanya sekali. `config.py` saat ini memakai
batas dingin 8,0 °C (lebih longgar) dan belum punya ambang beku/4 jam/reheat.

## 3. "Recommender system": tiga wajah, satu yang jujur

| Wajah | Kelihatan seperti | Yang sebenarnya benar | Alasan |
|---|---|---|---|
| Menu 10 hari (F05) | Recommender item→user | **Optimasi berkendala** (nutrisi ≥ AKG, biaya ≤ Rp/porsi, halal, bebas alergen, variasi 10 hari) | Tidak ada rating kru; keputusan harus bisa diaudit dinas; CF tidak bisa menjelaskan "kenapa menu ini" dan tidak punya field `evidence` (A2) |
| Prioritas inspeksi (M6) | Recommender ranking | **Skor risiko berbobot** dari sinyal yang sudah ada | 200 SPPG, supervisor < 20 → dampak terbesar per jam kerja; bobot harus dibaca manusia (P4) |
| Usulan substitusi bahan | Recommender mirip-produk | **KNN embedding + cek gizi/biaya deterministik** | Bahan pengganti harus lolos AKG & alergen; kemiripan teks saja tidak cukup |

**CF/matrix factorization/two-tower ditolak** karena: n tenant kecil (5→200), tidak ada matriks
user–item yang padat, tiap siklus menu adalah cold start, dan modelnya tidak bisa menyuplai
`evidence` yang bisa dibuka auditor. Membangunnya = biaya + risiko, bukan akurasi.

## 4. Chatbot dan RAG: satu copilot, tiga korpus

Jangan tambah "AI chatbot" sebagai fitur baru — **F02 sudah chatbot**. Yang kurang adalah
cakupan korpus dan wewenangnya:

1. **Korpus SOP/regulasi** (D3) → jawab "berapa suhu simpan ayam?" dengan kutipan.
2. **Korpus insiden** (aduan F08 + temuan audit) → "pernah terjadi di SPPG lain?" — embed+
   rerank, tampilkan 3 kasus terdekat beserta tindakan yang berhasil.
3. **Korpus hasil audit** (F07/laporan) → "kenapa skor SPPG ini turun?" — RAG di atas baris
   data, bukan dokumen; wajib "tunjukkan cara hitung" (gap F07).

Aturan yang tidak boleh dilanggar: copilot **read-only** (tidak menulis status, tidak menyetujui
apa pun), setiap jawaban membawa `citations[]` sebagai `evidence`, dan pertanyaan yang tidak
ada di korpus dijawab "tidak ditemukan di SOP" — bukan dikarang. Tool-calling (catat suhu,
cek status batch) masuk lewat endpoint FastAPI yang sudah ber-HMAC dan RBAC, bukan lewat LLM
bebas.

## 5. Yang tidak dibangun (dan alasannya)

| Kandidat | Alasan tolak |
|---|---|
| Collaborative filtering / matrix factorization / two-tower | Data renggang, cold start tiap siklus menu, tidak explainable, tidak punya `evidence` (A2) |
| CNN/YOLO/whisper lokal, fine-tune/LoRA | Dilarang P1; label mahal; VLM + STT Vultr sudah menutup kasus |
| Chatbot kedua di luar F02 | Duplikasi korpus & biaya; satu copilot + tool-calling cukup |
| GNN deteksi fraud, reinforcement learning | Tidak ada data label; tidak ada keputusan sekuensial yang butuh RL; audit lebih percaya aturan |
| LLM untuk aritmetika gizi/biaya | Sudah dilarang F05 FR-2 — hitung deterministik, LLM hanya memilih |
| Model "prediksi keracunan" end-to-end | Tidak etis & tidak bisa divalidasi; yang benar adalah klaster gejala (M3) + ambang ahli |

## 6. Loop yang membuat semua ini nyata (prioritas #1)

```mermaid
flowchart LR
  A["Output AI + confidence"] --> B{"< ambang?"}
  B -- ya --> C["Review 2-tap manusia<br/>label + alasan"]
  B -- tidak --> D["Audit trail"]
  C --> E["Golden set (20/fitur)"]
  E --> F["Eval F10: MRR / faithfulness"]
  F -->|"turun > 0,05"| G["Rilis BLOCKED"]
  F -->|"lulus"| H["Ambang D2/D4 diperbarui<br/>dengan bukti, bukan tebakan"]
  H --> A
```

Tanpa loop ini, M1–M7 hanya demo. Yang harus ada lebih dulu: tabel label manusia, 20 kasus
golden per fitur (P5), dan angka D2 (ambang skor QC) serta D4 (AKG/gizi) yang diisi ahli —
bukan dikarang model.

## 7. Open question baru

| ID | Pertanyaan | Menghambat |
|---|---|---|
| D37 | Ambang skor risiko M6 untuk masuk jadwal inspeksi top-N, dan definisi "kunjungan berhasil" | M6 |
| D38 | Volume histori minimum sebelum M5/M6 diaktifkan (usul: 12 minggu / 1 siklus inspeksi) | M5, M6 |
| D39 | Apakah Vultr menyediakan image-embedding untuk near-duplicate semantik? `dHash`/`pHash`/`wHash` tersedia via pustaka `imagehash` (jarak Hamming, ambang bisa diatur), tetapi angka ambang optimal belum ada | M1 |
| D40 | Siapa ahli yang mengisi golden set & seberapa sering (usul: 2 ahli pangan, 20 kasus/fitur/bulan) | M8, D2, D4 |

## 8. Verifikasi sebelum menyebut "bekerja"

- [ ] M1: 20 foto golden → ≥ 18 verdict benar; 5 foto blur → 5/5 ditolak pre-gate tanpa panggil model.
- [ ] M2: golden 50 pertanyaan → `recall@5`, `MRR`, `faithfulness` tercatat; gate MRR −0,05 terbukti BLOCKED.
- [ ] M3: 10 aduan sintetis 1 klaster → 1 klaster terdeteksi < 10 menit; 10 aduan acak → 0 klaster palsu.
- [ ] M4: 5 run menu → 5/5 memenuhi kalori, protein, budget, 0 alergen; gizi cocok dengan hitung manual.
- [ ] M5: backtest 4 minggu → MAPE terukur (bukan klaim).
- [ ] M6: 10 kunjungan top-N → jumlah pelanggaran nyata ditemukan tercatat.
- [ ] M7: 10 ekskursi suhu historis → waktu peringatan ≥ 20 menit sebelum ambang, false alarm dihitung.
- [ ] M8: 1 run eval → laporan tersimpan di `eval_runs` dengan baseline pembanding.
