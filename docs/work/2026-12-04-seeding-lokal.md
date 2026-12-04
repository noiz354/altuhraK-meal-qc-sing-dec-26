# Seeding lokal — 2026-12-04

Status: **Selesai** · Pemilik: opencode
Terkait: `docs/05-TRACEABILITY.md` · `AGENTS.md` §2 (seed baku)

## 1. Tujuan

Mengisi DB lokal (127.0.0.1:5433/mealqc) agar endpoint demo tidak 404/502 palsu: 28 batch + keputusan + sinyal, 5 lokasi, 2 provider vision.

## 2. Perubahan

| File | Perubahan |
|---|---|
| (tidak ada perubahan kode) | Hanya isi DB via script + SQL + API yang sudah ada |

## 3. Bukti

```bash
env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  QC_API_KEY=dev-admin-token .venv/bin/python scripts/seed_week_ahead.py --api http://127.0.0.1:8000
```

Hasil: `seed ok: 28 batch (7 hari ke depan), 36 keputusan, 5 sinyal` (bukan 37 karena idempoten — sebagian keputusan sudah ada dari seed sebelumnya).

```bash
PGPASSWORD=mealqc-local-only psql -h 127.0.0.1 -p 5433 -U mealqc -d mealqc \
  -c "SELECT COUNT(*) FROM batches; SELECT COUNT(*) FROM providers; SELECT COUNT(*) FROM locations;"
```

Hasil: batch=28, providers=2, locations=5. Smoke `GET /v1/batches?limit=2` → 200, item status `dihitung`.

Catatan env: script default `--api http://127.0.0.1:8123` tidak ada server — dipakai `--api http://127.0.0.1:8000` (server dev yang sedang jalan: `{"status":"ok","version":"0.1.0","db":"ok"}`).

## 4. Keputusan

- Provider didaftarkan ulang via API (google-gemini default + openrouter-vision) karena tabel providers kosong; idempoten bila dijalankan ulang (duplikat nama → 409, aman).
- Lokasi dimasukkan via SQL langsung (5 baris: SPPG-01 + SCH-05/41/01/09) sesuai urutan baku AGENTS.md §2.

## 5. Open question

- Tidak ada.

## 6. Yang dilewati (wajib bila ada)

- Tidak ada — semua langkah terverifikasi di §3. Data seed adalah DEMO sintetis (P4), jangan dipakai klaim produksi.

## 7. Next step

- [ ] Jalankan `python3 scripts/verify_docs.py --fast` bila perlu validasi dokumen setelah ini.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Seed demo (batch/keputusan/sinyal) | `scripts/seed_week_ahead.py` (bukan pytest; output `seed ok: 28 batch...`) | Dashboard owner/dapur kosong → terlihat seperti bug 404 padahal DB kosong |
