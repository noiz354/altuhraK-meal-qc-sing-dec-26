# Work log — 2026-12-04 — Endpoint DELETE batch + seed cloud

## Tujuan
1. Bersihkan 28 batch yatim di cloud (dibuat dengan `school_id` hantu
   `SCH-05` dkk — ID asli cloud acak seperti `SCH-296CE0`).
2. Lokasi sekolah cloud kosong (`PUT /v1/locations` 404 `school_not_found`
   karena butuh baris `schools` dulu).
3. Sediakan endpoint hapus agar kejadian ini tidak butuh akses DB langsung.

## Perubahan
- `kitchen-qc/app/store.py`: `delete_batch()` — hapus batch + semua baris anak
  berkolom `batch_id` (ditemukan via `information_schema`, tanpa FK DB;
  identifier dikutip ganda, nilai tetap parameter — aman injeksi).
- `kitchen-qc/app/api.py`: `DELETE /v1/batches/{batch_id}` → 200
  `{"deleted": id}` / 404 `not_found`; cache `batch:{id}` diinvalidasi.
- Test: `test_delete_batch_membersihkan_anak` (buat batch + waste + signal →
  DELETE → batch hilang + anak 0 + DELETE ulang 404).

## Perintah + hasil eksak
- Merah: kolom `q1_kg` tidak ada (skema: `q1..q4` + kolom wajib) → perbaiki INSERT test.
- Hijau: `pytest test_api_d01.py` → **10 passed**.
- Commit `fedb69b`, push ok.
- `build-images.sh` → semua image push sukses.
- `terraform apply` (api saja + penuh) → 8 changed, 0 destroy.

## Keputusan
- Tidak ada FK ke `batches` di skema → hapus aman, anak dibersihkan manual.
- Batch yatim dibiarkan dulu sampai DELETE live, lalu dihapus via API
  (tanpa endpoint hapus, satu-satunya jalan adalah SQL langsung).

## Open
- Hasil cek `DELETE ada` di openapi cloud (background) belum masuk saat
  work log ditulis — lanjutkan dari sana: hapus 28 yatim, PUT lokasi ulang
  dengan ID sekolah benar, verifikasi dropdown dapur cloud.

## Dampak bila rusak
| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Hapus batch (`delete_batch`) | `test_api_d01.py::test_delete_batch_membersihkan_anak` | batch hantu menumpuk, dropdown penuh sampah |
| Seed cloud (batch+lokasi) | cek manual `len(items)` via API | dapur cloud tidak bisa pilih kiriman |

## Update — seed cloud selesai (setelah DELETE live)
- `terraform -replace` api + apply penuh → `DELETE ada: True`.
- Bersihkan 28 yatim via endpoint baru (22 pola SCH-NN + 6 sisa SCH-05) →
  sisa 28 batch benar (7 per sekolah, ID hex asli).
- Lokasi: `PUT /v1/locations` butuh baris `schools` dulu (daftar via
  `POST /v1/schools` dengan ID acak cloud) → 1 sppg + 4 school terisi.
- Pelajaran: GET sesaat setelah PUT bisa membaca revisi lama Cloud Run —
  beri jeda ±5 detik sebelum verifikasi.
- Ringkasan cloud: batches 28, locations 4, providers 2.
