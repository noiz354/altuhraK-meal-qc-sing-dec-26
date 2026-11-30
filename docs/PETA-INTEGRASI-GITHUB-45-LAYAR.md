# PETA INTEGRASI GITHUB → 45 LAYAR (apa yang bisa benar-benar diimplementasikan)

Tanggal: 2026-11-28 · Status: **Rencana integrasi** (bukan klaim selesai)
Sumber: GitHub live (deskripsi repo diambil saat sesi ini) + `docs/research/PETA-INSPIRASI-GITHUB-FITUR.md` (180 repo, 9 dibuka) + `docs/api/openapi.yaml` (kontrak sudah jadi).

Dokumen ini menjawab: "ada lagi yang bisa ditingkatkan dari GitHub supaya 45 layar di `docs/fitur-layar/NN-*/spec.md` benar-benar terimplementasi?" Jawabannya **ya, tapi bukan meng-copy kode** — yang diambil adalah pola arsitektur + skema, ditulis ulang mengikuti kontrak Meal QC yang sudah ada (P1 provider gateway terdaftar, P4 advisory, P5 AC eksak).

> **Dua aturan keras sebelum mengambil apa pun dari GitHub:**
> 1. **P1** — semua inferensi lewat provider gateway. Repo yang membawa model lokal (YOLO/ONNX/whisper.cpp/llama.cpp) berarti meninggalkan penyedia harus terdaftar. Hanya boleh ambil: skema data, urutan panggilan, dan contoh prompt.
> 2. **Lisensi** — 70 dari 180 repo = NO-LICENSE. **Dilarang copy kode dari repo tanpa lisensi.** Baca polanya, tulis sendiri. Cara mengecek: `gh api repos/{owner}/{repo} --jq .license.spdx_id`.

## 1. Gap utama hari ini (kenapa 45 layar masih simulasi)

| Gap | Bukti | Efek ke 45 layar |
|---|---|---|
| Kontrak API sudah jadi (18 path, 21 operasi), `implemented` baru 2 (`POST /v1/qc/photos`, `POST /v1/kitchen-logs/voice`) | `docs/api/openapi.yaml` | 16 endpoint `planned` belum ada → 43 dari 45 layar tidak punya sumber data nyata |
| Backend dashboard masih HTML murni tanpa build | `mockup/`, `docs/inspiration/` | Tidak ada komponen yang bisa diuji ulang otomatis per layar |
| Tiga fitur terblokir penyedia (ADR-0010) | `docs/00-CONSTITUTION.md` | F02 RAG (butuh embedding/rerank), F03 FR-2 TTS, F10 router — layar 26, 29 tidak bisa "dibangun" tanpa pelanggaran P1 |
| Antrean offline masih `localStorage` | `mockup/app.js`, GATING #2 di riset | Maks 0,75 foto JPEG; SC04 butuh IndexedDB |

## 2. Peta integrasi (7 pola GitHub → layar)

Sortir berdasarkan layar yang langsung terbuka setelah pola dipasang.

### Pola A — Offline-first sync queue (layar 07 + fondasi untuk 04, 05, 06, 08)

**Repo:** `cibrandocampo/nudge` (docs/ARCHITECTURE.md) + `EthgarHernan/productivity-offline-first-reference` — pola yang sama: setiap mutasi ditulis ke `sync_events` (IndexedDB) dulu, lalu sync worker mengirim dengan `Idempotency-Key` header yang sama persis setiap retry; backoff 2s -> 10s -> 30s; konflik ditandai (bukan diam-diam overwrite); mutasi yang tidak boleh antre (ganti password, pengaturan) punya penanda `queueable: false`.

**Yang diambil untuk Meal QC (tulis ulang, bukan copy):**

- Tabel IndexedDB `outbox` di client: `{id (UUID), etag, method, endpoint, body, retry_count, next_attempt_at, status, idempotency_key}`.
- Server menegakkan idempotency: tabel `idempotency_keys (key, body_hash, response, created_at)` dengan TTL 24 jam. Replay dengan body berbeda -> 422; body sama -> respons cached (tidak dieksekusi ulang). Ini sudah tertulis di kontrak: `IdempotencyKeyRequired` (`openapi.yaml` line 807) dan `409 idempotency_conflict`.
- Layar 07 "Sinkron semua" tinggal memanggil worker yang sama; chip `MENUNGGU SINKRON` / `SINKRON` / `GAGAL` adalah pemetaan langsung dari `status` antrean.

