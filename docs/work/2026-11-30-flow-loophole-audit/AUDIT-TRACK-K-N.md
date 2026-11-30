# Audit Track K–N: Location, Security, Cookie, Lainnya (Meal QC)

Tanggal: 2026-11-30 · Folder: `docs/work/2026-11-30-flow-loophole-audit/`
Sumber: `frontend/{dapur,sekolah,sopir,owner,admin,medis,public}/src/App.tsx`, `kitchen-qc/app/api.py`, `kitchen-qc/app/config.py`, `kitchen-qc/app/api_layar/security.py`, `docs/FEATURE-FLAGS.md`, `docs/03-ARCHITECTURE-SPEC.md`.
Status: AUDIT SAJA (tidak mengeksekusi tanpa owner approval P1/P2).

## K. LOCATION / MAPS / ROUTING

- **Status saat ini:** TIDAK ADA peta/geolocation di 7 SPA. Sopir hanya menampilkan `school_id` + liste porsi; tidak ada koordinat, peta, atau rute. `frontend/*/src/App.tsx` — 0 referensi `geolocation`, `leaflet`, `maplibre`, `google-maps` (grep terverifikasi).
- **Kesenjangan:** Sopir antar/jemput (S05/S06) buta lokasi — dispatcher fase 1/2 tidak dapat diverifikasi jarak/ETA; klaim "sampai" tidak dapat dibuktikan (foto + timestamp adalah satu-satunya bukti).
- **Rencana integrasi (bila owner meminta):** Leaflet (`Leaflet/Leaflet`, MIT) + tile offline `leaflet.offline` (allartk/leaflet.offline, MIT) untuk peta dapur→sekolah; `navigate.geolocation.watchPosition()` hanya pada Sopir dengan consent eksplisit per trip (bukan pelacakan diam-diam; kebijakan privasi dicatat, P4); tile cache IndexedDB/OPFS (Track M quota).
- **Dampak privasi (P4):** Geolocation adalah data personal-sensitive — butuh consent + tujuan eksplisit (hak antar makanan), jangan disimpan permanen, hanya disimpan sebagai timestamp+koordinat pembuktian antar (semua di audit chain, bukan profil sopir).

## L. SECURITY / AUTH / SESSION

- **Status saat ini:** Dapur menggunakan PIN client-only (`PinSchema.safeParse` di `App.tsx`, `setLocked` state). Tidak ada server-side PIN hash — `api_layar/security.py` punya `hash_password/verify_password` (Argon2id di produksi, sha256 di dev) tapi tidak terhubung ke endpoint `/v1/auth/pin` (tidak ada endpoint itu). Owner/public tidak ada login sama sekali (X-Api-Key shared `dev-admin-token`).
- **Kesenjangan (P4):** Klaim privasi "Biometrik diproses perangkat, tidak ada foto/template di server" — benar untuk passkey, tapi PIN client-only sangat lemah (DevTools/Console bisa flip state tanpa PIN). Perlu server-side validation + JWT sesi 10 menit (sudah dipasang client-side TTL `flowGuard.ts`, tapi tanpa server token).
- **Rencana integrasi (bila owner memutuskan):** `/v1/auth/pin` endpoint (hash di server, rate-limit 5 percobaan), JWT sesi 10 menit, label "PIN simulasi untuk prototipe" sampai endpoint ada (audit §5.4). Hak akses: Admin vs Sopir vs Sekolah (RBAC) — saat ini X-Api-Key shared global; admin bisa cakap seperti sopir.
- **Dampak privasi:** tanpa pembedaan x-api-key per role, semua role mengakses API sebagai anonim — sinyal dari sekolah dan public sama statusnya (eskalasi medis tidak membedakan source sekolah vs public — kecuali skill triage diproses dengan source priority di server).

## M. COOKIE / STORAGE / CONSENT

