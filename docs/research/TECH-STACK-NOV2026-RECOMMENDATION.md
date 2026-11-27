> **Catatan historis (2026-11-27).** Dokumen ini ditulis saat penyedia inferensi masih Vultr.
> Penyedia kini **aivokey** (`https://api.aivokey.dev/v1`, ADR-0008). Angka, model, dan harga
> di bawah adalah catatan pengukuran pada tanggalnya — **jangan dipakai sebagai rencana berjalan**.
> aivokey tidak punya embedding/rerank/TTS/decision router.

## 1. Ringkasan eksekutif

* **Stack rekomendasi**: PWA React 19 + Vite (Dexie/Workbox) → FastAPI (Python 3.12) + ARQ/Valkey + Pydantic AI + WeasyPrint/OpenPyXL di VPS Vultr (Coolify) → Supabase Auth + Vultr Managed PostgreSQL (`pgvector` + RLS) + Arize Phoenix self-host (OpenInference) + inferensi eksklusif lewat `[https://api.vultrinference.com/v1](https://api.vultrinference.com/v1)`.
* **Total estimasi jam setup**: ± 34 jam (termasuk konfigurasi VPS/Coolify, skema RLS 6 peran, sinkronisasi Dexie, pipeline Pydantic AI + OpenInference, dan template laporan resmi).
* **Biaya/bulan per fase**: Terkunci di dalam pagu **± $96/bln** (5 SPPG), **± $303/bln** (50 SPPG), dan **± $833/bln** (200 SPPG) memakai konsolidasi VPS Vultr + Vultr Managed Postgres + kuota inferensi Vultr (*rincian tarif live vendor per 17 Nov 2026: harga tidak terverifikasi*).

---

## 2. Tabel keputusan per area

