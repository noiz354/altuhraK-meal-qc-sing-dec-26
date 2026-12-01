# Prompt Inspirasi UI/UX — Meal QC (komplet, siap copy)

Status: **Prompt operasional** · Diperbarui 2026-12-01 · Terkait: AGENTS.md §3/§3A/§8A,
`05-TRACEABILITY.md` §2, `docs/design-system/01-FITUR-DAN-LAYAR.md`

> **Cara pakai:** copy prompt di blok bawah, ganti `[SEBUT LAYAR/FITUR(optional)]` dengan layar
> atau fitur dari daftar §1. Bila tidak diganti, agen kerjakan urut mulai nomor 1.

## 0. Keputusan konteks (jangan dihapus dari prompt)

- **CSS tidak wajib vanilla (2026-12-01).** Tailwind CSS, shadcn/ui, `lucide-react`,
  `react-hook-form`+`zodResolver`, `html5-qrcode`, `pdfjs-dist`/`mammoth`, `pdf-lib`,
  `recharts`, `@tanstack/react-query`, dan library UI sejenis **boleh dipakai** (AGENTS.md §3).
  Vite + React 19 + TypeScript tetap; token dari `docs/design-system/` dipetakan via `@theme`.
- **Feature flag dihapus (2026-12-01).** Tidak ada `FEATURE-FLAGS.md` / `data-flag-toggle`.
  Semua fitur lab selalu tampil. **Lazy-load tetap wajib** untuk modul berat.
- **`face_login_server` diperbolehkan** (ADR-0008): wajib DPIA, consent, liveness, enkripsi
  template, retensi terbatas, hak hapus sebelum data wajah nyata diproses.
- **Tetap mengikat:** P1 (inferensi hanya lewat `app/adapters/` registry OpenAI-compatible),
  P4 output AI advisory (`AiResult`: confidence + evidence + model + prompt_version),
  Observasi ≠ kesimpulan, tetap FastAPI `/v1` (tanpa Next.js/Supabase).

## 1. Daftar komplit 45+ fitur/layar

Kode: **Fnn** = fitur (`specs/Fnn-*.md`), **O/SC/D/A/X** = layar
(`design-system/01-FITUR-DAN-LAYAR.md`). Status baca dari `05-TRACEABILITY.md` §2 sebelum
menaikkan klaim.

