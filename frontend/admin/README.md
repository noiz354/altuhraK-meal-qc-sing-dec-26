# Admin — Web Admin (Inspektur + Platform)

Status: **Spec** · Aktor: PNS Inspektur/Kepdinas + Platform admin (`docs/01-PRODUCT-SPEC.md:37,39`).
Perangkat: desktop. Bentuk: **web admin** (seed di MVP).

## Layar (AC di `design-system/01-FITUR-DAN-LAYAR.md`)

| Layar | Tujuan | AC lulus |
|---|---|---|
| A01 Sidak | Jadwal/audit insiden | Strata sidak + checklist |
| A02 Verifikasi rantai audit | Bukti hash-chain tidak berubah | `verify_chain` true; tampilkan seq+row_hash |

## Endpoint yang dipakai

`POST /v1/inspection`, `GET /v1/batches/{id}/audit` (hash chain ada),
`GET /v1/outbox`, `POST /v1/platform/eval/ragas` (eval F10),
`POST /v1/platform/router/classify` (F10), `GET /v1/platform/metrics` (F10).

## Tech stack (folder ini)

| Lapisan | Pilih | Alasan |
|---|---|---|
| Framework | **PWA React 19 + Vite** (admin di desktop; tanpa Dexie) | Tabel padat, bukan list mobile |
| State | Server cache Query; tanpa IndexedDB | Data audit di-render langsung |
| Auth | `X-Api-Key` admin + `ADMIN_TOKEN` (`config.py:46`) | Endpoint admin terproteksi |
| Eval | `POST /v1/platform/eval/ragas` + Phoenix dashboard eksternal | F10 FR-3: recall@5/MRR/faithfulness + release gate |
| UI | Tabel mono (ID/hash), token `00-MASTER.md` (FAIL `#B91C1C`) | Audit = angka presisi, bukan dekorasi |

## Batasan

- Read-only terhadap data siswa (P4); audit append-only (trigger immutability).
- F07 NL-to-SQL SPEC_ONLY (`specs/F07:3`) — web admin belum bisa natural-language query.

## Lokasi referensi

- Aktor: `docs/01-PRODUCT-SPEC.md:37,39`
- Layar + AC: `design-system/01-FITUR-DAN-LAYAR.md:276-288`
- Fitur: F07 SPEC_ONLY (`specs/F07-nl-to-sql-analyst.md:3`), F10 PARTIAL (`specs/F10:3`)
