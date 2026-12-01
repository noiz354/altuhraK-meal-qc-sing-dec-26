# Sinkronisasi tiket adopt AT-12 ke spec F19/F35 — 2026-12-01

Status: **Selesai** · Pemilik: agen (sesi 2026-12-01)
Terkait: `30-11-26-adopt-tickets/AT-12.md` · `docs/specs/F19-evaluasi-supplier.md` · `docs/specs/F35-fraud-detection.md` · `docs/05-TRACEABILITY.md`

## 1. Tujuan

Menyinkronkan tiket adopt AT-12 (skor supplier XGBoost sebagai observasi) ke spec lama F19/F35 tanpa mengubah status fitur.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/specs/F19-evaluasi-supplier.md` | Header v0.2; catatan AT-12 (skor XGBoost learning-to-rank sebagai observasi; `basis: observasi`; `insufficient_data`). Status tetap BUILD |
| `docs/specs/F35-fraud-detection.md` | Header v0.2; catatan AT-12 (alert berlabel "indikasi, perlu verifikasi", bukan "fraud"). Status tetap FLAG |
| `docs/work/2026-12-01-sinkronisasi-tiket-adopt-at12.md` | File ini |

## 3. Bukti

```bash
python3 scripts/verify_docs.py --fast
```
Hasil: **PASS: dokumen, link, spec, work log, traceability, flag, ikon, JS**

## 4. Keputusan

- **Status tidak dinaikkan** untuk F19/F35 — sesuai tiket AT-12 (AC-4/AC-5) dan aturan `05-TRACEABILITY.md` §4. Kode+test tidak membuktikan klaim seluruh tiket (skor observasi, `insufficient_data` belum diverifikasi).
- **Lisensi dicatat eksplisit per repo** di AT-12 (`XGBoost-learning-to-rank-API` tanpa LICENSE, `autopricer`/`feed-audit-api`/`pricepilot` MIT, `supplier-service` tanpa LICENSE) sebagai ganti atribusi work log yang tidak bisa dipindai mesin — ditegaskan di tiket: "pola diadopsi ditulis ulang; tidak menyalin kode".

## 5. Open question

- `SUPPLIER_MIN_ROWS` dan `SUPPLIER_VARIANCE_THRESHOLD` final? (AT-12 Open Questions) — menunggu owner.
- Model ranking di registry dan ambang gate akurasi (AT-12 Open Questions).

## 6. Yang dilewati (wajib bila ada)

- Tidak ada perubahan status di `05-TRACEABILITY.md` — sesuai keputusan.
- Tidak ada edit kode/test.
- `05-TRACEABILITY.md` tidak disentuh karena baris F19/F35 sudah menyebut endpoint + BUILD/FLAG sesuai kode.

## 7. Next step

- [ ] Kerjakan AT-12 Slice 1–3 dan update `05-TRACEABILITY.md` §2 F19/F35 + drift saat ada bukti (test `test_supplier_*`).
- [ ] Putuskan fitur ranking pertama (riwayat pengiriman vs harga) di AT-12 Open Questions.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F19 Evaluasi supplier | `test_api_f14_f15_f19_f21.py::test_f19_*`, `test_golden_f12_f30.py::test_golden_f19_*` | Skor divonis → supplier dirugikan; data sedikit → skor sesat; bocor antar role → konflik vendor. |
| F35 Fraud detection | `test_prototype_contracts.py::test_every_lab_flag_has_a_toggle` | Alert variance tanpa label indikasi → dituduh fraud. |