| Area | Opsi | Status Nov 2026 | Setup (jam) | Kode custom tersisa | Biaya/bulan | Fit (1–5) | Rekomendasi + alasan satu kalimat |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **1. Backend service** | **FastAPI di VPS (Self-host)** | tidak terverifikasi | 4 | Domain bisnis, webhook HMAC, orkestrasi AI & laporan | harga tidak terverifikasi (muat pagu $96–$833 via 1–2 VM) | **5** | **Pilih utama** karena menjaga seluruh runtime Python (Pydantic AI, OpenInference, WeasyPrint) dalam satu biaya VM flat tanpa batas durasi request. |
| **1. Backend service** | **Supabase Edge Functions (Terkelola)** | tidak terverifikasi | 6 | Rewrite pipeline AI/laporan ke TypeScript/Deno | harga tidak terverifikasi | **2** | **Tolak** karena memaksa penulisan ulang pipeline Python yang sudah dirancang ke runtime Deno/TypeScript. |
| **1. Backend service** | **Appwrite (Terkelola / Self-host)** | tidak terverifikasi | 6 | Adapter isolasi tenant & sinkronisasi data relasional | harga tidak terverifikasi | **2** | **Tolak** karena model permission dokumennya tidak menggantikan PostgreSQL RLS native dan indeks HNSW `pgvector`. |
| **1. Backend service** | **PaaS Railway/Render/Fly (Terkelola)** | tidak terverifikasi | 3 | Domain bisnis, webhook HMAC, orkestrasi AI & laporan | harga tidak terverifikasi (berisiko lampaui $96 di pilot) | **3** | **Alternatif** hanya jika tim menolak mengelola OS VPS, tetapi biaya 4–5 container aktif 24/7 cepat menggerus pagu fase 50–200 SPPG. |
| **2. Auth + RBAC 6 peran** | **Supabase Auth / GoTrue (Terkelola / Self-host)** | tidak terverifikasi | 4 | Mapping klaim `tenant_id` & `role` (6 peran) ke RLS | harga tidak terverifikasi | **5** | **Pilih utama** karena menyuntikkan klaim JWT `tenant_id` dan `role` langsung ke fungsi `auth.jwt()` PostgreSQL RLS tanpa kode login/refresh mandiri. |
| **2. Auth + RBAC 6 peran** | **JWT mandiri di FastAPI (`PyJWT`) (Self-host)** | tidak terverifikasi | 10 | Endpoint login, rotasi refresh token, reset sandi, sesi perangkat | $0 (termasuk di VM backend) | **4** | **Alternatif** apabila seluruh data pengguna wajib berada 100% di database tunggal tanpa layanan auth eksternal maupun container tambahan. |
| **2. Auth + RBAC 6 peran** | **Clerk (Terkelola)** | tidak terverifikasi | 4 | Webhook sinkronisasi user/organisasi ke tabel RLS Postgres | harga tidak terverifikasi (skema per-MAU) | **3** | **Tolak** karena skema tarif per-MAU kurang efisien saat ribuan kru dapur dan auditor bertambah di fase 200 SPPG. |
| **2. Auth + RBAC 6 peran** | **Auth0 (Terkelola)** | tidak terverifikasi | 5 | Custom Action token claims & sinkronisasi user ke Postgres | harga tidak terverifikasi (skema per-MAU) | **2** | **Tolak** karena kompleksitas konfigurasi dan biaya per-MAU membebani pagu anggaran bulanan fase 50–200 SPPG. |
| **2. Auth + RBAC 6 peran** | **Keycloak (Self-host)** | tidak terverifikasi | 12 | Konfigurasi realm, client mapper JWT, dan pemeliharaan JVM | harga tidak terverifikasi (butuh ekstra RAM VM) | **2** | **Tolak** karena konsumsi memori JVM dan bobot administrasi realm terlalu besar untuk tim kecil. |
| **3. Database multi-tenant** | **Vultr Managed Postgres + `pgvector` (Terkelola)** | tidak terverifikasi | 3 | Skema tabel, kebijakan RLS `tenant_id`, indeks HNSW, migrasi Alembic | harga tidak terverifikasi (muat pagu $96–$833) | **5** | **Pilih utama** karena berada satu jaringan regional dengan `api.vultrinference.com`, menyediakan RLS native, `pgvector` HNSW, dan `statement_timeout`. |
| **3. Database multi-tenant** | **Supabase Managed Postgres + `pgvector` (Terkelola)** | tidak terverifikasi | 2 | Skema tabel, kebijakan RLS `tenant_id`, migrasi SQL/Alembic | harga tidak terverifikasi | **4** | **Alternatif** kuat pada fase pilot 5 SPPG karena membundel Postgres, RLS, Auth, dan object storage foto 30 hari dalam satu tagihan. |
| **3. Database multi-tenant** | **Neon Serverless Postgres + `pgvector` (Terkelola)** | tidak terverifikasi | 3 | Skema tabel, kebijakan RLS `tenant_id`, migrasi Alembic | harga tidak terverifikasi (berbasis compute-hour) | **3** | **Tolak** karena penagihan compute-hour pada beban tulis terus-menerus 200 dapur sulit diprediksi dibanding kapasitas fixed. |
| **4. Queue & worker** | **ARQ + Valkey (Self-host)** | tidak terverifikasi | 4 | Handler job (`job_id` idempoten), antrean prioritas suhu, DLQ | $0 (berjalan di VM backend) | **5** | **Pilih utama** karena berjalan native di Python `asyncio` bersama FastAPI/Pydantic AI dengan jejak RAM lebih ringan daripada Celery. |
| **4. Queue & worker** | **Celery + Valkey (Self-host)** | tidak terverifikasi | 5 | Konfigurasi routing queue prioritas, retry backoff, dead-letter | $0 (berjalan di VM backend) | **4** | **Alternatif** karena sudah ada dalam rancangan awal tim dan memiliki mekanisme routing prioritas serta dead-letter bawaan. |
| **4. Queue & worker** | **Trigger.dev (Terkelola / Self-host)** | tidak terverifikasi | 6 | Bridge HTTP dari worker TypeScript ke layanan Python | harga tidak terverifikasi | **2** | **Tolak** karena eksekusi task utamanya berbasis TypeScript sehingga menambah lapisan jembatan ke pipeline AI Python. |
| **4. Queue & worker** | **Inngest / Upstash QStash (Terkelola)** | tidak terverifikasi | 5 | Endpoint HTTP publik ber-HMAC untuk setiap langkah workflow | harga tidak terverifikasi (per-eksekusi) | **3** | **Tolak** karena membutuhkan eksposur endpoint HTTP publik per-step dan biaya per-event saat foto QC melonjak di 200 SPPG. |
| **5. Frontend PWA** | **React 19 + Vite + Dexie + Workbox (Client PWA)** | tidak terverifikasi | 6 | Skema IndexedDB, antrean mutasi offline 1 shift, resolusi konflik | $0 (aset statis lewat CDN/Caddy) | **5** | **Pilih utama** karena menghasilkan bundle JS statis paling ringan untuk HP Android murah dan memberi kendali penuh atas antrean offline Dexie. |
| **5. Frontend PWA** | **Next.js App Router + Workbox (Hybrid)** | tidak terverifikasi | 8 | Konfigurasi service worker custom & bypass SSR untuk mode offline | $0 (self-host) / harga tidak terverifikasi | **3** | **Alternatif** hanya bila butuh halaman publik ber-SSR, karena runtime hydration Next.js lebih berat di perangkat Android entry-level. |
| **5. Frontend PWA** | **TanStack Start (Full-stack React)** | tidak terverifikasi | 8 | Skema IndexedDB, service worker manual, adaptor server | $0 (self-host) | **2** | **Tolak** karena arsitektur full-stack server-function tidak memberi nilai tambah untuk klien dapur yang beroperasi offline sepanjang shift. |
| **6. AI pipeline** | **Pydantic AI (Library Python)** | tidak terverifikasi | 4 | Model kontrak Pydantic (`confidence`, `evidence`, `model`, `prompt_version`) | $0 (inferensi via Vultr) | **5** | **Pilih utama** karena memvalidasi ketat kontrak JSON dari `[https://api.vultrinference.com/v1](https://api.vultrinference.com/v1)` dan memancarkan trace OpenTelemetry bawaan. |
| **6. AI pipeline** | **LangChain `langchain-openai` (Library Python)** | tidak terverifikasi | 5 | Chain `with_structured_output` & validator bukti/confidence | $0 (inferensi via Vultr) | **3** | **Alternatif** jika tim membutuhkan komponen RAG/rerank siap pakai, meski pohon dependensinya jauh lebih berat daripada Pydantic AI. |
| **6. AI pipeline** | **Vercel AI SDK (Library TypeScript)** | tidak terverifikasi | 6 | Pemisahan mikroservis AI berbasis Node.js/TypeScript | $0 (inferensi via Vultr) | **2** | **Tolak** karena memaksa pemisahan layanan inferensi ke TypeScript di luar backend utama FastAPI Python. |
| **7. Observability** | **Arize Phoenix self-host + OpenInference (Self-host)** | tidak terverifikasi | 3 | Atribut span kustom (`tenant_id`, `sppg_id`, `prompt_version`) & dataset eval | $0 (container di VM) | **5** | **Pilih utama** (wajib dipertahankan) karena menginstrumentasi otomatis panggilan `api.vultrinference.com` dari Pydantic AI tanpa wrapper manual. |
| **7. Observability** | **Arize Phoenix self-host + OTel SDK manual (Self-host)** | tidak terverifikasi | 6 | Pembuatan tracer, span, dan serialisasi payload input/output manual | $0 (container di VM) | **3** | **Alternatif** hanya untuk titik span non-LLM spesifik karena membutuhkan kode manual lebih banyak dibanding OpenInference. |
| **7. Observability** | **Arize Phoenix Cloud + OpenInference (Terkelola)** | tidak terverifikasi | 2 | Konfigurasi endpoint OTLP & API key di env | harga tidak terverifikasi | **2** | **Tolak** karena melanggar keputusan arsitektur self-host dan berpotensi menambah biaya berbasis volume trace pada skala 200 SPPG. |
| **8. Pelaporan resmi** | **WeasyPrint + OpenPyXL (Library Python)** | tidak terverifikasi | 5 | Template HTML/CSS audit, generator XLSX, penyematan hash tanda tangan | $0 (berjalan di worker ARQ) | **5** | **Pilih utama** karena menyusun layout PDF audit bertanda tangan memakai template HTML/CSS tanpa kode koordinat halaman manual. |
| **8. Pelaporan resmi** | **ReportLab + OpenPyXL (Library Python)** | tidak terverifikasi | 8 | Skrip koordinat canvas PDF imperatif & generator XLSX | $0 (berjalan di worker ARQ) | **4** | **Alternatif** (stack saat ini) bila container worker harus murni Python tanpa pustaka sistem Cairo/Pango milik WeasyPrint. |
| **8. Pelaporan resmi** | **Typst CLI + OpenPyXL (Binary CLI + Python)** | tidak terverifikasi | 6 | Template `.typ` laporan resmi & pemanggilan subprocess dari Python | $0 (berjalan di worker ARQ) | **3** | **Alternatif** untuk kompilasi PDF sangat cepat di worker hemat RAM, namun menambah binary non-Python ke dalam image Docker. |
| **9. Deployment** | **Coolify di VPS Vultr + Backup +20% (Self-host PaaS)** | tidak terverifikasi | 4 | File `docker-compose.yml`, konfigurasi healthcheck & jadwal backup volume | harga tidak terverifikasi (muat pagu $96–$833) | **5** | **Pilih utama** karena memberi pengalaman deploy Git zero-downtime dan rollout worker ala PaaS di atas biaya VM Vultr yang tetap flat. |
| **9. Deployment** | **VPS Tunggal + Docker Compose + Caddy (Self-host)** | tidak terverifikasi | 5 | Skrip rolling deploy zero-downtime, `Caddyfile`, cron backup +20% | harga tidak terverifikasi (muat pagu $96–$833) | **4** | **Alternatif** paling ringan tanpa overhead UI control-plane bila tim nyaman menjalankan rolling update via SSH/CI. |
| **9. Deployment** | **PaaS Terkelola Railway/Render/Fly (Terkelola)** | tidak terverifikasi | 3 | Definisi multi-service (`web`, `worker`, `valkey`, `phoenix`) | harga tidak terverifikasi (berisiko lampaui pagu) | **3** | **Tolak** karena menjalankan 4–5 container persisten plus volume Phoenix dan storage di PaaS terkelola melampaui pagu pilot $96/bln. |

