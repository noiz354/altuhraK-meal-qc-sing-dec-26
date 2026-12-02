# Seed 7 hari ke depan (28 batch, 36 keputusan, 5 sinyal) — 2026-12-02

Status: **Selesai** · Pemilik: agen
Terkait: `scripts/seed_week_ahead.py` · `frontend/owner/src/App.tsx` (halaman Kelola)

## 1. Tujuan

Isi halaman Kelola > Keputusan waste agar bisa diklik manual: 4 sekolah x 7 hari
ke depan (03–09 Des 2026), semua ber-waste + ber-keputusan, pola tren bervariasi.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `scripts/seed_week_ahead.py` | Baru. 28 batch (transisi `diterima` → PUT waste), 1 keputusan utama per batch (ganjil `revisi_menu`, genap `pertahankan_menu`) + tiap hari ke-3 `perlu_data_tambahan`, 5 sinyal di batch terbaru. Retry 429/5xx (`Retry-After` else 2 dtk x5). Idempoten sebagian: batch selalu baru (uuid), keputusan aman via `UNIQUE(batch_id,jenis)` — rerun menambah batch baru, keputusan lama tidak duplikat |

Tidak ada perubahan backend/frontend.

## 3. Bukti

```bash
.venv/bin/python scripts/seed_week_ahead.py --api http://127.0.0.1:8123
```
Hasil: `seed ok: 28 batch (7 hari ke depan), 36 keputusan, 5 sinyal`.

```bash
curl GET /v1/batches/<SCH-05-terbaru>/waste-decisions  # Q1 78 Q2 68 Q3 46 Q4 24, 1 keputusan pertahankan_menu
curl GET /v1/stats/waste-aggregation?limit=100          # 4 sekolah
curl GET /v1/batches/<...>/signals                      # 2 sinyal
```
Hasil: waste 200, decisions 200 (1 item), agregasi 4 sekolah, sinyal 2.

Backend `:8123` + frontend owner `:5179` dibiarkan jalan untuk demo manual user.

## 4. Keputusan

- **Lewat HTTP API, bukan SQL langsung.** Alasan: melewati validasi backend (transisi, 422 waste, UNIQUE keputusan) — seed yang lolos API pasti bisa dibuat user lewat UI. Alternatif ditolak: `seed_demo.py` (SQL langsung, tanggal ke belakang, evidence_ref bukan format backend).
- **Tanggal ke depan 03–09 Des.** Alasan: yang diminta eksplisit 7 hari ke depan; pola Q4: SCH-05 membaik (38→24), SCH-41 memburuk (40→52), SCH-01 fluktuatif, SCH-09 stabil ~50 — tren/tabel Keputusan menarik.
- **Retry 429 di skrip.** Alasan: 28 batch x ~4 request > limit 120/mnt; run pertama kena 429 di batch ke-~20. Pelajaran: seed batch API wajib backoff.
- **Batch demo kemarin (5ecec0../529d41..) tidak disentuh.** Alasan: skrip hanya POST baru; tidak ada DELETE/TRUNCATE.

## 5. Open question

- Tidak ada — seed sekali jalan, terverifikasi via curl.

## 6. Yang dilewati (wajib bila ada)

- Verifikasi visual browser tidak dilakukan (diserahkan ke user, frontend `:5179` sudah jalan).
- `seed_demo.py` lama tidak dihapus/digabung (arsip pola SQL; di luar skop).
- Full pytest tidak dijalankan (seed via API, bukan perubahan kode).

## 7. Next step

- [x] Seed 28/36/5 + verifikasi curl
- [ ] User uji manual di `http://localhost:5179` tab Kelola
- [ ] Matikan backend `:8123` + frontend `:5179` bila demo selesai

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Seed minggu depan (`scripts/seed_week_ahead.py`) | curl: waste 200, decisions 200, agregasi 4 sekolah | Halaman Kelola/Keputusan kosong; panel terkunci `waste belum dicatat` |
