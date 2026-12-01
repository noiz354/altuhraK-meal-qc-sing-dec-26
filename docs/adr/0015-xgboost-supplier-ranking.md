# ADR-0015: XGBoost (XGBRanker + XGBRegressor) untuk skor supplier — 2026-11-30

Status: **Accepted** · Tanggal: 2026-11-30 · Persetujuan owner: instruksi "pakai XGBRanker" pada tiket AT-12

## Konteks

AT-12 (F19 + F35) butuh ranking supplier yang terukur (akurasi dimetrisi evaluator,
gate ditetapkan owner). Referensi pola di `adopt/supplier-opt-repos/`:

| Referensi | Lisensi | Yang dipakai |
|---|---|---|
| `XGBoost-learning-to-rank-API` | tanpa LICENSE | Pola saja: `XGBRanker` pairwise + `NDCG@5` + `/rank-msps`. **Tanpa salinan kode.** |
| `autopricer` | MIT (© 2026 Arshiamk) | Pola: regresor harga + kalibrasi rentang vs indeks pasar (q10/q90). Ditulis ulang + atribusi. |
| `feed-audit-api` | MIT (© 2026 Dmytro Galko) | Pola: audit = temuan + bukti, bukan vonis. Ditulis ulang + atribusi. |
| `pricepilot` | MIT (© 2026 Sarvar Nadaf) | Pola: rentang jujur + measured error. Ditulis ulang + atribusi. |
| `supplier-service` | tanpa LICENSE | Pola saja: fitur ranking (riwayat pengiriman, harga, komplain). **Tanpa salinan kode.** |

## Keputusan

1. **Tambah `xgboost==3.1.2` (Apache-2.0)** ke `kitchen-qc/requirements.txt`.
   Ini memakai library yang aman. Yang tidak aman dan tetap dilarang:
   menyalin kode dari repo tanpa LICENSE secara verbatim, atau menjalankan
   5 repo tersebut sebagai runtime.
2. **Pola ditulis ulang** di `kitchen-qc/app/ml/m_supplier.py`:
   - Slice 1 (data): fitur ranking dari pola `supplier-service`, dimaterialisasi
     sebagai tabel observasi (sudah ada: `supplier_evals`).
   - Slice 2 (ML): `XGBRanker` untuk ranking supplier (menggantikan heuristik
     deterministik yang sama kontraknya) + regresor harga dgn kalibrasi q10/q90
     (pola `autopricer`/`pricepilot`). Model didaftarkan di `/v1/providers`
     (`SUPPLIER_RANK_MODEL`); tanpa model → fallback heuristik yang jujur
     (label `confidence` rendah, bukan vonis).
   - Slice 3 (FE): dashboard supplier + kartu alert variance di belakang flag
     `fraud_detection` (OFF, label "Eksperimen · data simulasi").
3. **Jaminan tetap kejujuran label, bukan akurasi:** skor ber-`basis: "observasi"`,
   data < `SUPPLIER_MIN_ROWS` → `insufficient_data`, variance ekstrem →
   `"indikasi, perlu verifikasi"`, RBAC `SUPPLIER_ROLES`, DB down → 503.

## Akibat

- `AGENTS.md` §3 (P1): XGBoost adalah model lokal yang disetujui owner
  (ADR-0013); approval tercatat di sini + work log `2026-11-30-at12-supplier-observasi.md`.
- Golden set F19 (`test_golden_f12_f30.py`, `test_api_f14_f15_f19_f21.py`) **tidak ada
  di repo** (hanya `__pycache__` lama) — gate akurasi `NDCG@5` belum bisa diukur.
  Dicatat sebagai `OPEN-QUESTION D-AT12-1`; bukan dianggap PASS.
- Tanpa registry model, `skor` tetap heuristik (kontrak AC-1/AC-2/AC-4/AC-5 tidak berubah).
