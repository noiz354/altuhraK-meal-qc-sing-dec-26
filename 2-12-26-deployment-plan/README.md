# Arsitektur terdistribusi: MediaMTX + YOLO + VLM di VPS terpisah — 2026-12-02

Status: **Rencana (design, belum deployed)** · Folder: `2-12-26-deployment-plan/` · Terkait: `docs/adr/0017-tailnet-s3-tujuan-berbeda.md`, `kitchen-qc/app/object_store.py`, `kitchen-qc/app/workers/tasks.py`

## 1. Topologi

| Komponen | Host | Peran |
|---|---|---|
| Dapur (browser) | HP operator | `getUserMedia` → WHIP publish + frame JPEG 10 dtk |
| Owner (browser) | Laptop Windows/WSL | WHEP/HLS play, discover/gallery/alert |
| Backend API | Google Cloud instance | FastAPI `:8017` — kontrak, DB, audit, antre job |
| MediaMTX | VPS media (mabaryx / `100.91.55.104`) | WHIP ingest, WHEP/HLS keluar, record segmen |
| YOLO worker | VPS media (host yang sama atau VPS tetangga) | frame→deteksi person/PPE (advisory) |
| VLM worker | VPS media / GCE | analisa per segmen (gateway OpenAI-compatible) |
| S3 SeaweedFS | VPS media (`:9000`, bucket `frames`/`videos`/`photos`) | objek frame/snapshot/segmen — diakses via Tailscale |
| DB PostgreSQL | Google Cloud instance | `live_frames`, `cameras`, `compliance_results`, audit hash-chain |

Prasyarat: semua VPS dalam **tailnet yang sama** (ADR-0017 — saat ini mabaryx belum join; diagram ini mengasumsikan sudah join).

## 2. Sequence — siaran & tonton (live)

```mermaid
sequenceDiagram
    participant D as Dapur browser
    participant API as Backend API (GCE)
    participant MTX as MediaMTX (VPS media)
    participant S3 as S3 SeaweedFS (VPS)
    participant DB as PostgreSQL (GCE)
    participant O as Owner browser
    D->>API: GET /v1/cameras/{id}/publish (X-Api-Key)
    API-->>D: 200 {whip_url, hls_url, whep_url} [auto-register kamera]
    D->>MTX: WHIP POST SDP offer :19889/{id}/whip
    MTX-->>D: 201 SDP answer
    loop tiap 10 dtk (frame)
        D->>API: POST /v1/qc/photos (mode=monitoring, JPEG)
        API->>S3: PUT frames/{frame_id}.jpg
        S3-->>API: 200 URI s3://
        API->>DB: INSERT live_frames + cctv_snapshots
        API-->>D: 200 {id, gate=monitoring_only}
    end
    O->>API: GET /v1/cameras/discover
    API->>DB: SELECT cameras + frame terakhir (1 query)
    API-->>O: 200 {items[{id,status,hls_url,webrtc_url}], live, total}
    O->>API: GET /v1/cameras/{id}/publish
    API-->>O: 200 {whep_url, hls_url}
    O->>MTX: WHEP POST SDP offer :19889/{id}/whep
    alt WHEP berhasil
        MTX-->>O: 201 SDP answer → video WebRTC (VP8/H264)
    else WHEP gagal (tidak ada sesi)
        O->>MTX: GET :19888/{id}/index.m3u8 (HLS, butuh H264)
        alt HLS ada muxer
            MTX-->>O: segmen .ts → video HLS
        else keduanya gagal
            O->>API: GET /v1/qc/live/{id}.jpg (snapshot, fetch+header)
            API->>S3: GET frames/{id}.jpg
            API-->>O: 200 JPEG + label "Snapshot · diperbarui HH:MM:SS"
        end
    end
```

## 3. Sequence — VLM per segmen (bukan per frame)

```mermaid
sequenceDiagram
    participant O as Owner browser
    participant API as Backend API (GCE)
    participant DB as PostgreSQL (GCE)
    participant ARQ as ARQ worker (VPS media)
    participant YOLO as YOLO detector (VPS)
    participant S3 as S3 SeaweedFS (VPS)
    participant VLM as Gateway vision (GCE/registry)
    O->>API: POST /v1/qc/videos/{video_id}/segments {segmen_detik:10}
    API->>DB: INSERT compliance_results (definisi segmen)
    API-->>O: 201 {segmen:[...], n_segmen}
    O->>API: POST /v1/qc/videos/{video_id}/analyze
    API->>DB: SELECT segmen + snapshot per segmen
    alt provider vision tidak terdaftar
        API-->>O: 502 vision_tidak_tersedia (jujur)
    else provider ada
        loop maks 12 segmen (1 frame wakil per segmen)
            alt snapshot ada
                API->>S3: GET videos/{id}/segmen-N.jpg
                S3-->>API: bytes JPEG
                API->>VLM: classify(1 frame) — maks 1x per segmen
                VLM-->>API: AiResult {verdict, confidence, evidence, model}
                API->>DB: INSERT compliance_results (basis=vlm_advisory) + audit
            else tanpa snapshot
                API->>API: catat status=tanpa_snapshot
            end
        end
        API-->>O: 202 {hasil:[per segmen], n}
    end
    Note over ARQ,VLM: compliance_job (upload klip): YOLO CPU 3 frame + snapshot segmen (S3)
```

## 4. Catatan kontrak

- **P1 tetap:** VLM hanya lewat gateway OpenAI-compatible di registry provider (`app/adapters/`), bukan panggilan vendor langsung dari worker. YOLO lokal diizinkan (dicatat ADR) tapi inferensinya advisory.
- **P3:** webhook tetap HMAC + anti-replay; S3 internal hanya via Tailscale (tidak dibuka ke internet publik — panel `:8477` read-only).
- **P4:** output YOLO/VLM = observasi advisory (`AiResult`: confidence+evidence+model); frame/segmen bukan bukti gizi/keracunan/pelanggaran.
- **Gate live preview:** WHEP gagal → HLS → snapshot terdegradasi (label persis `Snapshot · diperbarui HH:MM:SS`) — snapshot tidak pernah dihitung live.

## 5. Yang belum diputuskan

- `Q-DEPLOY-1`: YOLO di VPS media yang sama dengan MediaMTX atau VPS terpisah? Dampak: hop frame S3 vs lokal.
- `Q-DEPLOY-2`: ARQ worker jalan di GCE atau VPS? Dampak: latensi ambil video dari S3.
- `Q-DEPLOY-3`: bucketyang dipakai VLM = `videos` (s3://videos/{job}/segmen-N.jpg) konsisten `tasks.py` — verifikasi saat deploy.
