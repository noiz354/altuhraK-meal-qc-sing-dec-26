# Medis — Portal Medis (Desktop)

Status: **Spec** · Aktor: Tenaga medis/RS (`docs/01-PRODUCT-SPEC.md:38`).
Perangkat: desktop/tablet. Bentuk: **portal web** (seed di MVP; flag `medical_portal` mock).

## Layar

| Layar | Tujuan | AC lulus |
|---|---|---|
| Daftar insiden | Insiden kesehatan + eskalasi | Tampil cluster + severity + sekolah |
| Detail insiden | Gejala + timelines + ACK | Konfirmasi tindak lanjut tercatat |

## Endpoint yang dipakai

`POST /v1/batches/{id}/incidents`, `POST /v1/batches/{id}/incidents/{id}/ack`,
`GET /v1/batches/{id}/signals` · F08 (`specs/F08-complaint-triage.md:3`).
Cluster wabah: ≥3 gejala sama dalam 24 jam di sekolah sama → 1 cluster + OUTBREAK_SUSPECTED.

## Tech stack (folder ini)

| Lapisan | Pilih | Alasan |
|---|---|---|
| Framework | **PWA React 19 + Vite** (web biasa, tanpa mobile target) | Desktop; tabel insiden |
| State | Server cache Query; tanpa IndexedDB | Data insiden jarang; langsung dari API |
| Auth | `X-Api-Key` + peran medis/RS terpisah | Peran 6+; tenant scope |
| UI | Tabel + chip severity (CRITICAL/WARN/INFO); token `00-MASTER.md` | Persis X01 eskalasi |
| PWA | Hanya precache shell; tanpa runtime cache foto | Hemat; foto diambil dari API F01 |

## Batasan

- Seed di MVP: data insiden simulasi, bukan data pasien nyata (flag `medical_portal` OFF).
- Tanpa PII siswa (P4); sinyal hanya pseudonim `siswa_ref`.

## Lokasi referensi

- Aktor: `docs/01-PRODUCT-SPEC.md:38` (seed)
- Prototipe: flag `medical_portal` (`docs/inspiration/index.html:718`, `app.js:533`), 3 kasus seed
- Fitur: F08 PARTIAL (`specs/F08-complaint-triage.md:3`)
