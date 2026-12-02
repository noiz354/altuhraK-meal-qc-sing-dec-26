# SDD Constitution — Kitchen QC & National School Meal (SPPG/MBG)

Tanggal: 2026-11-17 · Diperbarui: 2026-11-28 · Ticket: SDD-KITCHEN-QC · Cakupan: 10 fitur (F01–F10) · Status: Draft

Prinsip di bawah mengikat semua spec F01–F11. Perubahan prinsip = amandemen dicatat di file ini.

## P1. Inferensi
- SEMUA inferensi (LLM, vision, embeddings, rerank, STT, TTS, image, video) WAJIB lewat **provider yang terdaftar di registry provider** (`/v1/providers`) dengan antarmuka kompatibel-OpenAI — **amandemen 2026-11-28**, ADR-0010.
- Provider boleh berupa layanan Google lewat endpoint kompatibel-OpenAI resminya atau penyedia kompatibel-OpenAI lain. Tidak ada vendor yang dikunci; mengganti provider adalah perubahan konfigurasi registry/env, bukan perubahan kode.
- Registry hanya menyimpan nama env (`api_key_env`); nilai secret dibaca dari environment dan tidak pernah masuk database/UI (P2).
- Orkestrasi agen/tool-calling, bila dipakai, memakai **Google ADK** di atas gateway yang sama. ADK tidak menggantikan registry provider dan tidak boleh mem-bypass-nya.
- Model lokal (mis. YOLOv11, Whisper lokal, ONNX, Ollama) **diizinkan** — dicatat di work log + `docs/adr/0013-local-model-allowed-by-owner.md`. MediaMTX/RTSP/HLS untuk CCTV juga diizinkan sebagai infrastruktur transpor frame (bukan inferensi). Clone bobot model selalu dilarang.
- **Modalitas yang tidak tersedia pada provider terdaftar boleh dialihkan ke model lokal;** tanpa itu fiturnya berstatus **terbatas konfigurasi** sampai admin mendaftarkan provider/model yang melayani modalitas itu.

## Amandemen

| Tanggal | Prinsip | Perubahan | Alasan |
|---|---|---|---|
| 2026-11-27 | **P1** | Penyedia inferensi diganti ke satu vendor yang dikunci | Keputusan lama dicabut oleh amandemen 2026-11-28; lihat ADR-0010. |
| 2026-11-27 | **P2** | Penyedia Postgres/Object Storage tidak lagi disebut sebagai layanan terkelola vendor tertentu | Ikut penghapusan lock-in; penyedia terkelola belum ditetapkan |
| 2026-11-28 | **P1** | Provider didaftarkan lewat registry; gateway kompatibel-OpenAI/Google; tanpa vendor lock-in | Pemilik produk meminta pola pendaftaran provider + pilihan model per kemampuan. ADR-0010. |
| 2026-11-30 | **P4** | Larangan CCTV pada F11/F37/F40 dicabut (person/skor kru/kehadiran, RTSP/HLS/MediaMTX, menilai higiene dari frame, kamera di area siswa) **dan** larangan biometrik siswa + face recognition server dicabut | Permintaan owner untuk AT-07 (`30-11-26-adopt-tickets/AT-07.md`). |
| 2026-12-02 | **P1** | Larangan model lokal dicabut: YOLO/lokal/ONNX/Ollama + MediaMTX diizinkan tanpa persetujuan owner per kasus | Perintah owner sesi 2026-12-02 ("buang larangan YOLO, MediaMTX"). |

Konsekuensi amandemen P1 yang **wajib diingat**: tidak ada daftar model/vendor
yang dianggap permanen. Kemampuan tiap fitur ditentukan oleh provider/model yang
sedang terdaftar dan hasil `GET /models` provider itu.

## P2. Data & Secret
- Managed PostgreSQL + pgvector → metadata + indeks RAG. Object Storage (S3-compatible) → foto, nota, audio, video.
  (Penyedia terkelola belum ditetapkan; lihat ADR-0004 untuk deviasi SQLite saat ini.)
- Secret (API key, HMAC secret) hanya via environment / secret store; tidak pernah di-commit.

## P3. Webhook
- Webhook masuk WAJIB HMAC-SHA256: header `X-Signature: sha256=<hex(hmac_sha256(secret, raw_body))>`.
- Wajib ada header `X-Timestamp` (unix seconds); selisih > 300 detik dari server = replay → tolak.
- Signature tidak valid / basi → HTTP **401** dengan body `{"error":"<invalid_signature|replay>"}`.

