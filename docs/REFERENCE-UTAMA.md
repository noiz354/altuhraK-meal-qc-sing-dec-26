# REFERENSI UTAMA — Satu Sumber Kebenaran Meal QC

Tanggal: 2026-11-28 · Status: **Kanonik mulai dokumen ini** · Pemilik: pemilik produk
Terkait: `00-CONSTITUTION.md`, `04-UX-SPEC.md`, `05-TRACEABILITY.md`, `TECH-STACK-TERPASANG.md`

Dokumen ini adalah jawaban atas "reference yang mana yang benar?": semua referensi
tech stack, UI/UX, dan prototipe di folder ini diurutkan di §1. **§2 adalah isi
referensi utama** — apa yang terbaik dari tiap sumber, digabung, tanpa dua sistem
baru. §3 memberi nasib setiap sumber lain: tidak ada yang boleh diam-diam jadi
acuan kedua.

## 1. Peta referensi di folder ini

### Tech stack

| # | Sumber | Klaim | Kondisi terverifikasi 2026-11-28 |
|---|---|---|---|
| T1 | `TECH-STACK-TERPASANG.md` | 30 terpasang, 7 dipakai kode | Akurat (dibaca langsung) |
| T2 | `research/TECH-STACK-30-KANDIDAT.md` | 7 dipakai, 2 pakai sekarang, 10 nanti, 11 buang | Akurat; versi sudah tertinggal (2026-11-27) |
| T3 | `research/TECH-STACK-NOV2026-RECOMMENDATION.md` | Daftar target 16 teknologi | **Target, bukan kondisi** — 0 dipakai di luar 7 |
| T4 | `package.json` | React 19, Vite 8, Next 16, Tailwind 4, Dexie, zustand, Vite-PWA, Playwright | Terpasang; **0 kode memakainya** |
| T5 | `docker-compose.yml` | Valkey, Postgres+pgvector, Supabase Auth, Coolify | Valid sintaks; **belum pernah dijalankan** |
| T6 | `kitchen-qc/requirements.txt` | fastapi 0.163.1, uvicorn, httpx, pillow, pillow-heif, multipart, pytest | **Satu-satunya yang benar-benar berjalan** (98 test) |

### UI/UX & prototipe

| # | Sumber | Isi | Kondisi terverifikasi 2026-11-28 |
|---|---|---|---|
| U1 | `design-system/00-MASTER.md` | Token, tipografi, komponen, motion, aksesibilitas | Kanonik visual; 2 koreksi kontras sudah final |
| U2 | `04-UX-SPEC.md` | Kontrak UX, pola A1–A5 | Kanonik kontrak; menang atas U1 bila bertentangan |
| U3 | `design-system/mockup.html`, `wireframes.html` | Bukti render + wireframe 17 layar | Pendukung U1/U2 |
| U4 | `docs/inspiration/` | Prototipe statis 3 peran + Labs 13 flag, terhubung API | **Satu-satunya UI yang terhubung ke API** (`api-client.js` → `POST /v1/qc/photos`) |
| U5 | `mockup/` | Prototipe 46 layar (00–45), hash routing, tanpa jaringan | Nol jaringan terbukti; memakai token yang sama dengan U4; belum terhubung API |
| U6 | `PROMPT-MOCKUP-NO-API.md` + `PROMPT-MOCKUP-SELARAS*.md` | Spesifikasi mockup tanpa API + daftar selisih D1–D5, S1–S5 | Usang sebagian: D3 hash routing **sudah dikerjakan** (cek §5) |
| U7 | `archive/DESIGN-SYSTEM-KITCHEN-QC.md`, `UI-DESIGN-PENPOT-*.md`, dst | Desain lama | **Arsip — dilarang jadi acuan** |
| U8 | `preview/kitchen-qc-design.html` | Mockup pertama | Glosari evolusi saja |

### Riset / inspirasi

| # | Sumber | Isi | Kondisi |
|---|---|---|---|
| R1 | `research/PETA-INSPIRASI-GITHUB-FITUR.md` | 180 repo → 9 dibuka → pemetaan fitur | Kanonik inspirasi; Tier D dilarang dijadikan layar |
| R2 | `research/RAW-MEDIA-MEASUREMENTS.md` | Pengukuran 37 video referensi | Dasar pola A1–A5 di U4 |
| R3 | `research/source/meal-qc-requirements.txt` | Braindump sumber requirement | Sumber primer requirement |