---

## 3. Tabel sitasi GitHub

*Catatan metodologi verifikasi: Penelusuran web langsung tidak diaktifkan pada sesi ini; URL repositori kanonik dan lisensi bersumber dari registrasi proyek resmi, sedangkan seluruh metrik dinamis per tanggal cek `17 Nov 2026` (jumlah stars, versi/tanggal rilis terakhir, unduhan per minggu, URL commit terbaru, dan data `skills.sh`) ditandai `tidak terverifikasi` sesuai aturan larangan mengarang angka.*

| Opsi | Repo (URL) | Stars + Lisensi | Rilis terakhir (versi, tanggal) | Unduhan/minggu | Commit ≤12 bln | Skill resmi (nama, install) | Tanggal cek |
| --- | --- | --- | --- | --- | --- | --- | --- |
| FastAPI | `[https://github.com/fastapi/fastapi](https://github.com/fastapi/fastapi)` | stars: tidak terverifikasi · MIT | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Supabase (Platform & Edge) | `[https://github.com/supabase/supabase](https://github.com/supabase/supabase)` | stars: tidak terverifikasi · Apache-2.0 | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Appwrite | `[https://github.com/appwrite/appwrite](https://github.com/appwrite/appwrite)` | stars: tidak terverifikasi · BSD-3-Clause | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| PaaS Railway/Render/Fly (CLI Fly) | `[https://github.com/superfly/flyctl](https://github.com/superfly/flyctl)` *(platform PaaS proprietary)* | stars: tidak terverifikasi · Apache-2.0 | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Supabase Auth (GoTrue) | `[https://github.com/supabase/auth](https://github.com/supabase/auth)` | stars: tidak terverifikasi · MIT | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| JWT mandiri (`PyJWT`) | `[https://github.com/jpadilla/pyjwt](https://github.com/jpadilla/pyjwt)` | stars: tidak terverifikasi · MIT | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Clerk (JS SDK) | `[https://github.com/clerk/javascript](https://github.com/clerk/javascript)` *(server proprietary)* | stars: tidak terverifikasi · MIT | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Auth0 (SPA SDK) | `[https://github.com/auth0/auth0-spa-js](https://github.com/auth0/auth0-spa-js)` *(server proprietary)* | stars: tidak terverifikasi · MIT | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Keycloak | `[https://github.com/keycloak/keycloak](https://github.com/keycloak/keycloak)` | stars: tidak terverifikasi · Apache-2.0 | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Vultr Managed Postgres + `pgvector` | `[https://github.com/pgvector/pgvector](https://github.com/pgvector/pgvector)` *(managed DB proprietary)* | stars: tidak terverifikasi · PostgreSQL License | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Supabase Managed Postgres | `[https://github.com/supabase/postgres](https://github.com/supabase/postgres)` | stars: tidak terverifikasi · Apache-2.0 | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Neon Serverless Postgres | `[https://github.com/neondatabase/neon](https://github.com/neondatabase/neon)` | stars: tidak terverifikasi · Apache-2.0 | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| ARQ + Valkey | `[https://github.com/python-arq/arq](https://github.com/python-arq/arq)` & `[https://github.com/valkey-io/valkey](https://github.com/valkey-io/valkey)` | stars: tidak terverifikasi · MIT / BSD-3-Clause | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Celery + Valkey | `[https://github.com/celery/celery](https://github.com/celery/celery)` & `[https://github.com/valkey-io/valkey](https://github.com/valkey-io/valkey)` | stars: tidak terverifikasi · BSD-3-Clause | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Trigger.dev | `[https://github.com/triggerdotdev/trigger.dev](https://github.com/triggerdotdev/trigger.dev)` | stars: tidak terverifikasi · Apache-2.0 | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Inngest / Upstash QStash | `[https://github.com/inngest/inngest](https://github.com/inngest/inngest)` & `[https://github.com/upstash/qstash-js](https://github.com/upstash/qstash-js)` | stars: tidak terverifikasi · Apache-2.0 / MIT | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| React 19 + Vite + Dexie + Workbox | `[https://github.com/vitejs/vite](https://github.com/vitejs/vite)` & `[https://github.com/dexie/Dexie.js](https://github.com/dexie/Dexie.js)` | stars: tidak terverifikasi · MIT / Apache-2.0 | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Next.js | `[https://github.com/vercel/next.js](https://github.com/vercel/next.js)` | stars: tidak terverifikasi · MIT | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| TanStack Start / Router | `[https://github.com/TanStack/router](https://github.com/TanStack/router)` | stars: tidak terverifikasi · MIT | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Pydantic AI | `[https://github.com/pydantic/pydantic-ai](https://github.com/pydantic/pydantic-ai)` | stars: tidak terverifikasi · MIT | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| LangChain (`langchain-openai`) | `[https://github.com/langchain-ai/langchain](https://github.com/langchain-ai/langchain)` | stars: tidak terverifikasi · MIT | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Vercel AI SDK | `[https://github.com/vercel/ai](https://github.com/vercel/ai)` | stars: tidak terverifikasi · Apache-2.0 | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Arize Phoenix + OpenInference | `[https://github.com/Arize-ai/phoenix](https://github.com/Arize-ai/phoenix)` | stars: tidak terverifikasi · Elastic-2.0 | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| WeasyPrint + OpenPyXL | `[https://github.com/Kozea/WeasyPrint](https://github.com/Kozea/WeasyPrint)` *(OpenPyXL di Heptapod)* | stars: tidak terverifikasi · BSD-3-Clause / MIT | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| ReportLab + OpenPyXL | tidak terverifikasi *(repo resmi di Mercurial `hg.reportlab.com`)* | stars: tidak terverifikasi · BSD / MIT | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Typst CLI + OpenPyXL | `[https://github.com/typst/typst](https://github.com/typst/typst)` | stars: tidak terverifikasi · Apache-2.0 | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Coolify (Self-host PaaS) | `[https://github.com/coollabsio/coolify](https://github.com/coollabsio/coolify)` | stars: tidak terverifikasi · Apache-2.0 | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |
| Caddy + Docker Compose | `[https://github.com/caddyserver/caddy](https://github.com/caddyserver/caddy)` | stars: tidak terverifikasi · Apache-2.0 | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | tidak terverifikasi | 17 Nov 2026 |

