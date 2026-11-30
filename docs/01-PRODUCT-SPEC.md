# 01 — Product Spec: Meal QC (SPPG/MBG)

Status: **Draft baseline** · Versi 1.0 · Diperbarui 2026-11-27
Sumber: `research/source/meal-qc-requirements.txt` (1.136 baris), `archive/MEAL-QC-INFERENCE.md`,
`specs/SEQUENCES.md`, PDF Journey & Alur UX v1.1 (25 Nov 2026).

Dokumen ini menjawab **apa yang dibangun dan untuk siapa**. Aturan teknis ada di
`03-ARCHITECTURE-SPEC.md`; aturan visual di `04-UX-SPEC.md`; bukti per fitur di
`05-TRACEABILITY.md`.

## 1. Masalah

SPPG/MBG memasak untuk banyak sekolah setiap hari. Keputusan pagi ini — *menu perlu direvisi,
sisa dialihkan, atau insiden ditindaklanjuti* — diambil dari foto sisa ompreng, catatan dapur,
dan laporan lapangan yang tersebar. Tanpa satu alur bukti:

- sisa tinggi disalahartikan sebagai “anak tidak suka”;
- foto dan catatan tidak bisa ditelusuri kembali;
- keputusan tidak punya jejak audit;
- hasil AI dipakai sebagai vonis, padahal hanya petunjuk.

## 2. Pengguna

Dari PDF v1.1: 11 aktor, 9 permukaan. MVP hanya membangun **3 layar owner** + **1 layar dapur**;
aktor lain menjadi sumber bukti lewat tautan/QR, bukan aplikasi penuh.

| Aktor | Permukaan | Di MVP? |
|---|---|---|
| Kitchen Owner | Web Dapur | **Ya** — hero flow |
| Chef / kru dapur | Aplikasi Dapur (PIN) | **Ya** — unggah bukti |
| Dispatcher / Sopir | Aplikasi Sopir (PIN) | Tidak — tautan/status saja |
| Guru / staf katering | Link sekolah | Tidak — sumber laporan |
| Kepsek / Satpam | Link sekolah | Tidak — ACK alert |
| Supplier UMKM | Link supplier | Tidak — status antrean |
| Orang tua | Link publik | Tidak — kanal aduan |
| Siswa | Tanpa aplikasi | Tidak — suara lewat foto sisa |
| PNS Inspektur / Kepdinas | Web admin | Tidak — seed |
| Tenaga medis / RS | Portal medis | Tidak — seed |
| Platform admin | Web admin | Tidak — seed |

## 3. Hero flow (MVP)

```mermaid
flowchart LR
  A["Dapur: foto + voice note<br/>D01/D02"] --> B["Owner: audit sisa Q1–Q4<br/>O01"]
  B --> C["Owner: triase sinyal<br/>O02"]
  C --> D["Owner: keputusan menu / alihkan / insiden<br/>O03"]
  D --> E["Jejak audit<br/>A02 (partial)"]
```

Satu batch = satu siklus: bahan → masak → kirim → terima → makan → sisa per kuadran → keputusan.
Semua transisi menulis satu event audit (lihat `02-DOMAIN-SPEC.md` §5).

## 4. Lingkup fitur

| ID | Fitur | Spec | Implementasi |
|---|---|---|---|
| F01 | Vision QC Sentinel (foto → verdict + evidence) | `specs/F01-vision-qc-sentinel.md` | **BUILD** — 1 endpoint, 74 test total |
| F02 | SOP & Halal Copilot (RAG bersitasi) | `specs/F02-sop-halal-compliance-copilot.md` | **PARTIAL** — `m2_rag`, korpus D3 belum ada |
| F03 | Voice kitchen log & triage | `specs/F03-voice-kitchen-log-triage.md` | **PARTIAL** — skill STT siap, modul/endpoint belum |
| F04 | Invoice & gizi OCR → ERP | `specs/F04-invoice-ocr-to-erp.md` | **SPEC_ONLY** |
| F05 | Menu 2-mingguan (alergen & budget) | `specs/F05-menu-2mingguan-planner.md` | **PARTIAL** — `m4_menu`, AKG dari CSV resmi (D4/D11 RESOLVED 2026-11-30; status kepatuhan menunggu ambang) |
| F06 | Rantai dingin & distribusi (HMAC) | `specs/F06-rantai-coldchain-distribution.md` | **PARTIAL** — `m7_coldchain` + library HMAC |
| F07 | NL-to-SQL analyst | `specs/F07-nl-to-sql-analyst.md` | **SPEC_ONLY** |
| F08 | Aduan ortu/sekolah triage | `specs/F08-complaint-triage.md` | **PARTIAL** — `m3_triage`, endpoint belum |
| F09 | Pelatihan dapur video/audio | `specs/F09-kitchen-training-media.md` | **SPEC_ONLY** |
| F10 | Platform: cache, router, RAG-eval | `specs/F10-platform-cache-router-eval.md` | **PARTIAL** — `m8_eval` saja |
| F11 | Live pantau dapur (T1 snapshot adaptif) | `specs/F11-live-kitchen-monitor.md` | **SPEC_ONLY** — ADR-0005, 0 endpoint |

### 4A. Layar 00–45 menginduk ke Fitur F01–F45 (bukan 45 backend baru)

