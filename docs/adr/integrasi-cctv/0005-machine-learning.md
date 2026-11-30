# ADR 0005 — Machine Learning Alert & Zone Rules

Tanggal: 2026-11-30 · Status: Accepted (owner 2026-11-30 — CCTV-00 gate lulus)

## Context
Owner butuh "semua alert dari semua dapur" — bukan sekadar deteksi person. `ai-smart-surveillance` memberi rule engine (`loitering, zone_intrusion, crowding, abandoned_object, after_hours`) + searchable alert log + CSV export. `VigilEye` memberi Shapely zone polygon logic + alert timeline (Plotly) + dual-DB (PG primary, SQLite fallback). `vanshit` memberi `person_detected` deduplication.

## Keputusan
- **Dedup alert:** 30 dtk per camera+zone (Redis Streams `detection.events` + `camera.stats/states` pola vanshit Redis + FastAPI `sig_limiter` 2/30s per batch+source yang sudah dipasang 2026-11-30 — dedup di kedua layer).
- **Zone rules dapur:** Shapely polygon untuk raw-meat zone / allergen zone / clean zone (VigilEye pola) — ditulis ulang sebagai `kitchen-qc/app/ml/m1_vision_qc.py` zone guard untuk QC foto, bukan copy verbatim VigilEye.
- **Schema alert tambahan:** `alerts` (camera_id, zone, class, confidence, bbox, dedup_key, created_at) — ditambah ke `signals` existing (source: sekolah/dapur/server) bukan tabel baru yang menimpa audit.
- **AiResult:** Setiap deteksi CCTV yang tampil sebagai verdict harus lewat `AiResult` di `ai_contract.py` (confidence+evidence+model+prompt_version) atau `needs_review` — tidak ada verdict CCTV tanpa evidence (P4).

## Konsekuensi
- Tidak ada motion clip upload ke LLM; clip hanya untuk manual review di gallery.
- Zone rules ditulis ulang minimal (pola saja) karena VigilEye tidak punya LICENSE.

## Backlog: CCTV-09 (zone), CCTV-03 (schema)