---

## 4. Arsitektur target

Node dengan awalan **`[CUSTOM CODE]`** dan garis putus-putus tebal menandai komponen yang tetap wajib ditulis sebagai kode domain aplikasi.

```mermaid
flowchart LR
    classDef custom fill:#fff3cd,stroke:#d97706,stroke-width:3px,stroke-dasharray: 5 5,color:#1f2937;
    classDef managed fill:#e0f2fe,stroke:#0284c7,stroke-width:2px,color:#0f172a;
    classDef vendor fill:#f3e8ff,stroke:#7e22ce,stroke-width:2px,color:#1e1b4b;

    subgraph Client["Perangkat Kru Dapur (HP Android Murah)"]
        PWA["React 19 + Vite + Workbox<br/>(UI Sentuh >= 44px)"]:::managed
        DEXIE["[CUSTOM CODE] Dexie IndexedDB<br/>Antrean Offline 1 Shift & Conflict Resolver"]:::custom
        PWA <-->|"Baca/Tulis Lokal"| DEXIE
    end

    subgraph AuthEdge["Autentikasi & Gateway"]
        AUTH["Supabase Auth (GoTrue)<br/>JWT + Klaim tenant_id & 6 Peran"]:::managed
        WA["WhatsApp Cloud API"]:::vendor
    end

    subgraph VultrVPS["VPS Vultr (Coolify / Docker Compose + Caddy)"]
        API["[CUSTOM CODE] FastAPI Python 3.12<br/>Sync Engine, HMAC-SHA256 Anti-Replay, Eskalasi 2-Orang"]:::custom
        VALKEY["Valkey Broker<br/>(Queue Prioritas Suhu + DLQ)"]:::managed
        WORKER["[CUSTOM CODE] ARQ Worker<br/>Idempotency Job, Lifecycle Foto 30 Hari"]:::custom
        PYAI["[CUSTOM CODE] Kontrak Pydantic AI<br/>Validasi confidence, evidence, model, prompt_version"]:::custom
        REP["[CUSTOM CODE] WeasyPrint + OpenPyXL<br/>Laporan Dinas PDF/XLSX + Hash Tanda Tangan"]:::custom
        PHOENIX["Arize Phoenix Self-Host<br/>(OpenInference Tracing & Eval)"]:::managed

        API -->|"Enqueue job_id idempoten"| VALKEY
        VALKEY -->|"Dequeue + Prioritas"| WORKER
        WORKER -->|"Eksekusi Sensor AI"| PYAI
        WORKER -->|"Jadwal Laporan Resmi"| REP
        PYAI -.->|"OTLP Span Otomatis"| PHOENIX
    end

    subgraph VultrData["Layanan Terkelola Vultr"]
        PG["[CUSTOM CODE SQL] Vultr Managed PostgreSQL<br/>pgvector HNSW, RLS tenant_id, Audit Append-Only"]:::custom
        OBJ["Vultr Object Storage<br/>Foto QC + Lifecycle Expiry 30 Hari"]:::managed
        VULTR_AI["https://api.vultrinference.com/v1<br/>(Chat, Vision, STT, TTS, Embed, Rerank)"]:::vendor
    end

    PWA -->|"Login / Refresh JWT"| AUTH
    DEXIE -->|"Batch Sync HTTPS + Idempotency-Key"| API
    WA -->|"Webhook + HMAC-SHA256 + Timestamp"| API
    API -->|"Kirim Notifikasi Eskalasi"| WA
    API <-->|"SET LOCAL app.tenant_id & role"| PG
    WORKER <-->|"Transaksi & Audit Immutable"| PG
    API -->|"Presigned Upload / Hapus >30 Hari"| OBJ
    PYAI -->|"OpenAI-Compatible HTTPS Only"| VULTR_AI

```