Backend kanonik tetap F01–F11 (`docs/specs/F01..F11`). Layar 00–45 di `mockup/` +
`docs/fitur-layar/NN-*/spec.md` masing-masing menginduk ke satu Fitur lewat kolom
`Feature ID`; layar yang tidak punya induk (admin flow, siklus, Labs) mendapat
F12–F45 (`docs/specs/F12..F45-*.md`, SPEC_ONLY/FLAG/LOCKED kecuali yang endpointnya
sudah jalan). `docs/05-TRACEABILITY.md` §2 mencatat keduanya: baris F01–F11 induk +
baris F12–F45 inferensi.

Urutan demo yang disarankan: **F01 → F03 → F02** (paling siap), lalu F05/F08 bila endpoint
ditambahkan. F04, F07, F09, F10, F11 tetap kertas sampai ada kebutuhan pilot.

## 5. Definisi MVP

MVP dianggap selesai bila seluruh poin ini benar:

1. Dapur dapat mengunggah foto dan menerima verdict + confidence + evidence, atau
   `needs_review` bila gate tidak terpenuhi (F01).
2. Owner dapat melihat sisa Q1–Q4 per batch, triase sinyal, dan mencatat satu keputusan
   (menu / alihkan / insiden) dengan jejak audit.
3. Setiap output AI menampilkan strip advisory dan tidak pernah menjadi vonis.
4. Semua unggahan punya idempoten key dan aman saat offline (antrean terlihat).
5. `pytest kitchen-qc/tests` lulus; tidak ada test yang menyentuh jaringan.

## 6. Metrik keberhasilan

| Metrik | Target | Status |
|---|---|---|
| Golden set per fitur | ≥ 20 kasus (input + output ahli) sebelum rilis | **P5, wajib** |
| Output AI tanpa evidence | 0 — harus `needs_review` | **gate kode** |
| PII siswa tersimpan | 0 | **P4** |
| Waktu owner mengambil keputusan | belum ditetapkan | OPEN-QUESTION (D17) |
| Tingkat `needs_review` | belum ditetapkan | OPEN-QUESTION (D2) |
| p95 endpoint | per fitur, belum diukur | OPEN-QUESTION (D18) |
| Test suite | 74 lulus, 0 gagal | **terverifikasi 2026-11-27** |

Angka target tidak dikarang: yang belum diputuskan tetap OPEN.

## 7. Feature flags (mode lomba)

Fitur di luar MVP **tetap dibangun sebagai eksperimen di balik feature flag**, default **OFF**,
data simulasi, dan tidak masuk jalur demo utama. Registry lengkap: `FEATURE-FLAGS.md`.

| Flag | Fitur | Default | Demo di prototipe |
|---|---|---|---|
| `kitchen_cup` | Kitchen Cup / gamifikasi | OFF | papan skor 3 sekolah (mock) |
| `opt_out_realokasi` | Opt-out + realokasi porsi | OFF | saklar + hitungan porsi |
| `supplier_payout` | Pencairan saldo supplier | OFF | saldo + tombol simulasi |
| `quota_plans` | Kuota Free/Pro/Max | OFF | 3 paket + meter pemakaian |
| `fraud_detection` | Fraud price-to-portion | OFF | kartu alert variance |
| `medical_portal` | Portal medis + alert RS | OFF | 3 kasus seed (tanpa data nyata) |
| `cctv_analytics` | CCTV analytics + skor kru | OFF | 4 tile kamera (placeholder) |
| `native_apps` | Aplikasi native per aktor | OFF | status “link/QR” |
| `passkey_login` | Login staf Face ID/fingerprint (passkey) | OFF | layar kunci Dapur (simulasi) |
| `face_login_server` | Face recognition di server | **LOCKED** | ditolak P4/DPIA — ADR-0007 |
| `alt_provider` | Ganti vendor gateway (OpenAI-compatible/Google, via registry) | **RETIRED** | bukan fitur — konfigurasi provider sejak 2026-11-28 |

Aturan flag:

1. OFF = fitur tidak dirender, tidak memanggil API, tidak menulis data.
2. ON = tampil dengan label **Eksperimen · data simulasi** dan tidak boleh mengklaim hasil nyata.
3. Flag tidak boleh melemahkan invarian §5 (`02-DOMAIN-SPEC.md`), P1–P6, atau gate advisory.
4. `alt_provider` permanen terkunci: mengaktifkannya = pelanggaran konstitusi, bukan sekadar flag.
5. Flag disimpan di `localStorage` prototipe; produksi memakai konfigurasi server + audit.

**Non-goals keras (tidak bisa di-flag):** model lokal tanpa persetujuan owner / provider lain di luar adapter registry (P1), PII/wajah siswa (P4),
face recognition di server (P4), AI sebagai vonis (P4), donasi otomatis dari sisa piring (I5),
perpindahan uang nyata.

## 8. Batasan mengikat

P1 gateway provider terdaftar (OpenAI-compatible/Google) · P2 secret via env · P3 webhook HMAC + anti-replay · P4 privasi & advisory ·
P5 AC dengan nilai eksak/golden set · P6 id-ID + retry/fail-open. Detail:
`00-CONSTITUTION.md`.

## 9. Dokumen terkait

- Alur 25 langkah: `specs/SEQUENCES.md`
- Layar & token: `design-system/00-MASTER.md`, `design-system/01-FITUR-DAN-LAYAR.md`
- Prototipe: `inspiration/`
- Riset & bukti: `research/`
- Dokumen lama: `archive/` (jangan dijadikan acuan baru)
