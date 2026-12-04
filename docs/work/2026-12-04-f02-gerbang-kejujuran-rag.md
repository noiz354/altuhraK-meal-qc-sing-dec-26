# 2026-12-04 — F02: gerbang kejujuran RAG + jawaban sintesis (bukan potongan chunk)

Ditemukan saat menjalankan `POST /v1/copilot/ask` sungguhan terhadap DB korpus (`mealqc_live`, 8 dokumen / 1.234 chunk).

## 1. Tujuan & masalah (terbukti, bukan dugaan)

Tujuan: F02 tidak boleh menjawab pertanyaan di luar korpus seolah yakin, dan jawabannya harus bisa dibaca manusia.

| Gejala | Bukti sebelum perbaikan |
|---|---|
| Pertanyaan di luar korpus dijawab `status: ok`, `gate: auto` | "Siapa presiden Indonesia saat ini?" → `ok`, 5 sitasi (sampul TKPI hal. 2–3, Peraturan BGN 5/2026) |
| "Jawaban" = gabungan potongan 120 karakter | `"00] 100 b) Jam 09.00 pengantaran untuk peserta did · PN) 26.900.608 …"` — mulai di tengah kata, tanpa kalimat |
| Sitasi tidak relevan ikut tampil | pertanyaan suhu ayam menyertakan chunk Susu UHT dan audit sanitasi |

Akar: `api.py` hanya memeriksa `if not ranked` (tidak ada ambang relevansi) dan menyusun jawaban dengan `" · ".join(h["content"][:120] …)`.

## 2. Perubahan (`kitchen-qc/app/api.py`)

| # | Perubahan |
|---|---|
| 1 | `_synthesize_answer(question, ranked, cites)`: kirim dokumen bernomor (`[1] judul (hal. N) + 700 karakter`) ke model chat dengan instruksi **jawab hanya dari dokumen**, setiap kalimat menyebut `[n]`, dan balas `NO_EVIDENCE` bila tidak ada. Exception/gagal model → `grounded=False` |
| 2 | Bila `grounded=False` → respons `status: "no_evidence"`, `citations: []`, `gate: "needs_review"` (bukan `ok` + sitasi tidak relevan) |
| 3 | Aturan penyangkalan: jawaban **tanpa** rujukan `[n]` yang memuat frasa seperti "tidak memuat / tidak ditemukan / not contain / no information" diperlakukan sebagai `no_evidence` — model kadang memparafrase alih-alih menulis `NO_EVIDENCE` (`shortcut:` didokumentasikan di kode) |
| 4 | Sitasi difilter ke nomor `[n]` yang benar-benar dirujuk; bila model tidak menyebut nomor, sisakan sumber teratas |
| 5 | `prompt_version` → `f02-v2`; `model` → `pgvector-hybrid+llm` saat sintesis dipakai |

## 3. Bukti (server `:8019` dengan `DATABASE_URL=…/mealqc_live`)

| Pertanyaan | Sebelum | Sesudah |
|---|---|---|
| "Bolehkah menu ini untuk siswa alergi kacang?" | `ok`, jawaban potongan tak nyambung, 5 sitasi | `ok`, 2 sitasi (**PerBPOM 20/2021** hal. 1 · **Juknis BGN** hal. 122), jawaban menyebut kacang tanah sebagai alergen label + kewajiban menyediakan alternatif |
| "Berapa lama sisa ompreng boleh disimpan?" | `ok`, potongan campur | `no_evidence` (korpus tidak mengatur penyimpanan sisa) |
| "Berapa suhu aman untuk ayam matang?" | `ok`, potongan Susu UHT | `no_evidence` (korpus tidak memuat angka suhu) |
| "Siapa presiden Indonesia saat ini?" | **`ok` + 5 sitasi** | **`no_evidence`**, 0 sitasi ✅ |
| "Apa itu HACCP?" | `ok` | `no_evidence` (lihat OQ-1) |

Latensi per jawaban: **±4,2–4,6 dtk** (satu panggilan chat).

## 4. Keputusan

| # | Keputusan | Alasan |
|---|---|---|
| D-1 | Tanpa model chat → `no_evidence`, bukan fallback potongan chunk | Menjawab tanpa menilai kecocokan = mengarang; lebih baik jujur |
| D-2 | Sitasi hanya yang dirujuk model | Mengurangi sumber tidak relevan yang membuat jawaban tampak lebih kuat dari isinya |
| D-3 | `prompt_version` dinaikkan | Prompt berubah; hasil lama tidak sebanding |
| D-4 | Ambang jarak vektor **tidak** dipakai | Tidak ada kalibrasi golden set; menebak ambang berisiko memotong jawaban benar. Gerbang lewat model + aturan penyangkalan lebih aman untuk sekarang |

## 5. Open question

| ID | Pertanyaan | Dampak |
|---|---|---|
| OQ-1 | "Apa itu HACCP?" → `no_evidence` padahal ada chunk menyebut HACCP (false negative retrieval) | Pertanyaan konsep bisa ditolak; perlu hybrid BM25/rerank atau perluasan kueri |
| OQ-2 | Metadata `page` rusak untuk Juknis (518 chunk `page=1`, isi memuat `[hal. 89]`) | Sitasi tidak bisa diverifikasi; F02 mensyaratkan `page` benar |
| OQ-3 | Belum ada kalibrasi golden set 20 pertanyaan (F02 §5) | Ambang & mutu belum terukur formal |
| OQ-4 | Biaya + latensi: 1 panggilan chat per pertanyaan (~4,5 dtk) | Demo bisa terasa lambat; perlu streaming/cepat nanti |
| OQ-5 | Jawaban selalu Bahasa Indonesia walau UI EN | Sama dengan PR #42 OQ-1 |

## 6. Yang dilewati

1. **pytest tidak dijalankan** (larangan). Perubahan menyentuh jalur yang diuji `test_api_f02_f10_phoenix.py`/`test_rag_at10.py`; test lama yang mengharapkan `answer` berisi potongan chunk **kemungkinan perlu disesuaikan** — belum diverifikasi.
2. **Kalibrasi ambang** tidak dilakukan (D-4).
3. **Perbaikan metadata `page`** tidak dikerjakan (OQ-2).
4. **Bahasa jawaban** mengikuti instruksi prompt (Indonesia); mode EN belum ditangani.
5. Server uji `:8019` adalah proses sementara dengan `mealqc_live`; DB dev `mealqc` tetap kosong sehingga UI default masih 503.

## 7. Next step

1. Jalankan golden set 20 pertanyaan (15 di korpus + 5 di luar) → ukur recall@5 & no_evidence 100%.
2. Perbaiki `page` saat ingest (parse `[hal. N]`).
3. Evaluasi apakah `no_evidence` untuk HACCP perlu hybrid BM25.

## 8. Dampak per fitur

| Fitur | Objek | Bukti | Dampak bila rusak |
|---|---|---|---|
| F02 tanya SOP (F02 FR-2) | `api.py` `copilot_ask` | §3 | Sistem menjawab dengan yakin untuk pertanyaan di luar korpus (halusinasi terstruktur) |
| Sitasi | `citations` | §3 (2 sumber terfilter) | Kru tidak bisa memverifikasi klaim |
| UI Tanya SOP (PR #42) | kontrak `status`/`gate` | §3 | Badge "Tidak ditemukan"/"Perlu ditinjau" muncul tepat |
