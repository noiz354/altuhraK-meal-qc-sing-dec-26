# ADR-0006 — Batch sebagai resource akar API

Status: **Accepted** · Tanggal: 2026-11-27 · Pengganti: —

## Konteks

`02-DOMAIN-SPEC.md` §2 mendefinisikan delapan entitas: SPPG, SCHOOL, BATCH, EVIDENCE, WASTE,
SIGNAL, INCIDENT, AUDIT. Mindmap sumber menyebut `omprengan` (ompreng) dan `apapun yang di print
→ gak ada print → app only`.

Dua pilihan struktur API:

1. **Ompreng sebagai resource** — `GET /v1/ompreng/{id}`, melacak tiap wadah.
2. **Batch sebagai resource** — `GET /v1/batches/{id}`, semua bukti/sisa/sinyal menempel ke batch.

## Keputusan

**Batch adalah resource akar.** Tidak ada endpoint per ompreng.

Alasan:

1. **Tidak ada identitas fisik.** Mindmap menyatakan ompreng tidak diberi tanda cetak. Tanpa
   penanda, `ompreng_id` hanya bisa dari input manual — untuk satu guru dengan tangan basah.
2. **Yang dibutuhkan memang angka per batch.** Mindmap: `Sekolah → terima hasil · hitung
   (omprengan, sisa makanan) · balikin`. Itu menghitung, bukan melacak.
3. **Dapur tidak butuh identitas per orang.** Kebutuhan nyata adalah agregat: "3 porsi
   non-halal, 2 halal+vegan, 1 bebas alergen" untuk satu sekolah satu hari. Ini juga menjaga
   P4 (tanpa nama siswa) tanpa amandemen.
4. **Satu transisi = satu event audit.** Batch punya 5 status; tiap transisi menulis satu baris
   `audit_logs`. Dengan per-ompreng, 120 ompreng × 5 transisi = 600 baris untuk satu hari satu
   sekolah, tanpa informasi tambahan.

## Konsekuensi

- Endpoint bukti/sisa/sinyal/insiden selalu bersarang: `/v1/batches/{batch_id}/...`.
- `batch_id` wajib di semua resource anak. Tidak ada resource anak tanpa induk.
- Perubahan status **hanya** lewat `POST /v1/batches/{batch_id}/transitions`; transisi tidak sah
  → `409 invalid_transition`. Status tidak boleh diubah lewat PATCH field.
- `POST /v1/qc/photos` tetap ada (74 test bergantung padanya). Field `batch_id` di sana
  **opsional** — menambah tautan tanpa mengubah perilaku.
- Kalau kelak butuh pelacakan per wadah, ia menjadi resource anak baru
  (`/v1/batches/{id}/containers`) tanpa membongkar kontrak ini.

## Alternatif yang ditolak

| Alternatif | Alasan ditolak |
|---|---|
| `ompreng_id` per wadah | Butuh input manual atau QR; mindmap menolak QR (`gak ada print`) |
| Flat: `POST /v1/evidence` tanpa induk | Bukti tanpa batch tidak bisa diaudit; `batch_id` jadi field bebas yang bisa salah |
| PATCH batch untuk ubah status | Melewati validasi transisi; audit kehilangan titik perubahan yang jelas |

## Rujukan

- `docs/02-DOMAIN-SPEC.md` §2–§3
- `docs/api/openapi.yaml`
- `docs/adr/0004-sqlite-prototype-deviation.md` (skema tetap SQLite sampai pilot)