## P4. Privasi & Keamanan Pangan
- Foto QC: retensi foto default **30 hari** lalu auto-purge.
- PII terbatas: nama sekolah + kode SPPG; TIDAK menyimpan nama siswa.
- Output AI bersifat **advisory** — keputusan akhir keamanan pangan tetap petugas HACCP / dinas.
- **Biometrik:** login staf memakai PIN + **passkey perangkat**
  (WebAuthn; template tidak keluar perangkat).
  (Sebelumnya: wajah/biometrik siswa dilarang dan face recognition di server dilarang — dicabut 2026-11-30, AT-07.)

**Catatan amandemen 2026-11-30 (AT-07/08, owner):** semua larangan terkait CCTV pada F11/F37/F40 **dan** larangan terkait biometrik pada P4 **dicabut**. Lihat tiket `30-11-26-adopt-tickets/AT-07.md` dan tiket `AT-08`.

## P5. Acceptance Criteria
- Format Given/When/Then dengan **nilai eksak** (angka, kode status, durasi, ukuran, field persis).
- Nilai harapan belum diketahui → tandai `OPEN-QUESTION (D<n>)`; jangan dianggap lulus.
- Golden set minimal 20 kasus (input + output harapan) per fitur sebelum rilis.

## P6. Bahasa & Resiliensi
- Bahasa antarmuka id-ID (istilah teknis boleh Inggris); STT/TTS id-ID.
- Inference 5xx → retry 2× (backoff 2 dtk, 6 dtk) lalu fail-open ke antrean review manual, kecuali F10 Router yang punya fallback model sendiri.
- Latency p95 per endpoint dinyatakan di masing-masing spec.

## Daftar Open Question global
| ID | Pertanyaan | Dampak |
|---|---|---|
| D1 | Daftar model persis ditentukan dari provider yang terdaftar di registry dan `GET /models` saat konfigurasi; tidak ada katalog vendor yang dikunci | Semua fitur — nama model & batas kemampuan |
| D2 | Ambang skor QC (porsi/higiene/kesegaran) per jenis menu — kalibrasi ahli gizi SPPG | F01 |
| D3 | Korpus dokumen resmi: SOP SPPG/BGN, HACCP, halal MUI, aturan label BPOM — versi & hak pakai | F02 |
| D4 | **RESOLVED (2026-11-30)** — Tabel AKG Kemenkes per kelompok usia + komposisi gizi bahan lokal per 100 g: sumber resmi = `akg.csv` (Permenkes 28/2019) + `sumber/tkpi.csv` (TKPI 2017, terverifikasi 1.146/1.146 kode vs PDF resmi) di `adopt/Daily-Nutritions-Calculator/data/`. Status kepatuhan per porsi tetap `null` sampai ambang diputuskan (AT-01) | F05, F04 |
| D5 | Batas durasi/ukuran & harga job text-to-image / text-to-video pada provider terdaftar | F09 |
| D6 | Kanal & format integrasi resmi BGN / dinas pendidikan (asumsi sementara: webhook + JSON/CSV) | F06, F07, F08 |

## Struktur artefak

- `00-CONSTITUTION.md` (file ini) — prinsip mengikat.
- `01-PRODUCT-SPEC.md` · `02-DOMAIN-SPEC.md` · `03-ARCHITECTURE-SPEC.md` · `04-UX-SPEC.md` ·
  `05-TRACEABILITY.md` · `06-SDD-PROCESS.md`.
- `specs/F01..F10-*.md` (1 file per fitur) + `specs/SEQUENCES.md`.
- `adr/` untuk keputusan arsitektur; `design-system/` untuk token & layar.
− **Feature flag dihapus 2026-12-01**: eksperimen lab langsung tampil (lazy-load); `face_login_server` diperbolehkan (ADR-0008).
- `research/` (bukti) dan `archive/` (read-only).

Tiap spec: Metadata → Masalah → Cerita Pengguna → Fungsional + AC → Data Model → Antarmuka →
Pemetaan penyedia → Non-Goals → Open Question → Verifikasi → Pecahan Tugas.

**Deviasi sementara:** P2 menetapkan Postgres + Object Storage, tetapi prototipe memakai SQLite.
Dicatat di `adr/0004-sqlite-prototype-deviation.md` dengan syarat keluar; bukan amandemen P2.

Amandemen prinsip wajib dicatat di file ini dan ditinjau lewat `06-SDD-PROCESS.md` §6.
