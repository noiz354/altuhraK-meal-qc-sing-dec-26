# Prompt: Tech Stack "Plug & Play" November 2026 untuk Kitchen QC (Mandiri)

Prompt ini **berdiri sendiri** — tidak mereferensikan file, spec, atau path repo apa pun.
Semua konteks yang dibutuhkan sudah tertanam di dalam blok. Salin bagian dalam blok kode.

```text
Kamu adalah peneliti senior tech stack (November 2026). Tugas: rekomendasi tech stack
yang PLUG-AND-PLAY dan sekecil mungkin kode custom untuk aplikasi berikut, tanpa mengganti
vendor AI.

## Konteks produk (cukup dari sini, jangan baca file apa pun)

Kitchen QC / SPPG-MBG: sistem QC porsi–higiene–kesegaran berbasis AI untuk dapur program
makan bergizi sekolah di Indonesia. Multi-tenant per penyelenggara (SPPG), banyak dapur
per tenant, pekerja lapangan memakai HP Android murah dengan sinyal tidak stabil, dan
laporan resmi untuk dinas/auditor. AI adalah sensor utama; manusia tetap penanggung jawab
keputusan.

Stack yang sedang dirancang: FastAPI + httpx (Python 3.12), PostgreSQL + pgvector
(managed, RLS multi-tenant), PWA React 19 + Vite + TypeScript + Tailwind + shadcn dengan
mode offline-first (IndexedDB/Dexie), worker Celery + Valkey, Pydantic AI untuk structured
output, Arize Phoenix self-host untuk tracing + evaluasi, webhook HMAC-SHA256, dan
WhatsApp Cloud API.

Target skala: 5 SPPG pilot → 50 → 200 SPPG. Budget per bulan (infra + AI sudah termasuk):
± $96 (5 SPPG), ± $303 (50 SPPG), ± $833 (200 SPPG).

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

## Area yang dinilai (urut prioritas) — bandingkan 3–5 opsi per area

1. Backend service: FastAPI di VPS vs BaaS/managed (Supabase, Appwrite, Firebase) vs PaaS
   (Render, Railway, Fly).
2. Auth + RBAC 6 peran: JWT mandiri vs Supabase Auth vs Clerk vs Auth0 vs Keycloak —
   bandingkan biaya per-MAU dan integrasi dengan RLS.
3. Database multi-tenant: Vultr Managed Postgres + pgvector vs Neon vs Supabase — RLS,
   migrasi, pgvector HNSW, `statement_timeout`, harga.
4. Queue & worker: Celery + Valkey vs ARQ vs managed (Inngest, QStash, Trigger.dev) —
   idempotency, rate limit, retry + backoff, prioritas alert suhu, dead-letter.
5. Frontend PWA: React + Vite (saat ini) vs Next.js vs TanStack Start — offline
   (Dexie/Workbox), target sentuh 44 px, perangkat CPU/storage rendah.
6. AI pipeline: Pydantic AI vs Vercel AI SDK vs LangChain — structured output, streaming,
   kompatibilitas OpenAI ke Vultr, dukungan evaluasi.
7. Observability: Arize Phoenix self-host (sudah dipakai — jangan ganti); cukup cek versi
   terkini dan pola OpenInference untuk Python.
8. Pelaporan resmi: reportlab/openpyxl vs alternatif — generasi terjadwal lewat queue.
9. Deployment: VPS tunggal vs PaaS — zero-downtime, rollout worker, backup +20%.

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

1. **Ringkasan eksekutif** — maksimal 5 baris: stack rekomendasi sekali pandang, total
   estimasi jam setup, dan biaya/bulan per fase.
2. **Tabel keputusan per area** — kolom: Area | Opsi | Status Nov 2026 | Setup (jam) |
   Kode custom tersisa | Biaya/bulan | Fit (1–5) | Rekomendasi + alasan satu kalimat.
3. **Tabel sitasi GitHub (wajib, satu baris per opsi di atas)** — kolom: Opsi | Repo
   (URL) | Stars + Lisensi | Rilis terakhir (versi, tanggal) | Unduhan/minggu |
   Commit ≤12 bln | Skill resmi (nama, install) | Tanggal cek. Baris tanpa sitasi =
   "tidak terverifikasi", dilarang diisi karangan.
4. **Arsitektur target** — satu diagram mermaid alur end-to-end (node = layanan/library,
   edge = alur data); setiap node yang tetap kode custom diberi tanda tegas.
5. **Pilihan final per area** — satu pilihan utama + satu alternatif + alasan 2–3 baris,
   dan minimal satu citation yang mendukung pilihan utama.
6. **Delta migrasi** — dari stack saat ini: tambah/hapus/ubah per komponen, lengkap dengan
   estimasi effort.
7. **Pekerjaan yang tetap kode custom** — kontrak AI, webhook HMAC, RLS, audit immutable,
   sync offline, idempotency, eskalasi, laporan bertanda tangan: apa yang tak boleh dilepas.
8. **Risk register** — lock-in vendor, migrasi data, kenaikan harga, offline di lapangan,
   regulasi pangan; masing-masing dengan mitigasi.
9. **Keputusan yang menunggu manusia** — pertanyaan terbuka yang menghambat eksekusi,
   lengkap dengan rekomendasi default.

Standar penyampaian: kalimat pendek, tanpa jargon bertele-tele, setiap baris tabel
berdiri sendiri (bisa dibaca terpisah), setiap rekomendasi memuat alasan satu kalimat,
dan setiap klaim faktual diakhiri sitasi (URL + tanggal cek).

## Self-check sebelum serah (wajib semua benar)

- Tidak ada satu pun opsi yang memindahkan inferensi dari Vultr.
- Setiap opsi punya minimal 1 sitasi GitHub (repo + stars + lisensi + rilis terakhir);
  opsi tanpa sitasi harus ditandai "tidak terverifikasi", bukan dihilangkan.
- Semua angka (stars, unduhan, harga, versi, tanggal) punya sumber + tanggal cek; tidak
  ada satu pun klaim generik tanpa bukti.
- Setiap opsi punya status November 2026.
- Setiap pengurangan kode custom punya pengganti yang jelas (vendor/scaffolder/skill).
- Diagram mermaid valid (bukan ASCII art).
- Total biaya masih dalam budget per fase.
- Bahasa: padat, jelas, tanpa isi yang bisa ditafsirkan dua cara.
```

## Catatan

- Fokus area tertentu: tambahkan "Fokus hanya ke area: <nomor>".
- Budget ketat: ubah angka di konteks produk (baris "Budget per bulan").
- Risiko lock-in: tambahkan "Beri skor lock-in anti-migrasi (tinggi = sulit pindah) untuk
  tiap opsi; opsi berskor tinggi wajib punya jailbreak path."
- Mengeksplorasi pengganti Vultr untuk inferensi = keputusan arsitektur terpisah; prompt
  ini sengaja tidak membukanya.