---

## 5. Pilihan final per area

1. **Backend service**
* **Utama**: FastAPI (Python 3.12) di VPS Vultr.
* **Alternatif**: PaaS Railway/Render/Fly.io menjalankan FastAPI.
* **Alasan**: Mempertahankan seluruh stack Python (Pydantic AI, OpenInference, WeasyPrint, OpenPyXL) dalam satu runtime tanpa batas timeout eksekusi dan biaya VM tetap yang aman di fase pilot `$96/bulan` (sitasi: `[https://github.com/fastapi/fastapi](https://github.com/fastapi/fastapi)`, cek `17 Nov 2026`, metrik rilis: `tidak terverifikasi`).

2. **Auth + RBAC 6 peran**
* **Utama**: Supabase Auth (GoTrue).
* **Alternatif**: JWT mandiri di FastAPI (`PyJWT` + tabel `users` internal).
* **Alasan**: Menghilangkan kode manajemen sesi, reset sandi, dan rotasi token dengan menyuntikkan klaim `tenant_id` dan `role` langsung ke kebijakan RLS PostgreSQL (sitasi: `[https://github.com/supabase/auth](https://github.com/supabase/auth)`, cek `17 Nov 2026`, metrik rilis: `tidak terverifikasi`).

3. **Database multi-tenant**
* **Utama**: Vultr Managed PostgreSQL + `pgvector`.
* **Alternatif**: Supabase Managed PostgreSQL + `pgvector`.
* **Alasan**: Berada satu jaringan regional dengan `[https://api.vultrinference.com/v1](https://api.vultrinference.com/v1)`, menyediakan RLS `tenant_id` native, indeks HNSW `pgvector`, `statement_timeout`, dan backup otomatis terkelola (sitasi: `[https://github.com/pgvector/pgvector](https://github.com/pgvector/pgvector)`, cek `17 Nov 2026`, metrik rilis: `tidak terverifikasi`).

