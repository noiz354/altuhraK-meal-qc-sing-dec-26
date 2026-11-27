# Prompt Scaffold ML — kode saja, config placeholder

Tempel seluruh isi di bawah ke agent coding. Hasil yang diharapkan: kerangka kode + test
untuk M1–M8, **tanpa** panggilan jaringan, **tanpa** dependency baru, dan **tanpa** mengubah
nilai config yang sudah berjalan.

---

## 0. Tugas

Buat scaffold kode untuk 8 kapabilitas di `_docs/tasks-2026-11-17/SDD-KITCHEN-QC/ML-CAPABILITY-MAP.md`
(M1 vision QC, M2 RAG, M3 triage aduan, M4 menu, M5 forecast porsi, M6 skor risiko,
M7 cold-chain, M8 eval gate) di dalam `kitchen-qc/app/ml/`.

"Scaffold" = struktur, tipe, fungsi, dan test yang jalan. Bukan implementasi model nyata.
Tidak ada panggilan ke `https://api.vultrinference.com/v1` — semua model diakses lewat
`Protocol`/callable yang di-inject, dan test memakai fake.

## 1. Batas keras

1. **P1**: tidak ada HTTP client, SDK, API key, atau model lokal di kode yang ditulis.
   Fungsi yang butuh model menerima parameter `client` (Protocol); implementasi nyata nanti.
2. **P4/A1–A5**: setiap output yang bisa memengaruhi keputusan memakai `app.ai_contract.AiResult`
   (`confidence`, `evidence`, `model`, `prompt_version`) dan lewat `gate()`. Jangan bikin
   tipe hasil tandingan.
3. **Config placeholder**: nilai baru hanya boleh ditambahkan di blok `# --- ML scaffold ---`
   di akhir `app/config.py`, dengan default yang jelas sementara dan komentar
   `OPEN-QUESTION (Dxx)`. **Dilarang** mengisi angka hasil riset (SFA, HACCP, AKG, ambang
   skor) sebagai default. **Dilarang** mengubah 3 nilai F06 yang ada
   (`SUHU_DINGIN_MAX`, `SUHU_HANGAT_MIN`, `PELANGGARAN_MENIT`) dan nilai lain yang sudah ada.
4. **Tanpa dependency baru**: Python 3.12 stdlib + `pytest`. Jangan tambah pydantic, fastapi,
   httpx, numpy, ortools, atau apa pun ke `pyproject`/venv.
5. **Test tanpa jaringan**: tidak ada `socket`, `httpx`, `requests`, `urllib` di test.
6. **Jangan sentuh** `app/security.py` dan `tests/test_security.py`.
7. Gaya mengikuti repo: docstring id-ID, komentar hanya untuk "kenapa" + nomor D/A.
   Tipe pakai `dataclass(frozen=True)` seperti `ai_contract.py`, bukan Pydantic.
8. Jangan membuat DB, queue, endpoint HTTP, CLI, UI, atau worker.

## 2. Struktur yang dibuat

```
kitchen-qc/app/ml/
  __init__.py
  types.py            # dataclass bersama: Chunk, Citation, Detection, Cluster,
                      # MenuItem, MenuPlan, RiskFeatures, RiskScore, EvalCase, EvalReport
  m1_vision_qc.py
  m2_rag.py
  m3_triage.py
  m4_menu.py
  m5_forecast.py
  m6_risk.py
  m7_coldchain.py
  m8_eval.py
kitchen-qc/tests/
  test_ml_m1_vision.py
  test_ml_m2_rag.py
  test_ml_m3_triage.py
  test_ml_m4_menu.py
  test_ml_m5_forecast.py
  test_ml_m6_risk.py
  test_ml_m7_coldchain.py
  test_ml_m8_eval.py
```

### Signature minimum (boleh tambah helper privat)

| File | Fungsi | Sifat |
|---|---|---|
| `m1_vision_qc.py` | `precheck(image_bytes: bytes) -> PrecheckResult` (blur variance, luminance, dHash) | deterministik, tanpa model |
| | `assess(client, image_bytes, *, prompt_version) -> AiResult` | client di-inject |
| `m2_rag.py` | `chunk(text: str, size: int, overlap: int) -> list[Chunk]` | deterministik |
| | `retrieve(client, query, chunks, k) -> list[Chunk]`; `answer(client, query, chunks, *, prompt_version) -> AiResult` | evidence = chunk id |
| `m3_triage.py` | `classify(client, complaint, *, prompt_version) -> AiResult`; `cluster(vectors, window_hours) -> list[Cluster]` | cluster murni, tanpa model |
| `m4_menu.py` | `validate(plan, constraints) -> list[str]` (gizi/budget/alergen deterministik); `solve(items, constraints) -> MenuPlan \| None` (greedy/backtracking kecil, bukan CP-SAT) | murni |
| `m5_forecast.py` | `baseline(history, target_date) -> float` (median musiman, tanpa ML); `mape(actual, predicted) -> float` | murni |
| `m6_risk.py` | `score(features: RiskFeatures) -> RiskScore` (jumlah berbobot dari config placeholder) | murni |
| `m7_coldchain.py` | `newton_predict(t0, t1, ambient, minutes) -> float`; `minutes_to_threshold(t0, t1, ambient, threshold) -> float \| None` | murni |
| `m8_eval.py` | `run_suite(cases, evaluator) -> EvalReport`; `release_gate(prev_mrr, cur_mrr) -> str` (`BLOCKED` bila selisih > 0,05 — nilai ini dari F10, bukan riset baru) | evaluator di-inject |

