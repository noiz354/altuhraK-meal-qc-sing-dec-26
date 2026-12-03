# Seed data demo untuk layar owner — 2026-12-03

Status: **Selesai** · Pemilik: agen
Terkait: `scripts/seed_demo.py` · `frontend/owner/` · `AGENTS.md` §3 (ENV=LOCAL, DB 5433)

## 1. Tujuan

Isi DB lokal yang kosong (0 batch → banner "Waiting for Q4 leftover data" di owner)
dengan data demo agar KPI, tren, tabel agregat, dan Sheet/Toast/snap/Dialog bisa diverifikasi
dengan data nyata bentuk backend.

## 2. Perubahan

Tidak ada file kode diubah. Perintah + hasil eksak:

```bash
pg_isready -h 127.0.0.1 -p 5433
# 127.0.0.1:5433 - accepting connections

env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python scripts/seed_demo.py
# seed ok: 28 batch, 4 sekolah, 4 sinyal
```

Isi pasca-seed (`waste`, `signals`, `waste_decisions`, `schools`, `sppg` — nama tabel
aktual, bukan `waste_records`):

| Tabel | Jumlah |
|---|---|
| batches | 28 |
| waste | 28 |
| signals | 4 |
| waste_decisions | 1 |
| schools | 4 |
| sppg | 1 |

Sampel: `MBG-2026-12-SCH-05-6/SCH-05/dihitung`, waste `Q1=95 Q2=83 Q3=61 Q4=36`.

Verifikasi API (server sementara port 8123, sudah dihentikan):

```bash
curl -H "X-Api-Key: dev-admin-token" http://127.0.0.1:8123/v1/batches → 200, batch pertama MBG-2026-12-SCH-09-0
curl .../v1/batches/MBG-2026-12-SCH-09-0/waste → {"Q1":89,"Q2":84,"Q3":67,"Q4":49,...,"sumber_data":"nyata"}
curl .../v1/batches/MBG-2026-12-SCH-09-0/waste-panel → cards Q1..Q4 (sisa_pct 89.0 ...)
curl .../v1/batches/MBG-2026-12-SCH-09-0/signals → {"items":[]} (4 sinyal seed ada di batch lain)
```

## 3. Bukti

Lihat §2 (angka eksak). Server seed sudah dihentikan (`curl /v1/health` → `000 STOPPED`).

## 4. Keputusan

- Pakai `scripts/seed_demo.py` (SQL langsung, idempoten) — bukan `seed_week_ahead.py`
  yang butuh API hidup (`URLError Connection refused` port 8123 saat itu; opsional, bukan wajib).
- Nama tabel aktual: `waste` (bukan `waste_records`); `signals`/`waste_decisions`/`schools` ada.
- Jalankan backend owner menunjuk DB ini (`ENV=LOCAL`, port 5433) agar banner menunggu hilang
  dan KPI terisi Q4=49% dsb.

## 5. Open question

- Tidak ada — seed deterministik + terverifikasi via API.

## 6. Yang dilewati (wajib bila ada)

- `seed_week_ahead.py` (28 batch ke depan + 37 keputusan): tidak dijalankan — butuh API hidup;
  28 batch `seed_demo.py` cukup untuk verifikasi layar. Tindak lanjut: jalankan bila butuh
  menguji tab Kelola/keputusan massal.
- `seed_sekolah_siswa.py` (100×100) / `seed_route_demo.py`: tidak dijalankan — di luar kebutuhan
  layar owner ini.
- Screenshot/visual layar owner pasca-seed: belum — butuh browser (lihat Q-POLA-1).

## 7. Next step

- [ ] Nyalakan backend + buka owner, pastikan KPI/tren/agregat terisi (Q4 dsb.), banner menunggu hilang
- [ ] Uji pola Fase A/B dengan data (count-up KPI, Sheet snap full invoice, Dialog purge)

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| owner O01–O03 (KPI, tren, agregat) | curl `GET /v1/batches/{id}/waste` + `waste-panel` (§2) | Kartu kosong/banner menunggu walau DB ada isi; mitigasi: API 200 + angka eksak terverifikasi di §2 |
| seed demo | `scripts/seed_demo.py` → `seed ok: 28 batch, 4 sekolah, 4 sinyal` | DB kosong → layar owner kosong; mitigasi: idempoten, jalankan ulang bila DB di-reset |