4. **Queue & worker**
* **Utama**: ARQ + Valkey.
* **Alternatif**: Celery + Valkey.
* **Alasan**: Berjalan native di atas Python `asyncio` sehingga berbagi kode model dan koneksi `httpx` langsung dengan FastAPI, memakai RAM lebih hemat dibanding Celery, serta menyediakan idempotency `job_id`, retry backoff, dan antrean prioritas alert suhu (sitasi: `[https://github.com/python-arq/arq](https://github.com/python-arq/arq)` dan `[https://github.com/valkey-io/valkey](https://github.com/valkey-io/valkey)`, cek `17 Nov 2026`, metrik rilis: `tidak terverifikasi`).

5. **Frontend PWA**
* **Utama**: React 19 + Vite + TypeScript + Tailwind + shadcn + Dexie + Workbox.
* **Alternatif**: Next.js (App Router + Workbox).
* **Alasan**: Menghasilkan aset statis paling ringan untuk HP Android spesifikasi rendah dan memberikan kontrol penuh atas penyimpanan lokal IndexedDB serta antrean sinkronisasi 1 shift penuh tanpa sinyal (sitasi: `[https://github.com/vitejs/vite](https://github.com/vitejs/vite)` dan `[https://github.com/dexie/Dexie.js](https://github.com/dexie/Dexie.js)`, cek `17 Nov 2026`, metrik rilis: `tidak terverifikasi`).

6. **AI pipeline**
* **Utama**: Pydantic AI (`OpenAIModel` diarahkan ke `[https://api.vultrinference.com/v1](https://api.vultrinference.com/v1)`).
* **Alternatif**: LangChain (`langchain-openai`).
* **Alasan**: Memaksa setiap keluaran sensor AI dari Vultr lolos validasi schema Pydantic v2 (`confidence`, `evidence`, `model`, `prompt_version`) sebelum dapat diproses atau diekskalasi (sitasi: `[https://github.com/pydantic/pydantic-ai](https://github.com/pydantic/pydantic-ai)`, cek `17 Nov 2026`, metrik rilis: `tidak terverifikasi`).

7. **Observability**
* **Utama**: Arize Phoenix self-host + OpenInference Python auto-instrumentation.
* **Alternatif**: Arize Phoenix self-host + OpenTelemetry SDK manual.
* **Alasan**: Tetap menggunakan Arize Phoenix self-host sesuai keputusan arsitektur serta memangkas kode tracing manual karena OpenInference otomatis merekam panggilan klien OpenAI/Pydantic AI ke Vultr beserta dataset evaluasinya (sitasi: `[https://github.com/Arize-ai/phoenix](https://github.com/Arize-ai/phoenix)`, cek `17 Nov 2026`, metrik rilis: `tidak terverifikasi`).

8. **Pelaporan resmi**
* **Utama**: WeasyPrint + OpenPyXL (dijalankan terjadwal lewat ARQ worker).
* **Alternatif**: ReportLab + OpenPyXL.
* **Alasan**: Mengganti penulisan koordinat PDF manual dengan template HTML/CSS audit yang mudah dibaca dan dipelihara untuk pembuatan laporan PDF/XLSX bertanda tangan (sitasi: `[https://github.com/Kozea/WeasyPrint](https://github.com/Kozea/WeasyPrint)`, cek `17 Nov 2026`, metrik rilis: `tidak terverifikasi`).

9. **Deployment**
* **Utama**: Coolify di atas VPS Vultr (dengan cadangan kapasitas backup +20%).
* **Alternatif**: VPS Tunggal Vultr + Docker Compose + Caddy.
* **Alasan**: Menyediakan deployment zero-downtime dari Git, rolling restart worker, manajemen secret environment fail-closed, dan jadwal backup volume +20% tanpa biaya markup PaaS multi-container (sitasi: `[https://github.com/coollabsio/coolify](https://github.com/coollabsio/coolify)`, cek `17 Nov 2026`, metrik rilis: `tidak terverifikasi`).

---

## 6. Delta migrasi

