# ADR 0002 — Backend Integrasi CCTV (FastAPI satu-satunya)

Tanggal: 2026-11-30 · Status: Accepted (owner 2026-11-30 — CCTV-00 gate lulus)

## Context
FastAPI (57 route di `kitchen-qc/app/api.py`) + Valkey + ARQ worker + PostgreSQL sudah jalan. 3 repo CCTV punya backend alternatif: Django+DRF+PostgreSQL (sunil `home-cctv`), Bun+Hono+Redis Streams (vanshit), Streamlit dashboard (vijay/oloye/vigil). Menambah DB/framework kedua tidak diperlukan.

## Keputusan
- **FastAPI tetap satu-satunya backend** — CCTV worker hanya menulis alert ke `/v1/batches/{id}/signals` (POST) — sudah ada endpoint, sudah ada rate-limit per-batch+source (2026-11-30).
- Poison dilarang: jangan import Django/Bun ke `kitchen-qc/`. Worker CCTV adalah layanan terpisah (Python process), bersama-sama di Compose (bukan di modul FastAPI).
- API CCTV (cameras CRUD,JWT, WHEP proxy, WebSocket fanout dari vanshit) **tidak dipakai di sini** — pola `api/src/{auth,db,config}.ts` dibaca sebagai referensi skema, ditulis ulang sebagai adaptor FastAPI.
- Security: `api_layar/security.py` (`hash_password/verify_password`, RateLimiter, `new_request_id`, security headers) sudah ada — worker pakai `X-Api-Key` atau JWT PAT (bukan token di localStorage).

## Konsekuensi
- Worker CCTV tidak menggantikan API FastAPI.
- PostgreSQL schema: tambah `cameras` (?), `alerts` (sudah ada `signals`+`alerts`? — schema perlu diputuskan di ADR 0005) — jangan buat DDL yang menimpa `qc_records`/`audit_logs`.

## Backlog: CCTV-03, CCTV-04
