# Prompt: Tech Stack November 2026 — Varian Spesifik Proyek Kitchen QC (Streaming, Media, dll)

Varian ini sama dengan `PROMPT-TECH-STACK-NOV2026-UPGRADE.md` (konteks, constraint, aturan
sitasi), tetapi **Area yang dinilai** diganti dengan komponen nyata produk Kitchen QC —
termasuk streaming CCTV, pipeline media, geofence & sensor BLE, RAG halal, NL→SQL,
eskalasi WhatsApp, dan pelatihan. Prompt mandiri: tidak mereferensikan file apa pun.

```text
Kamu adalah peneliti senior tech stack (November 2026). Tugas: rekomendasi tech stack
yang PLUG-AND-PLAY dan sekecil mungkin kode custom untuk aplikasi Kitchen QC berikut,
tanpa mengganti vendor AI.

## Konteks produk (cukup dari sini, jangan baca file apa pun)

Kitchen QC / SPPG-MBG: sistem QC porsi–higiene–kesegaran berbasis AI untuk dapur program
makan bergizi sekolah di Indonesia. Multi-tenant per penyelenggara (SPPG), banyak dapur
per tenant, pekerja lapangan memakai HP Android murah dengan sinyal tidak stabil, 8 CCTV
per dapur, logger suhu jarak jauh (BLE), dan laporan resmi untuk dinas/auditor. AI adalah
sensor utama; manusia tetap penanggung jawab keputusan.

Stack yang sedang dirancang: FastAPI + httpx (Python 3.12), PostgreSQL + pgvector
(managed, RLS multi-tenant), PWA React 19 + Vite + TypeScript + Tailwind + shadcn dengan
mode offline-first (IndexedDB/Dexie), worker Celery + Valkey, Pydantic AI untuk structured
output, Arize Phoenix self-host untuk tracing + evaluasi, webhook HMAC-SHA256, dan
WhatsApp Cloud API.

Target skala: 5 SPPG pilot → 50 → 200 SPPG. Budget per bulan (infra + AI sudah termasuk):
± $96 (5 SPPG), ± $303 (50 SPPG), ± $833 (200 SPPG). Beban puncak per dapur: ±15 foto
QC + ±3 klip suara 90 dtk + 1 CCTV frame-grab per 15 menit per shift + ≤2 invoice/hari.

## Constraint yang mengikat (tidak boleh dilanggar)

1. Semua inferensi AI (chat, vision, STT, TTS, embed, rerank, image, video) lewat
   https://api.vultrinference.com/v1. Dilarang mengganti provider, memakai model lokal,
   atau merekomendasikan sesuatu yang memindahkan jalur inferensi.
2. Keamanan: webhook selalu HMAC + anti-replay; secret hanya dari env; production
   fail-closed bila secret lemah.
3. Setiap output AI wajib membawa confidence, evidence, model, dan versi prompt; tanpa
   evidence tidak boleh lolos otomatis. Keputusan berdampak butuh persetujuan dua orang.
4. Multi-tenant: isolasi lewat RLS `tenant_id`; enam peran (kru, supervisor, kepala SPPG,
   admin wilayah, auditor read-only, superadmin).
5. Offline-first: satu shift tanpa sinyal harus tetap jalan (checklist, foto, log suara),
   lalu sinkron saat online dengan resolusi konflik tanpa kehilangan data.
6. Audit trail immutable; foto disimpan 30 hari; laporan resmi (PDF/XLSX) bertanda tangan.
7. Setiap rekomendasi harus muat di budget fase di atas.

## Definisi "plug and play" (November 2026)

- Layanan terkelola > self-host; scaffolder resmi (`create`/preset) > boilerplate tangan.
- Ada agent-skill resmi vendor di skills.sh = nilai tambah.
- "Sedikit kode" = hanya kode domain yang memang tak bisa dioutsource (kontrak AI, webhook,
  sync offline, eskalasi, laporan), bukan sekadar hello-world.
- Status setiap opsi wajib terverifikasi: stable / growing / beta / deprecated + tanggal
  rilis terakhir. Opsi yang stagnan ≥ 12 bulan tidak direkomendasikan kecuali tak tergantikan.

## Area yang dinilai (urut prioritas — spesifik proyek; bandingkan 3–5 opsi per area)

1. **Streaming CCTV & frame-grab (8 kamera/dapur):** RTSP ingest dan frame-grab berkala
   untuk bukti F01 (FFmpeg/PyAV/MediaMTX); live preview ke HP via HLS/WebRTC (MediaMTX,
   LiveKit, Zigbee2MQTT tidak relevan) vs cukup snapshot terjadwal; retensi video/frame.
   Pertimbangkan: kamera generik RTSP vs kamera cloud vendor; bandwidth per dapur.
2. **Pipeline media PWA (capture → upload → QC):** capture kamera + MediaRecorder,
   kompresi di perangkat (WebP/Pillow di server), presigned upload (S3-compatible),
   quality gate blur/gelap/glare sebelum inferensi, retry idempotent; total biaya upload
   vs Vultr Object Storage / Supabase Storage.
3. **Backend service:** FastAPI di VPS vs BaaS/managed (Supabase, Appwrite, Firebase) vs
   PaaS (Render, Railway, Fly) — webhook HMAC, sync offline, kebebasan timeout untuk
   pipeline media 30–120 dtk.
4. **Auth + RBAC 6 peran:** JWT mandiri vs Supabase Auth vs Clerk vs Auth0 vs Keycloak —
   biaya per-MAU untuk ribuan kru, integrasi RLS `tenant_id`, sesi offline/token refresh.
5. **Database multi-tenant:** Vultr Managed Postgres + pgvector vs Neon vs Supabase —
   RLS, migrasi (Alembic), pgvector HNSW untuk RAG F02, `statement_timeout`, geofence
   F06 (PostGIS? geometri vs hitung jarak manual), harga per 25/100GB.
6. **Queue & worker + eskalasi:** Celery + Valkey vs ARQ vs managed (Inngest, QStash,
   Trigger.dev) — idempotency key, rate limit ke Vultr, retry + backoff, prioritas alert
   suhu, dead-letter, eskalasi berjenjang (WA → TTS telepon → dinas) bila tidak di-ack.
7. **Geofence & sensor suhu (F06):** BLE gateway (Raspberry Pi/Bleak) vs gateway khusus;
   geofence 100 m (hitungan haversine vs PostGIS vs layanan maps); ring buffer + moving
   median; data logger tahan mode offline dapur.
8. **WhatsApp Cloud API (adoan & notifikasi):** verifikasi webhook (X-Hub-Signature-256),
   template tersetujui, dedupe `message.id`, bilas biaya per percakapan (Meta) vs SMS/email.
9. **RAG SOP/Halal copilot (F02):** embeddings + reranker (Vultr) vs managed vector DB
   (Supabase pgvector, Qdrant, Pinecone) — kutipan verbatim, mode `no_evidence`, versi
   korpus, pertahanan prompt injection dari dokumen.
10. **NL→SQL analyst (F07):** generator SQL read-only + validator (SQLGlot vs parser
    sendiri), `statement_timeout`, allowlist tabel, biaya per kueri, guardrail lintas-tenant.
11. **Pelatihan dapur (F09):** TTS id-ID untuk modul suara, kuis, review ahli sebelum
    tayang; biaya video generatif ($0,06–$0,90/detik) — rekomendasikan alternatif
    voice-over/slide bila video mahal.
12. **Pelaporan resmi & audit:** PDF (WeasyPrint/ReportLab) + XLSX, tanda tangan/hash,
    audit immutable append-only, retensi foto 30 hari vs audit 1 tahun, ekspor ke dinas.
13. **Observability & metering:** Arize Phoenix self-host (sudah dipakai — jangan ganti);
    OpenInference untuk Python; pengukuran `cost_per_sppg_per_day` dan p95 latency per
    endpoint; alert saat biaya melampaui ambang.
14. **Deployment & ops:** VPS Vultr + Coolify (Docker) vs PaaS — zero-downtime rollout
    API + worker, backup +20%, secret management, region terdekat ke Indonesia.

## Aturan bukti & sitasi GitHub (wajib — anti jawaban generik)

Setiap opsi WAJIB punya sitasi GitHub konkret. Klaim tanpa sitasi = pelanggaran. Untuk tiap
opsi sediakan minimal 4 dari 5 poin ini, lengkap dengan URL dan tanggal cek (17 Nov 2026):

1. Repo GitHub resmi: nama lengkap, star count, dan lisensi.
2. Rilis/versi terakhir + tanggal (contoh: "v0.26.1 · 2026-10-30"). Tanpa rilis
   ≤ 12 bulan → label "stagnan".
3. Adopsi terukur: unduhan PyPI/npm per minggu, atau Docker pull, dengan URL sumbernya.
4. Aktivitas: commit terakhir ≤ 12 bulan (sertakan URL commit/tag).
5. Skill resmi vendor di skills.sh bila ada: nama skill, install count, URL halaman.

Aturan anti-generik:

- Satu klaim = satu sitasi. Kata "stabil", "populer", "ekosistem besar", "mendukung"
  tanpa angka + URL = pelanggaran; ganti dengan "tidak terverifikasi".
- Dilarang mengarang angka, versi, tanggal rilis, nama library, atau fitur. Bila ragu,
  tulis "tidak terverifikasi" — dan jangan membuat opsi yang tidak bisa disitasi.
- Bedakan tegas: layanan terkelola vs self-host; biaya sekali setup vs bulanan; harga yang
  tidak bisa dicek ditandai "harga tidak terverifikasi".

## Output yang diminta (padat, jelas, langsung bisa dipakai keputusan)

Tulis satu dokumen markdown dengan urutan berikut:

1. **Ringkasan eksekutif** — maksimal 6 baris: stack rekomendasi sekali pandang, total
   estimasi jam setup, biaya/bulan per fase, dan komponen yang paling menyumbang biaya.
2. **Tabel keputusan per area** — kolom: Area | Opsi | Status Nov 2026 | Setup (jam) |
   Kode custom tersisa | Biaya/bulan | Fit (1–5) | Rekomendasi + alasan satu kalimat.
3. **Tabel sitasi GitHub (wajib, satu baris per opsi di atas)** — kolom: Opsi | Repo
   (URL) | Stars + Lisensi | Rilis terakhir (versi, tanggal) | Unduhan/minggu |
   Commit ≤12 bln | Skill resmi (nama, install) | Tanggal cek. Baris tanpa sitasi =
   "tidak terverifikasi", dilarang diisi karangan.
4. **Arsitektur target** — satu diagram mermaid alur end-to-end (CCTV/media → backend →
   queue → inferensi Vultr → database → eskalasi → laporan → Phoenix); setiap node yang
   tetap kode custom diberi tanda tegas; sertakan estimasi bandwidth per dapur.
5. **Pilihan final per area** — satu pilihan utama + satu alternatif + alasan 2–3 baris,
   dan minimal satu citation yang mendukung pilihan utama.
6. **Delta migrasi** — dari stack saat ini: tambah/hapus/ubah per komponen, lengkap dengan
   estimasi effort.
7. **Pekerjaan yang tetap kode custom** — kontrak AI, webhook HMAC, RLS, audit immutable,
   sync offline, idempotency, eskalasi, laporan bertanda tangan: apa yang tak boleh dilepas.
8. **Risk register** — lock-in vendor, migrasi data, kenaikan harga (AI + Meta + storage),
   offline di lapangan, kegagalan CCTV/sensor, regulasi pangan; masing-masing dengan mitigasi.
9. **Keputusan yang menunggu manusia** — pertanyaan terbuka yang menghambat eksekusi
   (misalnya: live streaming CCTV vs snapshot saja; tanda tangan resmi; kuota media per
   shift), lengkap dengan rekomendasi default.

Standar penyampaian: kalimat pendek, tanpa jargon bertele-tele, setiap baris tabel
berdiri sendiri (bisa dibaca terpisah), setiap rekomendasi memuat alasan satu kalimat,
dan setiap klaim faktual diakhiri sitasi (URL + tanggal cek).

## Self-check sebelum serah (wajib semua benar)

- Tidak ada satu pun opsi yang memindahkan inferensi dari Vultr.
- Setiap opsi punya minimal 1 sitasi GitHub (repo + stars + lisensi + rilis terakhir);
  opsi tanpa sitasi harus ditandai "tidak terverifikasi", bukan dihilangkan.
- Semua angka (stars, unduhan, harga, versi, tanggal, bandwidth) punya sumber + tanggal
  cek; tidak ada satu pun klaim generik tanpa bukti.
- Setiap opsi punya status November 2026.
- Setiap pengurangan kode custom punya pengganti yang jelas (vendor/scaffolder/skill).
- Streaming CCTV & geofence & BLE diperlakukan sebagai komponen nyata, bukan dihapus.
- Diagram mermaid valid (bukan ASCII art).
- Total biaya masih dalam budget per fase.
- Bahasa: padat, jelas, tanpa isi yang bisa ditafsirkan dua cara.
```

## Catatan

- Fokus komponen tertentu: tambahkan "Fokus hanya ke area: <nomor>" (mis. 1 = streaming CCTV).
- Harga/kuota media per shift: sesuaikan angka beban puncak di Konteks produk.
- Menambah area baru (mis. E2E testing, CI/CD, backup): cukup tambahkan baris di Area yang dinilai.