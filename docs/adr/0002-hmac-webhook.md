# ADR-0002 — Webhook HMAC-SHA256 + anti-replay 300 detik

Status: **Accepted** · Tanggal 2026-11-17 · P3

## Konteks

Integrasi BGN/dinas/ERP membutuhkan webhook masuk. Tanpa signature, siapa pun bisa memalsukan
event batch/insiden; tanpa timestamp, event lama bisa diputar ulang.

## Keputusan

- Header `X-Signature: sha256=<hex(hmac_sha256(secret, raw_body))>`.
- Header `X-Timestamp` (unix detik); selisih > **300 detik** → tolak `replay`.
- Signature salah/kosong → `401` `{"error":"invalid_signature"}`.
- Secret hanya dari env (`WEBHOOK_SECRET`), fail-closed di production.
- Implementasi: `app/security.py` (`sign`, `verify`, `send_webhook`), 6 test.

## Konsekuensi

- Body harus dibaca **raw** sebelum parsing JSON.
- Retry pengirim harus menandatangani ulang dengan timestamp baru.
- Replay window 300 dtk harus diselaraskan dengan jam server (NTP).
- Belum ada endpoint penerima di kode; library siap dipakai F06.