- **Status saat ini:** Cookie tidak punya policy (tidak ada `Set-Cookie`, tidak ada `SameSite/HttpOnly/Secure` — API memakai `X-Api-Key` header bukan cookie). Consent banner tidak ada.
- **Storage saat ini:** Dexie/IndexDB `mealqc-*` databases (dapur, sekolah, sopir) tanpa quota management — foto + klip besar tidak dieviction, dan queue tidak punya TTL.
- **Kesenjangan:** PWA cookie + storage cookie: perlu rate limiting sudah ada (server 60/min) + client rate limit public (30 dtk — sudah dipasang di frontend `flowGuard.ts`). Quota manager: belum ada — perlu pola `nicedoc/storage-quota` atau OPFS wrapper. Tanpa quota, IndexedDB penuh = app tidak bisa antre lagi diam-diam.
- **Rencana integrasi:** `osano/cookieconsent` (MIT) — sebenarnya tidak cocok untuk SPA internal (SPPG), lebih cocok untuk Public/Owner. Storage quota: OPFS + `navigator.storage.estimate()` polling di `useConnectivity` untuk warning "Penyimpanan hampir penuh (80%) — hapus draft lama".
- **Dampak (P2):** Secret tidak tersimpan secara tidak sengaja di cookie/localStorage (saat ini X-Api-Key di `localStorage` di bawah `dev-admin-token` — label dev harus diputar di produksi, P2 tidak menyetujui secret di localStorage).

## N. LAINNYA

- **QR/barcode scan:** `nimiq/qr-scanner` (MIT) — untuk serah terima batch sopir dengan verifikasi QR (S07 serah terima sekolah + TTD digital). Tanpa QR ini, sopir bisa bohong soal batch mana yang diantar.
- **Push notification PWA:** `nicedoc/web-push` patterns — untuk alert eskalasi medis (F29) ke owner; butuh VAPID key, belum ada.
- **Chunked upload:** `tus/tus-js-client` (MIT) — untuk foto 8 MB di sinyal buruk (S23 antrean sinkron), belum ada dan dilapor di audit §4.1/§2.3.
- **OTLP/log forwarder client:** `frontend/shared/packages/networking/useConnectivity.ts` probe sudah diandalkan — otel client tidak perlu bila worker server.

## Ringkasan Prioritas (Google: tampilkan tertinggi dulu)

| Prioritas | Celah | Layar | Dampak terbesar |
|---|---|---|---|
| **P0** | PIN client-only (P4) | Dapur | Klaim privasi tidak diverifikasi (audit P4 gagal) |
| **P1** | X-Api-Key shared — tidak ada RBAC, tidak ada proteksi rate limit per batch | Semua | Spam per batch tidak bisa dibedakan; server rate limit global (60/min per key) cukup menahan spam global tapi tidak spam per batch |
| **P1** | QR serah terima kosong — sopir bebas memilih batch | Sopir | Batch lifecycle vs lokasi fisik tidak terverifikasi |
| **P2** | Geolocation sopir tidak diambil (buta) | Sopir | ETA tidak bisa diverifikasi; klaim antar tidak teruji |
| **P2** | Storage quota tidak ada — IndexedDB penuh = crash diam-diam | Dapur/Sekolah/Sopir | Antrean hilang di tengah jalan |
| **P2** | Chunked upload tidak ada — foto 8MB di sinyal buruk gagal terus | Dapur | Upload gagal terus di sinyal buruk |

## Bukti Verifikasi

- **Code read:** `kitchen-qc/app/api_layar/security.py` (hash_password/verify_password, RateLimiter), `kitchen-qc/app/api.py:258-292` (middleware rate limit), `kitchen-qc/app/api.py:611-622` (signals POST), `kitchen-qc/app/config.py:105-106` (RATE_LIMIT), `frontend/*/src/App.tsx` — 0 referensi geolocation/leaflet/maplibre.
- **Server-side state machine:** `kitchen-qc/app/api_layar/batch.py` TRANSITIONS (dikirim→diterima→dihitung→dibalikkan; dibalikkan terminal) + `kitchen-qc/app/api.py:528 sm.check` → 409 invalid_transition bila invalid. **Backend sudah benar** — frontend tidak menampilkan error 409 dengan jelas (UX gap, bukan backend gap).
- **Server-side sinyal rate limit:** `kitchen-qc/app/api.py:610-622 create_signal` — global middleware 60/min per API-key (60 req/menit) tapi tidak ada per-batch/per-source; baru ditambahkan `sig_limiter = RateLimiter(limit_per_minute=2, window_s=30, redis_client=_lim_redis)` per batch+source untuk Track N (1 signal per 30 dtk per batch+source, 429 + Retry-After).
- **Limitation:** tidak ada test menjalankan server sinyal rate limit di sesi ini (butuh Postgres 5434 + backend aktif).
