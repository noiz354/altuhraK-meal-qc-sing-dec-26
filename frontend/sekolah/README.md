# Sekolah — Link Sekolah (Mobile Web, tanpa install)

Status: **Spec** · Aktor: Guru/staf katering + kepsek/satpam (`docs/01-PRODUCT-SPEC.md:32-33`).
Perangkat: Android (HP berganti). Bentuk: **tautan/QR** — halaman web yang dibuka lewat
browser, bukan aplikasi yang di-install (`docs/01-PRODUCT-SPEC.md:24-25`, `docs/03-ARCHITECTURE-SPEC.md:29`).

## Layar (AC di `design-system/01-FITUR-DAN-LAYAR.md`)

| Layar | Tujuan | AC lulus |
|---|---|---|
| SC01 Terima ompreng | Konfirmasi penerimaan | State machine `Dikirim → Diterima` |
| SC02 Hitung sisa Q1–Q4 | Catat sisa per kuadran | `PUT waste` Q1–Q4 0–100% |
| SC03 Balikin ompreng | Serah balik ke SPPG | `Dibalikin → Terverifikasi` |
| SC04 Antrean offline | Foto+isian saat tak ada sinyal | Chip MENUNGGU SINKRON; sync saat sinyal ada; retry 2× |
| SC05 Pantangan siswa | Kategori per siswa (non-halal/halal+vegan/alergi) | Pseudonim `siswa_ref`; tanpa nama asli |
| SC06 Onboarding sekolah | Foto bangunan/kantin/fasilitas | Multi-kitchen; lokasi kantor |

## Endpoint yang dipakai

`POST /v1/schools`, `POST /v1/pantangan`, `POST /v1/onboarding/schools`,
`POST /v1/batches/{id}/transitions`, `PUT /v1/batches/{id}/waste`.

## Tech stack (folder ini)

| Lapisan | Pilih | Alasan |
|---|---|---|
| Framework | **PWA React 19 + Vite** — halaman ringan tanpa install | HP berganti; satu URL per sekolah |
| Routing | Route `/s/:school_code/:token` (token dari QR/tautan) | Transaksi mulut-ke-mulut (mindmap) |
| Storage | Dexie IndexedDB (antrean), hanya tulis, tanpa foto mentah permanen | Sinyal buruk; antrean 1 shift |
| UI | Tombol besar, label Bahasa Indonesia, mono untuk angka sisa | Token `00-MASTER.md`; `04-UX-SPEC.md` §5 state offline |
| Auth | Token tautan + `X-Api-Key` perangkat (P6 retry) | Guru tidak pakai akun |

## Batasan

- P4: pseudonim `siswa_ref` (format `^[A-Z0-9]{4,6}$`, `api.py:99`); tanpa nama/wajah siswa.
- Sekolah remote: catat **per sekolah** (tulis tangan), sekolah bagus: **per siswa** (mindmap).

## Lokasi referensi

- Layar + AC: `design-system/01-FITUR-DAN-LAYAR.md:128-193`
- Status: semua SC01–SC06 **MISSING** (`04-UX-SPEC.md:82`) — spec, bukan kode
- Backend: endpoint `schools`/`pantangan`/`onboarding` ada (174 passed)