## 2. Referensi utama (rekonsiliasi)

### 2.1 Tech stack resmi

**Yang berjalan hari ini (jangan diubah sebelum submit):**

| Lapisan | Yang dipakai | Alasan tetap |
|---|---|---|
| Backend | FastAPI 0.163.1 + uvicorn 0.54.0 + python-multipart | 98 test hijau di versi ini |
| Inferensi | **provider gateway** via `httpx` (ADR-0010) | Satu provider (P1); vision `<model vision/chat terdaftar>`, STT `<model STT terdaftar>` |
| Media | Pillow 13 + pillow-heif 1.8.1 | HEIC iPhone + precheck terkalibrasi |
| Storage | SQLite (`store.py`) + hash chain | ADR-0004 deviasi sementara |
| Test | pytest 9.2.0 | 98 lulus, 1 skip |

**Disiapkan tapi belum disambungkan (pasang = boleh, pakai = keputusan sadar):**
`slowapi` (rate limit — satu-satunya celah nyata), `structlog` (log terstruktur),
Postgres+pgvector + Alembic, weasyprint/openpyxl, pyjwt, sentry/prometheus,
Celery/ARQ/Valkey, apscheduler, React/Vite/Next/Tailwind, Dexie/idb, Workbox,
Supabase Auth, pydantic-ai, Coolify.

Dua aturan dari T2 yang tetap berlaku:
1. **Jangan upgrade pin tanpa menjalankan 98 test.** Versi tertinggi saling
   bertabrakan (redis vs arq, tenacity vs pydantic-ai).
2. **"Terpasang" ≠ "dipakai".** Tiap klaim pakai wajib menunjuk import nyata.

Keputusan arsitektur yang mengikat semua stack:
`00-CONSTITUTION.md` (P1 provider gateway terdaftar, P2 secret env, P3 HMAC webhook,
P4 advisory + tanpa PII siswa, P5 AC nilai eksak, P6 id-ID + retry),
`03-ARCHITECTURE-SPEC.md`, `adr/0010-*.md`.

### 2.2 UI/UX resmi

Urutan menang bila bertentangan: `04-UX-SPEC.md` > `design-system/00-MASTER.md` >
`design-system/01-FITUR-DAN-LAYAR.md` > `design-system/mockup.html`.

| Hal | Nilai resmi |
|---|---|
| Gaya | Minimalism & Swiss Style |
| Dial | Variance 3/10, Motion 2/10, Density 8/10 |
| Token | `--primary #2563EB`, `--accent #EA580C`, `--fg #1E293B`, `--bg #F8FAFC`, FAIL-teks `#B91C1C`, hint `#64748B` |
| Kontras | Semua teks ≥ 4.5:1 (dua koreksi sudah final: FAIL `#DC2626`→`#B91C1C`, hint `#94A3B8`→`#64748B`) |
| Tipografi | Fira Sans + Fira Code, dimuat lokal (woff2 vendor); metrik selalu mono |
| Komponen | App bar 60 px, bottom nav ≤5 slot, tombol 44 px, chip status teks+ikon (tidak pernah warna saja), tabel baris 36 px `overflow-x:auto` |
| Motion | 200–250 ms, hormati `prefers-reduced-motion` |
| Aksesibilitas | Fokus `outline 2px var(--ring)`, label field selalu terlihat, emoji dilarang jadi ikon, badge async `role="status"` |
| Aturan produk | Setiap hasil AI: kalimat advisory + `OPEN-QUESTION` bukan angka final; `siswa_ref` tanpa nama; bahasa id-ID |

### 2.3 Prototipe resmi

**Dua prototipe, dua tugas, satu token.** Tidak digabung jadi satu folder;
dilarang membuat prototipe ketiga.

