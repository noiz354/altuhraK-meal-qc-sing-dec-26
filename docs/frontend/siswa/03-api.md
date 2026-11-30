# Siswa — API (bahasa resmi)

> Kontrak wire kanonis: `./openapi-siswa.yaml` (12 path, `x-status: planned`).
> Konvensi induk: `docs/api/openapi.yaml`. Backend: `kitchen-qc/app/api.py`.

## 1. Daftar API (ringkas)

| Path | Method | Role | Catatan |
|---|---|---|---|
| `/v1/siswa/me` | GET | siswa/sekolah | Profil + lencana alergi/halal (`jepa`/`abe`/`nior`) |
| `/v1/siswa/menu-today` | GET | siswa/sekolah | Menu hari ini + `aman` per siswa; `selection_mode` per_siswa/per_sekolah |
| `/v1/siswa/preferences` | PATCH | ortu/guru | Alergi dari onboarding/laporan_ortu/**infer dari insiden** (manusia konfirmasi; `sumber` dicatat) |
| `/v1/siswa/history` | GET | siswa/sekolah | **Riwayat foto MBG + absen** (cursor, 7/30 hari; `verifikasi_kualitas: live_preview_ok + ai_lokal + ai_server`) |
| `/v1/siswa/attendance-face` | POST | siswa/sekolah | Absen wajah — **status saja**, foto tidak disimpan; Idempotency-Key wajib; 10/menit |
| `/v1/siswa/ompreng-photos` | POST | siswa/sekolah | Foto before/after (**live preview + AI lokal (HP 2024 ≥4GB) + AI server** F01); Idempotency-Key wajib |
| `/v1/siswa/incident-voice` | POST | siswa/sekolah | SOS voice-to-voice (STT→AI→TTS); **911 blast ke guru+ortu+medis**; Idempotency-Key wajib; 10/menit |
| `/v1/siswa/sync-status` | GET | siswa/sekolah | **Reconcile antrean offline** — tanya status per `idempotency_key` tanpa kirim ulang |
| `/v1/siswa/sync` | POST | siswa/sekolah | Kirim batch offline (**SOS didahulukan**, cap 100/hari, drop tertua non-SOS) |
| `/v1/siswa/alerts` | GET | siswa/sekolah | Daftar alert aktif (`jangan_makan` per `batch_id`) — untuk reconcile buka app |
| `/v1/siswa/alerts/events` | GET (SSE) | siswa/sekolah | **Real-time "jangan makan batch ini"** (pola `GET /v1/batches/{batch_id}/events`, ticket 60 dtk) |
| `/v1/donasi` | POST | **ortu/guru saja** | **Jatah saya untuk murid lain se-kitchen** (`kuota_kitchen`, `kitchen_mismatch` → 422); `verifikasi_suhu` wajib |

Auth semua path: `X-Api-Key` (`ApiKeyAuth`, sama seperti induk).
Upload: foto ≤ 8 MB, wajah ≤ 3 MB, audio ≤ 120 dtk/8 MB.
Error: RFC 9457 Problem Details (`detail` snake_case + `retry_after_s`
untuk 429). Setiap respons AI membawa `AiResult` (`confidence` 0..1,
`gate: auto|needs_review|monitoring_only`, `evidence`, `model`,
`prompt_version`) — tanpa `evidence` tidak pernah `auto`.

## 2. Sequence (absen → menu → foto → riwayat → SOS blast)

```mermaid
sequenceDiagram
    participant S as Siswa HP
    participant API as kitchen-qc API
    participant AD as Adapter gateway (P1)
    participant G as Guru
    participant O as Ortu
    participant M as Medis
    S->>API: POST /v1/siswa/attendance-face (face blob + Idempotency-Key)
    API->>AD: vision (wajah) via adapter terdaftar
    AD-->>API: AiResult + evidence face:sha256
    API-->>S: 201 hadir (gate auto/needs_review)
    S->>API: GET /v1/siswa/menu-today?siswa_id=&school_id=
    API-->>S: 200 items[] + aman[] + gate
    S->>API: POST /v1/siswa/ompreng-photos (live preview + Idempotency-Key)
    API-->>S: 201 SiswaOmprengPhotoResult (PASS/WARN/FAIL + ai_lokal/ai_server)
    Note over S,M: buka Riwayat
    S->>API: GET /v1/siswa/history?siswa_id=&limit=20
    API-->>S: 200 SiswaHistoryPage (verifikasi_kualitas)
    Note over S,M: SOS tahan ngomong (Gemini voice-to-voice) — 911 blast
    S->>API: POST /v1/siswa/incident-voice (audio + Idempotency-Key)
    API->>AD: GatewaySTT (STT) → Gemini gemini-2.0-flash-001 → triase
    AD-->>API: transcript + severity + AiResult + usageMetadata + tts_url
    API->>G: webhook Incident blast (guru)
    API->>O: webhook Incident blast (ortu)
    API->>M: webhook Incident blast (medis)
    API-->>S: 201 transcript + tts_url + blast_status{guru,ortu,medis}
    Note over S,M: server broadcast jangan_makan ke semua siswa di batch itu
    API->>S: SSE GET /v1/siswa/alerts/events → jangan_makan{batch_id,pesan}
    S->>API: GET /v1/siswa/alerts (reconcile saat app dibuka)
```

## 3. Offline-first + darurat (2026-11-30 susulan)

Frontend wajib handle internet jelek:
* **Antrean lokal** di IndexedDB/SQLite **sebelum** kirim (foto/absen/SOS).
* **SOS didahulukan** (`prioritas: sos`) — antrean server cap 100/hari,
  drop **tertua non-SOS** bila penuh (pola `SpoolStore`), SOS tidak pernah drop.
* **Reconcile** via `GET /v1/siswa/sync-status?idempotency_key=` —
  frontend tidak kirim ulang membabi buta.

Darurat keracunan (balik ke siswa, bukan hanya ke guru):
* `GET /v1/siswa/alerts/events` (SSE, ticket 60 dtk) → event
  `jangan_makan` berisi `batch_id` + `pesan` → banner merah di HP.
* `GET /v1/siswa/alerts` untuk reconcile saat app dibuka pertama.
* Bila HP offline saat alert lahir, maka saat sync kembali (SSE
  reconnect) server wajib kirim ulang alert yang belum ter-ACK.
  Siswa tidak akan "buta" karena ketinggalan notif.

## 4. Keputusan terkunci (2026-11-30)

* **#1 Alergi** — boleh dari onboarding/ortu **atau** diinfer dari
  insiden (AI usulkan kandidat `sumber: infer` + confidence; manusia
  konfirmasi). `PATCH /v1/siswa/preferences` mencatat `sumber`.
* **#2 Verifikasi kualitas** — live preview (HP langsung) +
  AI lokal (HP 2024 ≥ 4GB, ONNX ≤ 10MB) + AI server (F01).
  `SiswaHistoryItem.verifikasi_kualitas` simpan ketiganya.
* **#3 911 blast** — `incident-voice` blast **sekaligus** ke
  guru + ortu + medis (webhook HMAC ke 3 penerima, `blast_status`).
* **#4 Donasi** — jatah saya untuk murid lain **se-kitchen**
  (`kuota_kitchen`, `kitchen_mismatch` → 422 bila beda sppg_id).
* **#5 HP 2024** — target minimum HP 2024 (≥ 4GB RAM, kamera ≥ 8MP).
  Di bawah itu AI lokal dimatikan, andalkan live preview + server.

## 4. ERD (sumber untuk `history` + `POST /v1/donasi`)

```mermaid
erDiagram
    SISWA ||--o{ ABSEN_WAJAH : absen
    SISWA ||--o{ FOTO_OMPRENG : foto
    SISWA ||--o{ INSIDEN_VOICE : lapor
    SISWA ||--o{ HISTORY_ITEM : riwayat
    SEKOLAH ||--o{ SISWA : punya
    SEKOLAH ||--o{ BATCH : terima
    BATCH ||--o{ FOTO_OMPRENG : dipakai
    BATCH ||--o{ HISTORY_ITEM : gabung
    BATCH ||--o{ DONASI : redistribusi
    SEKOLAH ||--o{ DONASI : asal
    SEKOLAH ||--o{ DONASI : tujuan
    SISWA {
        string siswa_id PK
        string nama
        string school_id FK
        string alergi
        string pola_makan
    }
    ABSEN_WAJAH {
        string attendance_id PK
        string siswa_id FK
        string verdict
        datetime taken_at
    }
    FOTO_OMPRENG {
        string id PK
        string siswa_id FK
        string batch_id FK
        string mode
        string verdict
    }
    HISTORY_ITEM {
        string item_id PK
        string siswa_id FK
        string batch_id FK
        string before_id FK
        string after_id FK
        string attendance
        date tanggal
    }
    INSIDEN_VOICE {
        string incident_id PK
        string siswa_id FK
        string transcript
        string severity
    }
    DONASI {
        string id PK
        string batch_id FK
        string school_id FK
        string tujuan_school_id FK
        integer jumlah_porsi
        string status
    }
```