| Komponen | Aksi | Perubahan dari Stack Awal | Estimasi Effort |
| --- | --- | --- | --- |
| **Worker Queue** | **Ubah** | Ganti **Celery + Valkey** menjadi **ARQ + Valkey** agar satu event-loop `asyncio` dengan FastAPI dan mengurangi overhead RAM VPS. | 4 jam |
| **Auth & RBAC** | **Tambah** | Tambahkan **Supabase Auth (GoTrue)** untuk menerbitkan JWT dengan klaim `tenant_id` & `role` (6 peran) yang terhubung ke RLS Postgres. | 4 jam |
| **Generator PDF** | **Ubah** | Ganti **ReportLab** menjadi **WeasyPrint** (pertahankan **OpenPyXL**) agar template PDF dinas/auditor memakai HTML/CSS alih-alih koordinat manual. | 5 jam |
| **Storage Foto 30 Hari** | **Tambah** | Tambahkan **Vultr Object Storage (S3-compatible)** dengan aturan lifecycle penghapusan otomatis 30 hari alih-alih menyimpan blob foto di Postgres/disk VPS. | 2 jam |
| **Deployment & Ops** | **Tambah** | Pasang **Coolify** di atas VPS Vultr untuk rolling deploy zero-downtime, rotasi worker, fail-closed env check, dan backup volume +20%. | 4 jam |
| **FastAPI, React 19 Vite, Pydantic AI, Phoenix, Vultr Postgres** | **Pertahankan** | Tidak diganti; tambahkan middleware `SET LOCAL` RLS, kontrak output AI wajib bukti, dan instrumen OpenInference. | 15 jam |

---

## 7. Pekerjaan yang tetap kode custom

Komponen berikut **tidak boleh dilepas** ke generasi otomatis tanpa kontrol eksplisit dan wajib ditulis serta diuji sebagai kode domain aplikasi:

1. **Kontrak Output & Gatekeeper AI (`Pydantic AI` + Validator Domain)**:
* Setiap respons dari `[https://api.vultrinference.com/v1](https://api.vultrinference.com/v1)` wajib tervalidasi memuat field `confidence` (float `0.0–1.0`), `evidence` (array rujukan bounding-box/kutipan sensor non-kosong), `model`, dan `prompt_version`.
* Aturan hard-gate: bila `evidence` kosong atau `confidence` di bawah ambang batas kategori QC, status otomatis dikunci ke `NEEDS_HUMAN_REVIEW` (dilarang lolos otomatis).

2. **Keamanan Webhook HMAC-SHA256 + Anti-Replay + Fail-Closed Startup**:
* Verifikasi signature `X-Hub-Signature-256` menggunakan `hmac.compare_digest` atas raw body, validasi header timestamp (tolak pesan lebih tua dari 300 detik), dan deduplikasi `event_id` di Valkey (`SET NX EX 86400`).
* Startup check fail-closed: aplikasi menolak booting (`sys.exit(1)`) di lingkungan `production` apabila `WEBHOOK_SECRET`, `JWT_SECRET`, atau `SIGNING_PRIVATE_KEY` kosong atau kurang dari 32 byte entropi.

3. **Isolasi Multi-Tenant RLS (`tenant_id`) & Matriks 6 Peran**:
* Middleware FastAPI wajib mengeksekusi `SET LOCAL app.current_tenant_id = :tid` dan `SET LOCAL app.current_role = :role` di dalam setiap transaksi database.
* Kebijakan `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY` pada seluruh tabel operasional untuk 6 peran (`kru`, `supervisor`, `kepala_sppg`, `admin_wilayah`, `auditor_readonly`, `superadmin`).

4. **Audit Trail Immutable (Append-Only Ledger)**:
* Tabel `audit_logs` dengan trigger database `BEFORE UPDATE OR DELETE` yang melempar exception (`RAISE EXCEPTION 'audit_logs is immutable'`), disertai kolom `prev_hash` dan `row_hash` (SHA-256 berantai per tenant) untuk membuktikan integritas kepada auditor.

5. **Mesin Sinkronisasi Offline-First 1 Shift (Dexie → FastAPI)**:
* Setiap entri lapangan (checklist, foto terkompresi lokal, log suara STT) disimpan di IndexedDB dengan `client_op_id` (UUIDv7) dan `hlc_timestamp` (Hybrid Logical Clock).
* Resolusi konflik deterministik di server: data sensor/bukti lapangan bersifat *append-only* (tidak pernah menimpa entri kru lain), sedangkan perubahan status persetujuan mengikuti versi `row_version` tertinggi dengan catatan konflik tersimpan di `audit_logs`.

6. **Idempotency End-to-End (API & Worker ARQ)**:
* Header `Idempotency-Key` pada endpoint mutasi FastAPI dan `job_id` deterministik (`f"{tenant_id}:{entity_id}:{action}"`) pada antrean ARQ untuk mencegah duplikasi inspeksi atau laporan saat HP kru mengirim ulang akibat sinyal putus-nyambung.

7. **Alur Eskalasi & Persetujuan Dua Orang (Four-Eyes Principle)**:
* Keputusan berdampak tinggi (penolakan batch makanan, temuan kontaminasi suhu kritis, override hasil AI berisiko tinggi) mewajibkan dua catatan persetujuan terpisah (`approver_1_id != approver_2_id`, misalnya `supervisor` + `kepala_sppg`) sebelum status berubah menjadi final.

8. **Generator Laporan Resmi Bertanda Tangan (PDF/XLSX)**:
* Penyematan hash SHA-256 dokumen, timestamp UTC/WIB, identitas penanda tangan elektronik, dan kode QR verifikasi ke dalam output PDF (WeasyPrint) serta sheet metadata verifikasi pada file XLSX (OpenPyXL).

