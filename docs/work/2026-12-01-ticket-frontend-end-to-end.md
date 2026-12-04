# Ticket: Frontend end-to-end adopt/* → Meal QC (wireframe + flow + build)

Status: **Berjalan** · Pemilik: agen (2026-12-01)
Skill: `wireframe` (ghaida/intent) + `user-flow-diagram` (owl-listener) + lokal `python-fastapi`, `pydantic`, `design-postgres-tables`, `api-security-best-practices`
Sumber: `adopt/*` (15 repo frontend) · `frontend-library-adopt/` (verbatim MIT/Apache) · `30-11-26-adopt-tickets/` (AT-01..15)

## Tujuan

Satu tiket end-to-end: dari pola frontend adopt → wireframe lo-fi/hi-fi (ghaida) → flow diagram (user-flow) → React SPA (shared packages) → FastAPI endpoint → pytest + verifikasi chrome-devtools.

## Scope

15 repo adopt + library. Yang sudah selesai (mockup v2, hi-fi+lo-fi, port 3907/3910-3924): Barangay, Text2SQL, clinic, dokudata, Coldwatch, Voice (USULAN), Daily-Nutritions, VI Sentry, Drishti, cctv1, media-manager (USULAN), VisionTrack, argus, Trace, Smart-food-waste. Tambahan meal-qc: `frontend/civic-adopt/` (3925, 7 layar).

## Flow utama (user-flow-diagram elements)

```mermaid
flowchart TB
    ENTRY([Entry: sinyal lapangan]) --> R1[Dapur/Sekolah/Sopir: foto+voice+GPS]
    R1 --> SYS1[[api.py: POST /v1/qc/photos F01 + /v1/kitchen-logs/voice F03]]
    SYS1 --> DEC1{gate evidence?}
    DEC1 -->|ada evidence| R2[Verdict advisory AiResult]
    DEC1 -->|tanpa evidence| R2B[needs_review: retake F25]
    R2 --> R3[Hitung sisa Q1-Q4 F22 Sekolah SC01-04]
    R3 --> SYS2[[PUT /v1/batches/{id}/waste + transition]]
    SYS2 --> DEC2{Sisa tinggi?}
    DEC2 -->|ya| R4[Owner O01-O03: revisi menu / pengalihan F18 / eskalasi F29]
    DEC2 -->|tidak| END1([Ditutup: audit hash-chain F28])
    R4 --> SYS3[[POST /v1/broadcasts + /v1/incidents ack]]
    SYS3 --> R5[Broadcast ke sekolah + notif SSE]
    R5 --> END1
    R2B --> R1
    OFF1([Offline: antre Dexie F23]) -.->|sync| SYS2
```

## Wireframe per repo (wireframe skill: what/where/most-important)

- Barangay (14 layar): auth 5 route + ~offline, home quick actions, chat Ate Sora (bubble+Mic/Send/TTS), requests QR ref, new-request checklist+draft, notif realtime, announcements, support 5 kategori, profile (bahasa+large-text); admin dashboard StatsGrid + amber banner, residents 4Ps/PWD/senior, documents approve/reject, communication, administration CRUD/audit, knowledge RAG.
- Civic-Connect (17 route): home/auth publik, 8 citizen, 6 admin — diadaptasi ke 7 layar `civic-adopt` (hero MBG, auth 7 peran, dashboard sekolah, lapor foto+voice+GPS, konfirmasi MBG-…, detail timeline+before/after, admin triase+bulk+CSV+broadcast).
- 13 repo lain: liat `adopt/WIREFRAME-AC.md` §v2 + `adopt/WIREFRAME-PORT-MATRIX.md`.

## Backend yang dibuat

- `POST /v1/broadcasts` (massal, reuse siswa_alerts) · `POST /v1/batches/bulk-action` (revisi/alihkan/tutup) · `GET /v1/triage/{batch_id}` (advisory read).
- `frontend/shared/packages/ui/`: `BatchTimeline`, `BatchConfirm`, `TriageBulk` (+useBulkAction), `BroadcastCompose` (+useBroadcast), `AiTriageCard`, `SoraChat` (+useCopilot).
- `frontend/sekolah`: tab Tanya SOP (copilot/ask), SSE `useBatchEvents`, outbox per-tipe db.ts v2.
- `NotificationPanel`: SSE `/v1/siswa/alerts/events` + fallback polling.

## Acceptance criteria

- Given 17 route Civic, when mockup dibuka, then 7 layar civic-adopt ter-render (port 3925).
- Given request tanpa auth, when POST /v1/broadcasts, then 401 (test_civic_adopt_api 4 test).
- Given jawaban copilot, when korpus kosong, then 503 jujur (bukan 500).

## Jangan dibawa

- Firebase/Firestore verbatim, skor kru (F37 FLAG), wajah (F44 LOCKED), klaim gizi dari foto (F28 OFF), vendor di luar adapter (P1), webhook tanpa HMAC (P3).
