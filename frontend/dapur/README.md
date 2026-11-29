# Dapur — Aplikasi Dapur (Mobile/PIN)

**Status: BUILT** (Vite PWA; layar unggah bukti wire `POST /v1/qc/photos` + `POST /v1/kitchen-logs/voice`).

Perangkat: tablet dapur + HP Android. Jalur utama: foto → verdict → bukti
(`docs/03-ARCHITECTURE-SPEC.md:28`).

## Layar (AC di `design-system/01-FITUR-DAN-LAYAR.md`)

| Layar | Tujuan | AC lulus |
|---|---|---|
| D01 QC foto (BUILD) | Upload foto ompreng | Verdict + confidence + evidence; retake bila precheck gagal |
| D02 Foto ulang | Alasan spesifik retake (blur/gelap/resolusi) | Satu tindakan, tidak spinner |
| D03 Kontrol dapur | APD + timelapse | Video timelapse; placeholder sampai F09 ada |
| D04 Nota supplier | OCR nota → ERP | `exact-match` ≥4/5 baris pada golden 30 nota (F04 spec §3) |
| D05 Live pantau | T1 snapshot adaptif L4–L0b | Label "Pemantauan — bukan bukti QC" + chip rung |

## Endpoint yang dipakai

`POST /v1/qc/photos` · F01 BUILD (`specs/F01:3`) + `POST /v1/kitchen-logs/voice` +
`POST /v1/kitchen-logs/tts` · F03 PARTIAL (`specs/F03:3`) + `POST /v1/invoices` · F04 +
`GET /v1/qc/live/policy`, `GET /v1/qc/live/{id}.jpg/.mjpeg` · F11.

## Tech stack (folder ini)

| Lapisan | Pilih | Alasan |
|---|---|---|
| Framework | **PWA React 19 + Vite** (sama dgn owner; APK via Capacitor bila butuh) | Satu codebase; Android murah skor 5 |
| PWA | Workbox precache + runtime cache `/v1/qc/live/*` | Offline shell; live policy refresh 60s |
| Storage | **Dexie IndexedDB**: antrean foto/voice 1 shift, `Idempotency-Key` | SC04-style antrean terlihat; chip sinkronisasi |
| Kamera | `getUserMedia` + capture; encoder WAV (Web Audio) untuk voice note | Tanpa native; Muxer WebCodecs bila klip |
| UI | Tombol dapur ≥64px (tangan basah), `--accent` untuk CTA | `04-UX-SPEC.md:12-13` |
| Kamera HP F11 | Maju tangga L4–L0b dari server (`m9_live_ladder`), bukan tabel klien | `specs/F11-live-kitchen-monitor.md` FR-1–FR-4 |

## Batasan

- Offline = antre, bukan inferensi on-device (ADR-0005; K1 ditolak opsi on-device T1).
- P4: foto frame talam saja; tanpa wajah siswa.
- Kamera dapur via snapshot ONVIF/HP (T1) — bukan WebRTC/HLS (ADR-0005).

## Lokasi referensi

- Layar + AC: `design-system/01-FITUR-DAN-LAYAR.md:208-260` · `04-UX-SPEC.md:69-72`
- Fitur: F01 BUILD (`specs/F01:3`), F03 PARTIAL (`specs/F03:3`), F04 SPEC_ONLY (`specs/F04:3`), F11 (`specs/F11-live-kitchen-monitor.md`)
- Backend: `POST /v1/qc/photos` BUILD; F11 `GET /v1/qc/live/*` PARTIAL (policy+proxy+mode monitoring)