**Effort:** 1 hari (menurut riset PETA-INSPIRASI Tier A #2) · **Buka layar:** 07 (jadi), 04/05/06/08 (jadi lewat jalur offline).

### Pola B — State machine eksplisit untuk batch lifecycle (layar 04, 05, 06, 20)

**Repo:** `mohanadtoaima/team-operations-service` (FastAPI + state machine eksplisit + audit immutable) + `basiltt/xstate-statemachine` (engine statechart untuk Python/FastAPI) + `openprocurement/openprocurement.api` (pola status eksplisit sektor publik).

**Yang diambil untuk Meal QC:**

- Satu field `status` + tabel transisi resmi: `dikirim → diterima | tidak_diterima`, `diterima → dihitung`, `dihitung → dibalikin`, `tidak_diterima → dikirim` (sudah tertulis di kontrak `POST /v1/batches/{id}/transitions`, `openapi.yaml` line 146). Transisi tidak sah -> 409.
- Setiap transisi menulis satu baris `audit_logs` (hash chain — lihat Pola E).
- Layar 04 (terima), 05 (hitung), 06 (balikin), 20 (berangkatkan) menjadi pemanggilan `transition` yang sama — bukan logika lokal di `mockup/app.js`.

**Effort:** 1 hari · **Buka layar:** 04, 05, 06, 20 (jadi).

### Pola C — Estimasi sisa piring via VLM dua-tahap (layar 01, 05, 09)

**Repo:** `Deanbarrow10/savor` (FastAPI + monorepo, tren: process YOLO-OF dibangun, forward image ke vision API), `halasgraden/ai-usc-hackathon` (model dengan plate sebagai scale; asumsi konteks dapur komersial), `meikemorren/FoodWasteAI` (ground truth: timbangan membandingkan estimasi VLM — studi berbasis paper). Hampir semua repo YOLO lokal — **P1 konflik untuk mesinnya, tapi pola API-nya P1-compliant.**

**Yang diambil untuk Meal QC (7x tidak mengambil model lokalnya):**

- API dua-tahap: modul `labeling/regionalisasi` JANGAN diimport (YOLO/ONNX). Sebaliknya: satu forward ke vision provider terdaftar dengan prompt sisa per kuadran — metoda yang sudah dipakai F01 (`m1_vision_qc`). Per kuadran: `sisa_persen: 0-100` + `confidence` + `evidence[]`.
- Koridor: `source` di `WasteInput` sudah `manual | vision` (`openapi.yaml` line 968) — jadi input vision dan input manual adalah kolom yang sama, saling melengkapi.
- Konvensi angka: persen sisa adalah **estimasi vision, bukan timbangan** (harus berlabel advisory, P4). Layar 01 sudah menampilkan ini ("Sisa tinggi bukan bukti selera").

**Effort:** 1,5 hari · **Buka layar:** 01 (jadi), 05 (sumber vision), 09 (jalur sudah ada, tinggal sambung ke sisa).

### Pola D — Audit hash chain + telaah endpoint verifikasi (layar 13)

**Repo:** `bkuan001/halo-record` (86★ moment: `prev_hash + hash(payload, actor, ts)` + endpoint verifikasi rantai) + `Skill-College/flowqueue` (MIT, audit append-only dalam transaksi yang sama = atomik untuk backend).

**Yang diambil untuk Meal QC:**

- Baris: `prev_hash + hash(payload, actor, ts)`, ditulis dalam transaksi yang sama dengan mutasi (jadi tidak ada jendela di mana mutasi tersimpan tapi audit belum).
- Endpoint `GET /v1/batches/{id}/audit` (sudah di kontrak, line 513) mengembalikan `chain_ok: bool` + rows. Layar 13 tinggal memanggil endpoint ini. Klaim dilarang: "tamper-proof" — teks layar sudah benar: "mendeteksi, bukan mencegah".

**Effort:** 1 hari · **Buka layar:** 13 (jadi), 01/04/05/06 (audit tiap transisi).

### Pola E — Cold chain: aturan terukur + webhook HMAC + alert debounced (layar 14)

**Repo:** `KaparthyReddy/coldchain-sentinel` (out-of-range -> Alert severity LOW..CRITICAL + status `COMPROMISED`), `Muedi-M/ColdTrace` (Random Forest anomaly + SOP threshold baseline + alert debounced + hash), `faizansaiyed123/telemetry-backend` (aturan deterministik + durasi sustained + cooldown + deduplikasi alert), `bitwisesajjad/ChillSense` (alert dispatcher terpisah dari API — webhook delivery lambat tidak boleh memblokir request-response).

**Yang diambil untuk Meal QC:**

- Webhook masuk `POST /v1/webhooks/coldchain` sudah dikontrakkan: `X-Signature: sha256=<hex>` + `X-Timestamp`, selisih > 300 dtk -> `401 replay` (P3, line 533). Verifikasi atas raw body.
- Aturan: suhu di luar rentang (D12 belum diputuskan) -> Alert; durasi sustained (mis. 2 bacaan beruntun) untuk menghindari alarm palsu; cooldown per batch agar tidak spam.
- Alert dispatcher sebagai worker terpisah (tidak di endpoint): webhook delivery lambat/gagal tidak boleh memperlambat respons 202.
- Layar 14 stepper 3 langkah (`terkirim → menunggu ACK → eskalasi`) sudah ada polanya di `goalert` (PETA-INSPIRASI #4): N dan M menit belum ditentukan (Q-UX1) — **masing-masing N dan M adalah parameter bisnis, bukan angka tebakan.**

**Effort:** 1 hari (webhook + aturan) + 0,5 hari (eskalasi) · **Buka layar:** 14 (jadi).

### Pola F — Dashboard frontend React modern untuk 45 layar (frontend sekarang)

**Repo:** `Ditt-A/DSNMUI_RAG/frontend/` (`amana-web`: React 19 + TypeScript + Vite + Tailwind 4 + Playwright) — struktur persis yang sudah terpasang di `package.json` repo ini (React 19.3.1, Vite 8.4.0, Tailwind 4.3.5, zustand, Vite-PWA, Dexie, Playwright).

**Yang diambil untuk Meal QC:**

- Strukturnya: `src/types/` (kontrak `openapi.yaml` -> TypeScript), `src/hooks/` (state per layar + filter), `src/pages/` (satu halaman per layar), `src/components/` (chip status, sheet, tabel, kartu bukti — dri `00-MASTER.md`). Ini mengganti `mockup/app.js` monolit menjadi komponen yang bisa diuji per layar.
- Untuk antrean offline: Dexie sudah terpasang (`package.json`) + `vite-plugin-pwa` untuk service worker background sync (Pola A).
- Untuk testing: Playwright `a11y` (keyboard + axe) sudah terpasang; `docs/fitur-layar/NN-*/acceptance-criteria.md` masing-masing jadi satu spec file Playwright.

Stack ini **menjawab Q-REF-1** dari REFERENCE-UTAMA: UI dibangun dengan React + Vite + Tailwind (bukan tetap HTML murni). Konsekuensinya: node_modules masuk repo (529 MB) — sudah `.gitignore`-kan; build step ditambah.

**Effort:** 3-5 hari (45 layar) · **Buka layar:** semua 00-45 secara bertahap; Layar 07 dulu (pola A), lalu 04-06 (pola B).

### Pola G — Menu planner sekolah dengan metadata terstruktur (layar 03, 21)

**Repo:** `alexisuaguilaru/MealPrepPlanner` (MIT) — FastAPI + ETL + Streamlit berdasarkan "La Escuela es Nuestra" (Meksiko): metadata gizi terstruktur per resep, klasifikasi multi-objektif (gizi padat vs biaya), siklus menu dan otomatis daftar belanja. `openmensa/openmensa` (88★) sebagai pembanding model data menu ↔ sekolah ↔ hari.

**Yang diambil untuk Meal QC:**

- Menu metadata: `bahan_lokal(nama, per_100g jsonb, harga_per_kg)` — skema ini sudah dirancang di spec F05 (`specs/F05-menu-2mingguan-planner.md` §4). **Data TKPI/AKG Indonesia (D4 RESOLVED 2026-11-30) sudah diunduh** — `akg.csv` + `sumber/tkpi.csv` terverifikasi; layar 03 memakai `basis: hitung`.
- Chat provider gateway hanya memilih kombinasi bahan; kalkulasi gizi tetap deterministik (F05 FR-2). Ini sama dengan Pola di DSNMUI: RAG sederhana (BM25) bisa jalan tanpa embedding — klaim kecil untuk F02, bukan menu.
- Daftar belanja agregat 2 mingguan = view agregat atas `menu_plan` (satu query).

**Effort:** 2 hari + waktu unduh D4 · **Buka layar:** 03, 21 (jadi bila D4 selesai).

## 3. Tiga hal yang TIDAK bisa diimplementasikan dari GitHub mana pun

1. **F02 RAG SOP/halal (layar 26)** — butuh embedding + rerank. `DSNMUI_RAG` yang memakai BGE-M3 + BM25 + RRF adalah pola yang bisa ditiru, tapi biner embedding lokal melanggar P1. Jalur yang patuh: embedding via penyedia (butuh amandemen P1) atau pencarian keyword sederhana (BM25 murni) sebagai frontend sementara. Korpus (D3) juga belum ada — dua blocker.
2. **F03 FR-2 TTS konfirmasi (layar 41)** — provider gateway tidak punya TTS (ADR-0010). Tidak ada repo yang bisa mengubah itu tanpa meninggalkan P1. Layar 41 tetap simulasi.
3. **F10 Router (layar 29)** — decision router tidak ada di provider gateway. Tidak bisa dibangun tanpa P1.

## 4. urutan kerja yang disarankan (8 minggu kerangka)

| Minggu | Pola | Layar yang dibuka |
|---|---|---|
| 1 | A. Offline queue | 07 (jadi) |
| 2 | B. State machine + D. hash chain | 04, 05, 06, 20, 13 |
| 3 | C. VLM sisa + sambungkan 09 | 01, 09 |
| 4 | E. Cold chain + eskalasi | 14 |
| 5 | F. Frontend React per layar (07 dulu, lalu 04-06) | semua |
| 6 | G. Menu + D4 | 03, 21 |
| 7 | Integrasi end-to-end + Playwright aliran penuh §5 `PROMPT-MOCKUP-NO-API.md` | semua |

Bahwa kolom "Buka layar" di atas bukan checklist selesai — implementasi tetap harus lolos `pytest` (98 test) + AC di tiap layar.

## 5. Agar siap langsung: GitHub yang perlu dibuka

```text
# Klone dangkal, baca pola (jangan copy kode — 70 repo NO-LICENSE)
gh repo clone cibrandocampo/nudge -- --depth 1
gh repo clone EthgarHernan/productivity-offline-first-reference -- --depth 1
gh repo clone mohanadtoaima/team-operations-service -- --depth 1
gh repo clone basiltt/xstate-statemachine -- --depth 1
gh repo clone bkuan001/halo-record -- --depth 1
gh repo clone Skill-College/flowqueue -- --depth 1
gh repo clone KaparthyReddy/coldchain-sentinel -- --depth 1
gh repo clone Muedi-M/ColdTrace -- --depth 1
gh repo clone faizansaiyed123/telemetry-backend -- --depth 1
gh repo clone Deanbarrow10/savor -- --depth 1
gh repo clone halasgraden/ai-usc-hackathon -- --depth 1
gh repo clone meikemorren/FoodWasteAI -- --depth 1
gh repo clone Ditt-A/DSNMUI_RAG -- --depth 1
gh repo clone alexisuaguilaru/MealPrepPlanner -- --depth 1
gh repo clone openmensa/openmensa -- --depth 1
```

Untuk setiap repo, cek lisensi sebelum membaca lebih jauh: `gh api repos/{owner}/{repo} --jq .license.spdx_id`.