| | `docs/inspiration/` (UI demo) | `mockup/` (mockup klik-penuh tanpa API) |
|---|---|---|
| Tugas | Demo owner 3 peran (Web/Dapur/Lapangan) + Labs 13 flag | Klik-penuh 46 layar (00–45) tanpa jaringan, untuk validasi alur |
| Jaringan | **Boleh** (`api-client.js` → `POST /v1/qc/photos`, dipanggil bila API key diisi) | **Nol** (`fetch` hanya di `api-client.js` yang tidak dipanggil alur demo; diverifikasi §5) |
| State | `localStorage mealqc.flags.v1` | `localStorage mealqc.mockup.v1` + `mealqc.flags.v1` (kunci flag sama) |
| Token | Identik: primary `#2563EB`, bg `#F8FAFC`, Fira Sans | Identik (cek §5) |
| Pola | Sheet konfirmasi + sukses + audit (A1), state A2–A5 | **Wajib pakai pola yang sama** — salin, jangan bikin varian (D4 `PROMPT-MOCKUP-SELARAS.md`) |
| Bukti visual | 17 PNG di `docs/inspiration/screenshots/` | PNG di `docs/work/evidence/mockup-*.png` |
| Larangan | Klaim Labs sebagai nyata; token baru | Tombol mati; fetch di alur demo; layar 26–29 diisi "berfungsi" (tetap SPEC_ONLY) |

Pola yang diputuskan di `docs/work/2026-11-28-mockup-product-design/07-pattern-selection.md`
**tidak boleh diputuskan ulang** (kartu 2×2 vs select, panel vs halaman penuh, 2-tap).

### 2.4 Feature flag resmi

Satu registry: `docs/FEATURE-FLAGS.md`. Default **OFF**, ON wajib label
"Eksperimen · data simulasi", flag LOCKED (`face_login_server`, `alt_provider`)
tidak boleh punya saklar aktif. Flag tanpa test eksak = tidak boleh diklaim.

## 3. Nasib tiap sumber (yang tidak menang, tidak juga dibiarkan menggantung)

| Sumber | Nasib | Tindakan |
|---|---|---|
| `TECH-STACK-TERPASANG.md` | Tetap hidup | Perbarui tanggal + angka saat stack berubah; ia yang dicatat sebagai kondisi resmi |
| `research/TECH-STACK-30-KANDIDAT.md` | Tetap riset | Tandai sudah diputuskan di REFERENCE-UTAMA; jangan dipakai sebagai daftar belanja |
| `research/TECH-STACK-NOV2026-RECOMMENDATION.md` | Status jadi **"target sebelum 2026-11-28"** | Baca sebagai maksud awal, bukan kondisi |
| `package.json` (React/Next/dll) | Tetap terpasang | **Keputusan tertunda eksplisit**: Q-REF-1 di §4 |
| `docker-compose.yml` | Tetap disiapkan | Verifikasi jalan sekali sebelum diklaim (Q-REF-2) |
| `PROMPT-MOCKUP-NO-API.md` | Tetap kanonik untuk mockup | Daftar selisih S1–S5 tetap berlaku sampai diperbaiki atau dijelaskan |
| `PROMPT-MOCKUP-SELARAS.md` | **D3 (hash routing) sudah dikerjakan** — tandai selesai di work log | D1–D5 tidak lagi butuh prompt baru; kerjakan langsung |
| `archive/*`, `preview/kitchen-qc-design.html` | Arsip | Jangan dijadikan acuan baru; baca saja untuk konteks |
| `research/PETA-INSPIRASI-GITHUB-FITUR.md`, `RAW-MEDIA-MEASUREMENTS.md` | Riset pendukung | Tetap dibaca sebelum memutuskan fitur baru |

## 4. Open question baru

| ID | Pertanyaan | Dampak |
|---|---|---|
| Q-REF-1 | Frontend React akan dibangun, atau tetap progresif: inspiration → mockup → API? | `package.json` (529 MB+) tetap menganggur sampai diputuskan |
| Q-REF-2 | `docs/inspiration/` dan `mockup/` akan digabung (satu halaman hash-routing 3 peran) atau tetap dua folder dengan token yang sama? | Dua pola UX paralel hari ini; contoh: segmented control (S3 di `PROMPT-MOCKUP-NO-API.md`) vs bottom nav (`00-MASTER.md`) |

## 5. Bukti verifikasi rekonsiliasi

```bash
# test hijau
.venv/bin/python -m pytest kitchen-qc/tests -q    # 98 passed, 1 skipped
# token/mockup identik dengan design system
grep -E "primary|bg|fg|accent|hint" mockup/styles.css
# D3: hash routing sudah ada di mockup/app.js
grep -n "history.pushState\|location.hash" mockup/app.js
# mockup nol jaringan di alur demo (fetch hanya di api-client.js)
grep -n "fetch(" mockup/*.js
```

Hasil menjalankan perintah di atas: lihat work log §3.