| No | Fitur/Layar | Peran | File sekarang | Status | Domain inspirasi prioritas |
|---|---|---|---|---|---|
| 1 | F01 Vision QC — verdict sisa Q1–Q4 | dapur | `frontend/dapur/src/App.tsx` (D01) | BUILD | kamera mobile, review grid, upload progresif |
| 2 | D02 — Foto perlu diulang (retake) | dapur | `frontend/dapur/src/` | — | camera UX, overlay retake |
| 3 | F25 Retake precheck | dapur | `frontend/dapur/src/` | — | camera UX, validasi gambar |
| 4 | D03 Kontrol dapur (APD + timelapse) | dapur | `frontend/dapur/src/` | — | checklist, timelapse media |
| 5 | F04/D04 Nota supplier (OCR) | dapur | `frontend/dapur/src/` | PARTIAL | OCR review, invoice line-items |
| 6 | F26 Nota supplier dapur | dapur | `frontend/dapur/src/` | — | OCR, tabel koreksi |
| 7 | F09/D05 Live pantau dapur (F11) | dapur/owner | `frontend/dapur/src/DapurLiveCctv.tsx`, `frontend/shared/packages/cctv/` | SPEC_ONLY/PARTIAL | streaming, tile CCTV, control room |
| 8 | F37 CCTV analytics + skor kru | owner | `frontend/owner/src/CctvPage.tsx` | FLAG→lab | CCTV dashboard, heatmap |
| 9 | F39 Dapur 3D 6 zona | owner | `docs/inspiration/kitchen-3d.js` → port ke `frontend/owner/src/` | FLAG→lab | three.js, denah 3D, digital twin |
| 10 | F40 Live pantau Lab | dapur/owner | `frontend/shared/packages/cctv/`, `camera/` | PARTIAL | streaming ladder, snapshot |
| 11 | F41/F03 Voice note → log + TTS | dapur/owner | `frontend/shared/packages/audio/`, `frontend/dapur/src/` | BUILD | voice note, WhatsApp voice, STT UI |
| 12 | F42 Klip insiden 10–30 dtk | dapur/sekolah | `frontend/shared/packages/video/` | FLAG→lab | video trimmer, bukti media |
| 13 | O01 Audit sisa Q1–Q4 | owner | `frontend/owner/src/` | — | dashboard analitik, tabel audit |
| 14 | F22 Siklus ompreng Q1–Q4 | owner/sekolah | `frontend/sekolah/src/` | — | supply chain, status tracker |
| 15 | SC01 Terima ompreng | sekolah | `frontend/sekolah/src/` | — | verifikasi penerimaan, scan QR |
| 16 | SC02 Hitung sisa Q1–Q4 | sekolah | `frontend/sekolah/src/` | — | stepper form, wizard |
| 17 | SC03 Balikin ompreng | sekolah | `frontend/sekolah/src/` | — | riwayat, upload bukti |
| 18 | F23/SC04 Antrean sinkron offline | sekolah/dapur | `frontend/shared/packages/networking/` | — | offline outbox, sync status |
| 19 | SC05/F24 Pantangan siswa | sekolah | `frontend/sekolah/src/` | — | CRUD tabel, filter |
| 20 | SC06/F30 Onboarding sekolah | sekolah | `frontend/sekolah/src/` | BUILD | onboarding wizard |
| 21 | F12 Pendaftaran SPPG | admin | `frontend/admin/src/` | BUILD | form registrasi, multi-step |
| 22 | F13 Pendaftaran sekolah | admin | `frontend/admin/src/` | BUILD | form registrasi, wizard |
| 23 | O02/F08 Triase sinyal lapangan | owner | `frontend/owner/src/` | PARTIAL | inbox triase, klasifikasi |
| 24 | O03/F05 Keputusan menu berikutnya | owner | `frontend/owner/src/` | PARTIAL | rekomendasi AI, approval flow, chart |
| 25 | F17 Dasar keputusan | owner | `frontend/owner/src/` | — | evidence drawer, audit trail |
| 26 | F18 Pengalihan berlebih/redistribusi | owner | `frontend/owner/src/` | — | logistik, allocation map |
| 27 | F14 Rute pasok | sopir/admin | `frontend/sopir/src/` | BUILD | maps, rute, optimasi |
| 28 | F15 Jadwal mingguan | admin/owner | `frontend/admin/src/` | — | kalender, gantt |
| 29 | F16 Pemberangkatan batch | sopir/dapur | `frontend/sopir/src/` | — | tracking, status antar |
| 30 | F19 Evaluasi supplier | owner/admin | `frontend/owner/src/SupplierDashboard.tsx` | — | skor supplier, dashboard |
| 31 | F35 Fraud price-to-portion | owner/admin | `frontend/owner/src/SupplierDashboard.tsx` | FLAG→lab | anomali, variance chart |
| 32 | F20 Nota tercatat supplier | admin/owner | `frontend/admin/src/` | — | ledger, tabel transaksi |
| 33 | F21 Rekap pembayaran | admin/owner | `frontend/admin/src/` | — | fintech, invoice, export |
| 34 | F33 Pencairan supplier | admin | `frontend/admin/src/` | FLAG→lab | fintech, saldo, payout |
| 35 | F31 Kitchen Cup | sekolah/public | `frontend/public/src/`, `frontend/sekolah/src/` | FLAG→lab | gamifikasi, leaderboard |
| 36 | F32 Opt-out realokasi | sekolah | `frontend/sekolah/src/` | FLAG→lab | alokasi, opt-out toggle |
| 37 | F34 Kuota Free/Pro/Max | admin | `frontend/admin/src/` | FLAG→lab | SaaS billing, meter |
| 38 | F36 Portal medis | medis | `frontend/medis/src/` | FLAG→lab | health dashboard |
| 39 | X01 Alert + eskalasi | public/medis | `frontend/public/src/`, `frontend/medis/src/` | — | alert center, eskalasi |
| 40 | F06/F29 Cold chain + alert eskalasi | semua | `frontend/owner/src/`, `frontend/medis/src/` | PARTIAL | IoT monitor, alarm, peta |
| 41 | F02 SOP/Halal RAG (tanya SOP) | owner/dapur | `frontend/owner/src/` (Settings RAG) | PARTIAL | chat AI, sitasi, knowledge base |
| 42 | F07 NL-to-SQL ("Tanya data sisa") | owner/admin | `frontend/owner/src/` | BUILD | NL query, chart otomatis |
| 43 | F10 Platform cache/router/eval | admin | `frontend/admin/src/` | PARTIAL | admin dashboard, metrik |
| 44 | A01 Sidak | admin | `frontend/admin/src/` | — | checklist audit, stratifikasi |
| 45 | A02 Verifikasi rantai audit | admin | `frontend/admin/src/` | — | ledger, hash-chain viewer |
| 46 | F27 Sidak stratifikasi | admin | `frontend/admin/src/` | — | sampling, tabel stratifikasi |
| 47 | F28 Verifikasi rantai | admin | `frontend/admin/src/` | — | audit hash-chain |
| 48 | F43 Passkey login | dapur/staf | layar kunci Dapur | FLAG→lab | WebAuthn, biometric login |
| 49 | F44 Face server | medis/dapur | belum ada | diizinkan 2026-12-01 (ADR-0008) | face login, DPIA flow |
| 50 | F38 Native apps | semua | `frontend/*/src/` (PWA) | FLAG→lab | mobile shell, deep link |
| 51 | Form aduan public | public | `frontend/public/src/` | — | form publik, upload, status |
| 52 | F45 Provider alternatif | admin | registry Admin | RETIRED (bukan fitur) | provider registry UI |