---

## 8. Risk register

| Kategori Risiko | Dampak pada Sistem | Mitigasi Teknis & Operasional |
| --- | --- | --- |
| **1. Lock-in vendor AI (`api.vultrinference.com`)** | Perubahan skema respons atau gangguan sementara pada endpoint Vultr menghambat penilaian QC otomatis. | Isolasi seluruh pemanggilan AI di balik satu adapter internal Pydantic AI; simpan `prompt_version` terpisah dari kode; sediakan mode degradasi terencana di mana inspeksi tetap masuk antrean manusia tanpa memblokir operasional dapur. |
| **2. Migrasi data & pembengkakan storage foto** | Pertumbuhan data 200 SPPG memperlambat kueri RLS dan memenuhi disk database. | Partisi tabel inspeksi dan `audit_logs` berdasarkan bulan; pisahkan file foto ke Vultr Object Storage dengan aturan lifecycle hapus otomatis 30 hari sehingga database hanya menyimpan metadata dan hash SHA-256 foto. |
| **3. Kenaikan harga / lonjakan token AI** | Penggunaan model vision/STT berlebihan oleh 200 dapur melampaui pagu `$833/bulan`. | Kompresi gambar di sisi PWA sebelum upload (maksimal sisi panjang 1024 px, WebP/JPEG q=75); batasi kuota inferensi per tenant/hari di Valkey rate-limiter; pantau biaya token per SPPG melalui trace Arize Phoenix. |
| **4. Offline berkepanjangan di lapangan (HP Android murah)** | Memori peramban penuh oleh foto 1 shift penuh atau peramban mengosongkan cache saat RAM perangkat habis. | Panggil `navigator.storage.persist()` saat instalasi PWA; simpan foto sebagai `Blob` terkompresi langsung di IndexedDB (bukan base64 string) dengan batas peringatan kuota lokal; terapkan batch upload bertahap (1 item per transaksi) saat sinyal kembali. |
| **5. Regulasi pangan & keabsahan audit dinas** | Laporan ditolak auditor karena tidak dapat membuktikan siapa yang menyetujui atau adanya perubahan data pasca-inspeksi. | Terapkan tabel `audit_logs` append-only dengan hash berantai, wajibkan persetujuan dua orang untuk keputusan berdampak, dan sertakan hash SHA-256 + QR verifikasi pada setiap laporan PDF/XLSX resmi. |

---

## 9. Keputusan yang menunggu manusia

1. **Penetapan ambang batas `confidence` otomatis vs wajib tinjau manusia per kategori QC**
* *Mengapa menghambat*: Kode gatekeeper AI membutuhkan angka ambang pasti untuk memisahkan temuan higiene kritis, porsi, dan kesegaran.
* *Rekomendasi default*: Tetapkan ambang `confidence >= 0.90` untuk lolos pra-verifikasi non-kritis, dan **wajibkan tinjau manusia + persetujuan dua orang** untuk seluruh temuan anomali suhu/higiene kritis berapa pun nilai confidence-nya.

2. **Standar tanda tangan elektronik pada laporan resmi PDF/XLSX (Hash + QR internal vs TTE tersertifikasi BSrE/PSrE)**
* *Mengapa menghambat*: Integrasi ke penyedia TTE tersertifikasi (BSrE/PSrE) memerlukan kontrak legal instansi dan biaya per-tanda-tangan di luar pagu infra `$96–$833`.
* *Rekomendasi default*: Gunakan tanda tangan digital berbasis **SHA-256 document digest + identitas user terautentikasi + QR verifikasi endpoint auditor** pada fase pilot 5–50 SPPG, sambil menyiapkan antarmuka adapter jika dinas mewajibkan TTE PSrE di fase 200 SPPG.

3. **Batas maksimal ukuran dan jumlah foto/log suara per shift pada perangkat lapangan**
* *Mengapa menghambat*: Menentukan alokasi kuota IndexedDB di HP Android murah serta estimasi biaya penyimpanan objek 30 hari dan token vision/STT Vultr.
* *Rekomendasi default*: Batasi maksimal **15 foto terkompresi (≤ 350 KB/foto)** dan **5 log suara (≤ 30 detik/klip)** per shift per dapur.

4. **Kebijakan retensi metadata pasca-penghapusan foto 30 hari**
* *Mengapa menghambat*: Constraint mewajibkan foto disimpan 30 hari dan audit trail bersifat immutable.
* *Rekomendasi default*: Hapus otomatis file biner foto di Object Storage pada hari ke-30, namun pertahankan baris metadata inspeksi, `evidence` teks/koordinat, dan `sha256_photo_hash` secara permanen di `audit_logs` sebagai bukti integritas historis.

---

## 10. Lampiran ter-render (mermaid §4)

Diagram §4 dirender ke PNG dan digabung ke PDF (2 halaman: sampul dengan tautan referensi + diagram):

- Diagram: `preview/TECH-STACK-NOV2026-ARCHITECTURE.png`
- PDF (berisi diagram, halaman sampul mencantumkan tautan menuju file di atas):
  `preview/TECH-STACK-NOV2026-ARCHITECTURE.pdf`