Aturan tambahan:
- `m1.precheck`: foto blur/gelap/glare → `PrecheckResult(ok=False, reasons=[...])`; dHash
  dipakai untuk menandai near-duplicate terhadap hash sebelumnya (parameter opsional).
- `m2.answer`: `evidence` wajib berisi `chunk_id`; tanpa chunk → `AiResult(verdict="not_found",
  confidence=0.0, evidence=())` yang otomatis `needs_review`.
- `m4.solve`: kalau tidak ada solusi, kembalikan `None` — jangan mengarang menu.
- `m6.score`: kembalikan komponen per sinyal + total, supaya bisa diaudit (P4).
- `m7`: suhu memakai `config.SUHU_HANGAT_MIN` untuk batas panas, tetapi **jangan** menambah
  aturan 4 jam/reheat — itu menunggu keputusan (D12).

## 3. Config placeholder yang ditambahkan (hanya ini)

```python
# --- ML scaffold (PLACEHOLDER — jangan dipakai untuk keputusan nyata) ---
RISK_WEIGHTS = {"porsi_z": 1.0, "suhu": 1.0, "aduan": 1.0, "audit": 1.0}  # OPEN-QUESTION (D37)
FORECAST_MIN_WEEKS = 12          # OPEN-QUESTION (D38)
COLDCHAIN_WARN_MINUTES = 20      # OPEN-QUESTION (D37)
EVAL_MRR_DROP_MAX = 0.05         # dari F10 FR-3 (bukan hasil riset baru)
```

Tidak ada angka lain. Setiap placeholder diberi komentar nomor D.

## 4. Test yang wajib ada (assert nilai eksak, P5)

| File | Minimal assertion |
|---|---|
| M1 | gambar abu-abu rata → `ok=False`; dua gambar identik → dHash sama; gambar di-resize 50% → dHash sama; `assess` tanpa evidence → `needs_review` |
| M2 | `chunk("a"*100, 30, 5)` → jumlah chunk & panjang persis; query tanpa chunk → `not_found` + `gate()=="needs_review"` |
| M3 | 3 aduan berbeda dalam 24 jam, vektor mirip → 1 klaster; aduan 48 jam terpisah → 2 klaster |
| M4 | plan dengan alergen terlarang → `validate` mengembalikan ≥1 pesan; plan valid → `[]`; kalori di bawah min → pesan |
| M5 | history 14 hari → median sesuai hitung manual; `mape([100,100],[110,90])` = 0.1 |
| M6 | semua fitur 0 → skor 0; satu sinyal aktif dengan bobot 1.0 → skor 1.0; komponen ikut dikembalikan |
| M7 | `t0=8, t1=6, ambient=30, 10 menit` → prediksi < 8 dan > 6; `minutes_to_threshold` mengembalikan float > 0 |
| M8 | `release_gate(0.80, 0.74) == "BLOCKED"`; `release_gate(0.80, 0.77) == "PASS"` |

Setiap test memakai fake client (`class FakeClient: ...`) — bukan mock library, bukan network.

## 5. Definisi selesai

Jalankan dari root repo:

```bash
.venv/bin/python -m pytest kitchen-qc/tests -q
```

Lulus semua (6 test lama + test baru), lalu tunjukkan:
- jumlah file & baris yang dibuat;
- output `rg -n "httpx|requests|urllib|socket|pydantic|fastapi|ortools|numpy" kitchen-qc/app/ml kitchen-qc/tests/test_ml_*` → **kosong**;
- `git diff` (jika repo git) atau `diff` config yang menunjukkan hanya blok placeholder ditambahkan.

## 6. Larangan

- Jangan memanggil API Vultr, jangan memakai `KEY`/`VULTR_INFERENCE_API_KEY`.
- Jangan mengisi ambang dari `ML-CAPABILITY-MAP.md`/riset SFA sebagai default.
- Jangan menulis komentar "verified", "terbukti", atau angka tanpa `OPEN-QUESTION`.
- Jangan menambah endpoint, queue, DB, atau menyentuh spec markdown.
- Jangan mengubah `ai_contract.py`; impor apa adanya.

**Amandemen 2026-11-17**: aturan "tanpa dependency baru" dicabut untuk M1 —
`pillow` + `pillow-heif` dipakai sebagai codec (bukan model, jadi P1 tetap aman).
M1 menerima PNG, JPEG, dan HEIC; batas `MAX_PIXELS` 25 juta dan `MAX_UPLOAD_MB`
ditegakkan sebelum decode penuh. Aturan stdlib-only tetap berlaku untuk M2–M8.