Catatan: `F31–F43` status "FLAG→lab" di `05-TRACEABILITY.md` — setelah penghapusan flag
2026-12-01, baca sebagai "fitur lab, selalu tampil, data simulasi". F44 kini dibuka
(ADR-0008); F45 pensiun (konfigurasi gateway, bukan fitur).

## 2. Aturan pakai prompt ini (bagian dari instruksi agen)

1. **Satu prompt = satu layar/fitur.** Jangan kerjakan semua 52 sekaligus; pilih No. 1–52.
2. **Baca file yang ada dulu** (bukti, bukan asumsi): `frontend/{role}/src/App.tsx` (+
   `api.ts`, `db.ts`, `api.js` bila ada), package shared terkait, `docs/design-system/`
   (token + layar), spec `specs/Fnn-*.md`, dan traceability baris fitur tersebut.
3. **Referensi lintas domain diperbolehkan** (fintech, health, logistik, edukasi, SaaS,
   e-commerce, maps, streaming, social, kamera, game leaderboard) — cari **pola UI-nya**,
   bawa **komponen/pola yang benar-benar bisa dicopy** (bukan screenshot saja).
4. **Larangan keras yang tetap berlaku** (prompt tidak boleh menghapus ini):
   - Tetap lewat FastAPI `/v1` (jangan bawa Next.js/Supabase/GraphQL BARANGAY).
   - Inferensi hanya lewat gateway/adapter registry (P1) — jangan panggil model langsung
     dari frontend.
   - Output AI advisory: selalu tampilkan confidence + evidence; tanpa evidence =
     `needs_review` (P4). Operator yang memutuskan.
   - Formulir/wizard wajib validasi + i18n (ID/EN) + mode gelap/terang bila peran itu punya.
   - `X-Api-Key` via `VITE_API_KEY` (dev: `dev-admin-token`); `VITE_API_TARGET` untuk proxy.
5. **Verifikasi:** `npm run typecheck` lalu `npm run build` di folder app tersebut;
   bila menyentuh kontrak prototipe/shared, tambah
   `env ENV=LOCAL DATABASE_URL=... .venv/bin/python -m pytest kitchen-qc/tests -q`.
6. **Work log wajib:** `docs/work/YYYY-MM-DD-<slug>.md` (template `_TEMPLATE.md`) dengan
   tabel `Fitur | Test | Dampak bila rusak` di §8. Jawaban chat bukan dokumentasi.

## 3. Prompt — copy langsung pakai

