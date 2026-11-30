# Siswa — Flow (3 halaman + SOS)

> Bahasa sehari-hari. Kontrak wire ada di `./openapi-siswa.yaml`.
> Role siswa vs ortu/guru diatur di `POST /v1/donasi` (403 untuk siswa).

## 1. Tabel halaman × kamera/audio/AI

| # | Halaman | Tindakan utama | Kamera / Audio / AI | API |
|---|---|---|---|---|
| 1 | **Beranda** | Absen wajah (tombol di atas), lihat menu hari ini + `aman/tidak`, pilih tempat makan, mic nanya halal/alergi, **banner merah bila ada alert `jangan_makan`** | Kamera mode **wajah** (lazy, pas dipencet) + **STT→AI→TTS** (voice_note, OFF default) + **SSE alert** (`/v1/siswa/alerts/events`) | `GET /v1/siswa/me`, `GET /v1/siswa/menu-today`, `POST /v1/siswa/attendance-face`, `GET /v1/siswa/alerts` |
| 2 | **Kamera** | Foto **Before** → makan → diingetin → foto **After** | 1 tombol kamera yang sama, ganti mode saja (`before`/`after`) + **live preview** (cahaya/kabut langsung) + AI lokal (HP 2024 ≥ 4GB) | `POST /v1/siswa/ompreng-photos` |
| 3 | **Riwayat** | Lihat absen + foto before/after 7/30 hari (cursor, ada `verifikasi_kualitas`); (ortu/guru) tombol donasi jatah se-kitchen kalau sisa berlebih | - | `GET /v1/siswa/history`, `POST /v1/donasi` (role guard, `kitchen_mismatch` → 422) |
| +1 | **SOS melayang** | Tahan ngomong "teman saya mual" → dijawab suara → **911 blast ke guru+ortu+medis sekaligus**; **bila offline, antrean SOS didahulukan** (`prioritas: sos`) | **Voice-to-voice** (1 mesin suara untuk semua) + **reconcile** (`GET /v1/siswa/sync-status`) | `POST /v1/siswa/incident-voice`, `POST /v1/siswa/sync`, `GET /v1/siswa/sync-status` |

Nggak ada halaman Profil penuh / Tempat Makan / Absen ke-4 / Donasi siswa
(see `01-overview.md` §3). `selection_mode`: `per_siswa` (sekolah bagus)
atau `per_sekolah` (sekolah remote) — lihat `SiswaMenuToday`.

## 2. Flowchart (mermaid)

```mermaid
flowchart TD
    A[Datang sekolah] --> B[Beranda - tap Absen Wajah - kamera mode wajah]
    B --> C{Wajah cocok?}
    C -- Ya --> D[Beranda kebuka - menu hari ini + aman/tidak buat kamu]
    C -- Tidak --> B
    D --> E[Kamera Before - foto ompreng sebelum makan]
    E --> F[Makan]
    F --> G[Diingetin - ayo foto After]
    G --> H[Kamera After - foto sisa]
    H --> I[Riwayat - absen + makan kesimpen]
    I --> J{Ada sisa berlebih?}
    J -- Ya, role ortu/guru --> K[Donasi ke sekolah lain]
    J -- Tidak --> I
    D -. SOS tahan ngomong .-> S[Lapor teman - dijawab suara -> guru/medis]
    I -. SOS .-> S
```