```text
Cari inspirasi UI/UX lintas domain untuk project Meal QC.

Project: /home/norman2/ai-builder-cup-26-hackathon
Frontend: Vite + React 19 + TypeScript. 7 PWA peran (owner, dapur, sekolah, public, sopir, admin,
medis) di frontend/{owner,dapur,sekolah,public,sopir,admin,medis}/src/, shared di
frontend/shared/packages/{audio,camera,cctv,layout,networking,sandbox,states,ui,video,vision}
+ forms.ts + schemas.ts + flowGuard.ts. Token di docs/design-system/ (DESIGN.md v1.0.0, OKLCH
emerald gelap, target sentuh 48px, badge bracketed). Layar + AC di
docs/design-system/01-FITUR-DAN-LAYAR.md. Spec fitur di docs/specs/Fnn-*.md. Status + bukti di
docs/05-TRACEABILITY.md §2. Backend hanya FastAPI /v1 — jangan bawa Next.js/Supabase/GraphQL.

Tugas: kerja pada [SEBUT LAYAR/FITUR — ganti dengan satu entri daftar prompt §1,
mis. "No.24 O03/F05 keputusan menu owner" atau "No.1 F01/D01 foto sisa Q1–Q4 dapur"].
Cari inspirasi UI/UX TANPA batasan domain: fintech, health, logistik, edukasi, SaaS dashboard,
e-commerce, maps, streaming, social, kamera mobile, gamifikasi — apapun yang pola UI-nya terbukti bagus.

Yang wajib dijaga:
1. React 19 + Vite + TypeScript + Tailwind CSS + shadcn/ui + lucide-react boleh langsung dipakai
   (keputusan 2026-12-01). Library UI, ikon, animasi, chart (recharts), form (react-hook-form),
   query (tanstack/react-query), QR (html5-qrcode), PDF (pdfjs-dist/mammoth/pdf-lib) boleh ditambah
   ke package.json app tersebut dengan catatan di work log. Jangan hardcode hex baru — pakai
   token DESIGN.md (bg-surface, text-status-ok, dst.) atau padanannya di @theme.
2. Modul berat (three.js, video/audio, ONNX, live-monitor, kitchen-3d) WAJIB lazy-load:
   hanya import() dinamis di dalam handler klik. Bukti: tidak ada <script> top-level untuk
   modul tersebut di index.html / tidak ada static import di bundle utama.
3. Semua data lewat FastAPI /v1 (X-Api-Key via VITE_API_KEY; proxy VITE_API_TARGET).
   Jangan bawa Next.js, Supabase, atau Prisma. Realtime cukup lewat fetch + polling ringan.
4. Output AI tetap advisory: tampilkan confidence + evidence (model + prompt_version) dan
   tandai needs_review bila evidence kosong. Jangan tampilkan sisa Q4 sebagai bukti selera,
   foto sebagai bukti gizi/keracunan, atau sisa piring sebagai otomatis layak donasi.
5. Feature flag tidak ada lagi (dihapus 2026-12-01) — fitur lab selalu tampil, data simulasi
   dilabeli sebagai simulasi. face_login_server diperbolehkan (ADR-0008): bila menyentuh wajah,
   wajib DPIA + consent + liveness + enkripsi template + hak hapus sebelum fitur diaktifkan.

Cara kerja:
1. Baca dulu bukti yang ada: frontend/{peran}/src/App.tsx (+ api.ts, db.ts, api.js bila ada),
   shared package terkait, docs/design-system/{DESIGN.md,01-FITUR-DAN-LAYAR.md},
   specs/Fnn-*.md, 05-TRACEABILITY.md baris fitur ini, dan ADR terkait.
2. Cari 5–10 referensi terbaik lintas domain untuk layar/fitur ini. Untuk tiap referensi
   tulis: pola UI-nya, kenapa bagus, URL/repo bila ada, dan kode/komponen mana yang bisa
   langsung dicopy (dengan lisensi bila relevan).
3. Petakan hasil ke file project ini: file mana yang diubah/dibuat (app src atau
   shared/packages), komponen shadcn/shared mana yang dipakai, dan bagaimana endpoint /v1
   yang ada dipetakan (tanpa endpoint baru kecuali dicatat sebagai OPEN-QUESTION).
4. Implementasikan berurutan per file dengan komentar singkat hanya untuk "kenapa".
   Jaga i18n (ID/EN), mode gelap/terang, target sentuh 48px, dan aksesibilitas (aria-label,
   kontras token DESIGN.md).
5. Verifikasi: (a) npm run typecheck di folder app tersebut →
   (b) npm run build → (c) bila menyentuh shared/prototipe: pytest prototype contracts.
   Catat perintah + hasil eksak.
6. Tulis work log docs/work/YYYY-MM-DD-<slug>.md dari _TEMPLATE.md, termasuk tabel
   "Fitur | Test | Dampak bila rusak" di §8 dan baris "yang dilewati" bila ada.

Output (Bahasa Indonesia): daftar inspirasi dulu + mapping file + kode siap kopi + bukti
typecheck/build + path work log.
```

## 4. Cara pakai ringkas

1. Pilih entri §1 (No. 1–52). Ganti `[SEBUT LAYAR/FITUR]` dengan satu entri itu.
2. Paste prompt §3 ke agen. Tunggu output: inspirasi → mapping file → kode → bukti verify → work log.
3. Jangan kerjakan semua fitur sekaligus; satu prompt = satu No. sampai work log-nya terbit.

## 5. Yang dilewati / catatan

- Daftar §1 merangkum 45 fitur F (F01–F45) + 21 layar O/SC/D/A/X + 3 halaman shared; beberapa
  baris adalah satu fitur dengan dua nama (mis. F41 = layar voice note, F42 = klip insiden).
- Status "FLAG→lab" adalah penanda historis dari `05-TRACEABILITY.md` sebelum flag dihapus;
  makna hari ini: fitur lab, selalu tampil, data simulasi, modul berat lazy-load.
- Prompt ini tidak mengubah AGENTS.md, kode frontend, atau status fitur apa pun.
