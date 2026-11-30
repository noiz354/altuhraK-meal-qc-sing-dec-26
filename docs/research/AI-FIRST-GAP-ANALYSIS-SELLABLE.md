# AI-First Gap Analysis — Kitchen QC → Produk Subscription untuk Dapur MBG Nyata

> **Catatan historis (2026-11-27).** Dokumen ini ditulis saat penyedia inferensi masih Vultr.
> Penyedia kini **aivokey** (`https://api.aivokey.dev/v1`, ADR-0008). Angka, model, dan harga
> di bawah adalah catatan pengukuran pada tanggalnya — **jangan dipakai sebagai rencana berjalan**.
> aivokey tidak punya embedding/rerank/TTS/decision router.

Tanggal: 2026-11-17 · Ticket: SDD-KITCHEN-QC (lanjutan) · Sumber: 00-CONSTITUTION.md, F01–F10 SPEC,
USER-JOURNEY-MOBILE-CCTV.md (M01–M25), kitchen-qc/app/ (config.py, security.py,
ai_contract.py), kitchen-qc/tests/test_security.py, review Staff Engineer atas /home/norman2/vult_integration/, agent-skills:
product-discovery, verification-methodology, vultr-inference-core/rag/media.

## 0. Vonis (Staff Engineer, Google)

Produk ini belum bisa dijual. Bukan karena idenya jelek — karena yang ada hari ini adalah
**129 baris kode** (`kitchen-qc/app/config.py` 52, `security.py` 51, `ai_contract.py` 26)
melawan **1.361 baris spec** (10 spec F01–F10 + constitution) dan **586 baris user journey**
(25 layar). Endpoint terimplementasi: **0** (`rg 'FastAPI|Flask|\.route\(' kitchen-qc/` = 0).
Test: **6, semuanya lulus** (`pytest kitchen-qc/tests -q` → 6 passed, 0.05 s). Golden set: **0**.
Frontend/mobile: **0**. Yang sudah terverifikasi bekerja: lapisan keamanan webhook (P3) dan
kontrak AI-first A1–A2 (§8), ditambah lapisan keterampilan agen
(`.opencode/skills/vultr-inference-*/scripts/`, 1.225 baris) — yang terakhir itu perkakas
riset, bukan produk.

```mermaid
flowchart LR
  SPEC["Spec F01-F10 + Journey M01-M25<br/>(Ada, Draft)"] --> GAP1["GAP: Runtime<br/>0 endpoint, 0 DB, 0 queue"]
  GAP1 --> GAP2["GAP: Kepercayaan AI<br/>kontrak confidence teruji,<br/>belum diadopsi fitur; audit trail &amp; eval gate belum ada"]
  GAP2 --> GAP3["GAP: Operasional harian<br/>offline, sensor, notifikasi,<br/>eskalasi manusia belum ada"]
  GAP3 --> GAP4["GAP: Komersial<br/>tenant, billing, RBAC, SLA,<br/>onboarding = belum didesain"]
  GAP4 --> SELL["Sellable: langganan per SPPG<br/>dengan bukti audit harian"]
```

Kabar baiknya: fondasi yang paling sulit ditiru pesaing sudah diputuskan dengan benar di
00-CONSTITUTION.md — inferensi Vultr-only (P1), HMAC + anti-replay 300 dtk (P3), output AI
advisory (P4), AC nilai eksak + golden set (P5). Yang kurang bukan visi. Yang kurang adalah
**rantai kepercayaan** (AI → manusia → bukti → uang) dan **rantai operasional** (sensor →
alert → tindakan → tutup shift). Dua rantai itu yang membuat dapur MBG mau membayar tiap bulan.

## 1. Posisi saat ini (bukti, bukan klaim)

| Aspek | Bukti terukur | Status |
|---|---|---|
| Kode aplikasi | 3 file, 129 baris; 0 route framework (`rg 'FastAPI\|Flask\|\.route\(' kitchen-qc/` = 0) | PARTIAL (fondasi saja) |
| Keamanan webhook | `security.py:11-33` HMAC-SHA256 + `compare_digest` + anti-replay 300 dtk; 4 test lulus (valid, body dirusak, replay, header hilang) | TESTED |
| Kontrak AI-first A1–A2 | `ai_contract.py:13-26` `AiResult` wajib `confidence` + `evidence`; di bawah ambang / tanpa bukti → `needs_review`; 1 test lulus | IMPLEMENTED TESTED; A4/A5 (audit log, eval runner) belum |
| Secret default | `config.py:23-35` default `dev-*` hanya di `KC_ENV=dev`; production tanpa secret kuat → `RuntimeError` saat import; 1 test lulus | FAIL-CLOSED |
| Validasi upload | `config.py:38-40` `MAX_UPLOAD_MB` env + `ALLOWED_UPLOAD_EXTS`/`ALLOWED_AUDIO_EXTS`; belum ada endpoint yang menegakkan 415 (0 route) | PARTIAL |
| Model terpilih | `config.py:8-17` 11 model Vultr terdaftar (D1 resolved via GET /v1/models) | VERIFIED (konfigurasi) |
| Golden set / eval | 0 berkas golden di repo; gate F10 (MRR turun > 0,05 = BLOCKED) belum jalan | PLANNED |
| Open question | 36 butir (D1–D36): D2 ambang skor, D6 format BGN belum ditutup (D4 RESOLVED 2026-11-30) | BLOCKED sebagian |
| Mobile/offline | Journey M13 menuntut antrean offline; tidak ada klien mobile | PLANNED |
| Komersial | Tidak ada tenant, plan, billing, RBAC, SLA di spec maupun kode | BELUM DIDESAIN |

## 2. Prinsip AI-first (yang membedakan dari "aplikasi checklist + kamera")

AI-first di sini bukan "semua fitur pakai AI". Artinya: **AI adalah sensor utama, manusia
adalah aktuator dan penanggung jawab.** Setiap output AI wajib melewati 5 gerbang sebelum
boleh memengaruhi keputusan di dapur nyata:

```mermaid
flowchart LR
  IN["Input dapur<br/>foto, suara, sensor, teks"] --> AI["AI Vultr (P1)<br/>skor + confidence + evidence"]
  AI --> CONF{"confidence >= ambang?"}
  CONF -- "tidak" --> HUMAN["Review manusia<br/>supervisor + kolega (2-tap)"]
  CONF -- "ya" --> ACT["Tindakan terstruktur<br/>PASS / WARN / FAIL, alert, tiket"]
  HUMAN --> ACT
  ACT --> AUDIT["Audit trail immutable<br/>siapa, kapan, bukti apa, model apa"]
  AUDIT --> EVAL["Eval harian vs golden set<br/>drift = rilis diblokir (F10)"]
  EVAL -.->|"umpan balik label manusia"| AI
```

Aturan yang mengikat semua fitur AI (amandemen yang diusulkan ke 00-CONSTITUTION.md):

- **A1 — Confidence wajib tampil.** Setiap skor AI membawa `confidence` 0–1 dan ambang
  per fitur. Di bawah ambang → status `needs_review`, bukan PASS/FAIL diam-diam.
  (Spec F01 hanya mendefinisikan skor 0–100 tanpa confidence; `ai_contract.py` kini
  mewajibkannya, tetapi belum ada fitur yang memakainya — celah terbesar tinggal di
  adopsi, bukan lagi di kontrak.)
- **A2 — Evidence wajib ada.** Tidak ada verdict tanpa bukti yang bisa dibuka manusia:
  foto sumber, kutipan dokumen (F02 `citations[]`), cuplikan audio, atau baris data.
  Output tanpa evidence = `no_evidence`, tidak boleh lolos.
- **A3 — Manusia menandatangani.** Keputusan berdampak (buang batch, sanksi kru, alert
  wabah) wajib 2-tap supervisor + kolega (sudah di journey M03/M05/M06/M07 — pertahankan).
  AI tidak pernah mengeksekusi sanksi; AI hanya merekomendasikan.
- **A4 — Semua tercatat.** Setiap panggilan AI mencatat `model`, `prompt_version`,
  `latency_ms`, `confidence`, keputusan manusia sesudahnya. Ini bahan audit dinas,
  bahan eval, dan bahan pembelaan saat ada insiden keracunan.
- **A5 — Drift terdeteksi.** Golden set per fitur (P5: minimal 20 kasus) dijalankan
  terjadwal; akurasi turun melewati gate F10 → fitur diturunkan ke mode manual,
  bukan dibiarkan salah diam-diam.

## 3. Gap analysis per fitur AI (F01–F10)

Skor kesiapan jual: 0 = belum ada, 1 = spec saja, 2 = prototipe, 3 = pilot-ready, 4 = sellable.

| Fitur | AI yang dijanjikan | Ada hari ini | Gap AI-first kritis | Skor |
|---|---|---|---|---:|
| F01 Vision QC Sentinel | Skor porsi/higiene/kesegaran dari foto talam | Spec + journey M03; 0 kode | Tidak ada `confidence`; ambang D2 belum dikalibrasi ahli gizi; tidak ada deteksi foto blur/gelap/talam kosong sebelum buang token; tidak ada feedback loop label supervisor → golden set | 1 |
| F02 SOP & Halal Copilot (RAG) | Jawaban bersitasi dari SOP/HACCP/halal | Spec; skill RAG agen terverifikasi | Korpus resmi D3 belum ada (hak pakai + versi); faithfulness belum diukur; risiko halal: jawaban salah = liabilitas agama — wajib mode `no_evidence` konservatif + larangan parafrase aturan halal tanpa kutipan verbatim | 1 |
| F03 Voice Kitchen Log | STT id-ID hands-free + ekstraksi terstruktur + triase gejala | Spec; batas 120 dtk/8 MB | Dapur bising: tidak ada uji WER pada kebisingan nyata; nama bahan lokal/dialek belum di-golden-set; konfirmasi TTS ada tapi koreksi suara ("bukan 62, 52") belum dirancang | 1 |
| F04 Invoice OCR-to-ERP | OCR nota → JSON + flag harga kontrak | Spec | Akurasi OCR nota tulisan tangan Indonesia belum dibuktikan; tidak ada confidence per field (yang rendah wajib sorot kuning untuk diketik ulang); pemetaan item nota → tabel bahan (D4 RESOLVED) | 1 |
| F05 Menu Planner 2-Mingguan | LLM pilih kombinasi + hitung gizi deterministik | Spec paling sehat (FR-2 deterministik) | D4 RESOLVED (CSV resmi terverifikasi) → `basis:"hitung"`; status kepatuhan menunggu ambang per porsi; belum ada preferensi rasa anak/tingkat sisa makanan (plate waste) sebagai sinyal iterasi menu | 1 |
| F06 Rantai Dingin Tracker | Deteksi pelanggaran suhu ≥ 15 mnt + PoD geofence 100 m | Spec; `security.py` siap pakai | Sensor nyata belum ada (Non-Goal firmware benar, tapi belum ada 1 vendor pun terkalibrasi); alert hanya webhook — belum ada eskalasi berjenjang (driver → kepala SPPG → dinas) bila tidak di-ack dalam X menit; prediksi "box akan melanggar dalam 30 mnt" (AI prediktif) belum ada | 1 |
| F07 NL-to-SQL Analyst | Tanya id-ID → SQL read-only → tabel + ringkasan | Spec dengan allowlist + timeout 10 dtk | Risiko terbesar produk: SQL salah yang *terlihat benar*. Belum ada penjelasan definisi ("porsi turun" = D13 belum resmi), belum ada "tampilkan cara hitung" wajib; anomali z-score > 3 belum dibedakan dari data kosong | 1 |
| F08 Aduan Triage | Klasifikasi + severity + deteksi klaster ≥ 3 gejala/24 jam | Spec dengan gate eksak | D14 padanan gejala ("mual" vs "eneg") belum disepakati epidemiologi; kanal WhatsApp resmi (WABA) belum ada; balasan standar untuk severity ≥ 3 wajib ditinjau tenaga medis, bukan LLM bebas | 1 |
| F09 Pelatihan Video/Audio | Teks modul → audio/video id-ID + kuis 3 soal | Spec; skill media agen terverifikasi (job video nyata selesai) | Konten pelatihan menyangkut keselamatan: kuis buatan LLM wajib lolos review ahli sebelum tayang; belum ada adaptasi per petugas (yang gagal topik X dapat remedial topik X) | 1 |
| F10 Platform: Cache + Router + RAG-Eval | Semantic cache cosine ≥ 0,95, router simple/complex, gate MRR 0,05 | Spec; belum jalan | Ini sebenarnya *produk di dalam produk*: tanpa F10, biaya token per SPPG tak terkendali dan regresi AI tak terdeteksi. Belum ada metrik biaya per SPPG per hari — padahal itu penentu harga langganan | 1 |

### Gap AI-first lintas fitur (yang tidak dimiliki satu fitur pun)

1. **Kalibrasi, bukan prompt.** Semua ambang (D2 skor QC, D12 suhu, D14 gejala, D19/D20
   sampling dan rasa) masih asumsi. Produk sellable butuh *kalibrasi terbukti*: minimal
   200 foto talam berlabel ahli gizi, 30 aduan berlabel, 25 pertanyaan analis berlabel —
   dijalankan sebagai golden set berversi sebelum pilot berbayar pertama.
2. **Biaya per keputusan.** Belum ada yang menghitung: 1 foto F01 = berapa rupiah token?
   1 hari 1 SPPG (3× foto QC + log suara + aduan) = berapa? Tanpa angka ini, harga
   langganan adalah tebakan. F10 harus mengekspos `cost_per_sppg_per_day` sejak hari pertama.
3. **Degradasi anggun.** Internet dapur MBG tidak stabil. P6 sudah menjanjikan retry 2×
   backoff 2/6 dtk → antrean review manual, dan M13 antrean offline — tetapi belum ada
   rancangan *store-and-forward* di perangkat (foto terkompresi lokal, kirim saat online,
   konflik idempotency-key sudah disiapkan F01 — bagus, pertahankan).
4. **Keamanan pangan adalah domain teregulasi.** Klaim "AI mendeteksi keracunan" tidak
   boleh dijual. Yang dijual: "sistem bukti dan eskalasi dini". Setiap materi pemasaran
   dan setiap label UI wajib memakai bahasa advisory (P4) — ini juga perisai hukum.
5. **Privasi anak dan pekerja.** M01 absen wajah dan M22 skor kru via video analytics
   adalah fitur paling berisiko secara hukum (UU PDP) dan relasi industrial. D17/D18
   (persetujuan biometrik) dan D32–D34 (skor → disiplin → PHK) belum terjawab.
   Rekomendasi keras: **jangan jual M01/M22/M24 pada versi pertama.** Jual bukti foto
   2-tap (M03–M07) yang persetujuannya jelas; biometrik dan skor kru tunda sampai ada
   dasar persetujuan tertulis dan hak banding yang berfungsi.

## 4. Gap operasional harian (dapur nyata, bukan demo)

| Area | Kondisi nyata dapur MBG | Yang belum dirancang |
|---|---|---|
| Konektivitas | Sinyal hilang saat jam masak; listrik padam | Mode offline penuh 1 shift (checklist + foto + log suara tersimpan lokal, sinkron malam) |
| Perangkat | HP Android murah, tangan berminyak/basah | Target: Android 10+, kamera saja; interaksi 1 tangan, tombol besar, suara sebagai input utama (F03 adalah fitur inti, bukan pelengkap) |
| Manusia | Kru berganti, literasi digital rendah, multi-bahasa daerah | Onboarding 15 menit per dapur; pelatihan F09 dalam aplikasi; bahasa id-ID + audio, bukan teks panjang |
| Waktu kritis | Jendela masak–antar–saji sempit (≤ 4 jam keamanan pangan) | Semua gate tidak boleh menambah > 5 menit per batch; alert suhu harus sampai ≤ 2 menit (sudah di F06 FR-2) |
| Eskalasi | Kepala SPPG tidak selalu pegang HP | Eskalasi berjenjang tak-terjawab: WA → telepon otomatis (TTS) → penanggung jawab wilayah |
| Bukti untuk negara | Audit BGN/dinas, laporan per SPPG per hari | Ekspor 1-klik: PDF/CSV rekap harian (verdict, suhu, PoD, aduan) bertanda tangan digital supervisor |
| Insiden | Dugaan keracunan = krisis, bukan tiket | Mode insiden M16: 7 langkah dapur, timer per langkah, semua tindakan tercatat; tombol ini tidak boleh terkubur menu |

## 5. Gap komersial (subscription readiness)

Pembeli MBG bukan dapur individual — pembelinya adalah **penyelenggara SPPG / yayasan /
dinas** yang mengelola banyak dapur. Maka unit langganan = per SPPG aktif per bulan,
dengan pengelola wilayah sebagai admin. Yang belum ada sama sekali hari ini:

| Blok komersial | Minimum sellable | Status |
|---|---|---|
| Multi-tenancy | `tenant_id` di semua tabel; isolasi data antar-SPPG; admin wilayah melihat dapurnya saja | BELUM ADA |
| RBAC | Peran: Kru, Supervisor, Kepala SPPG, Admin Wilayah, Auditor Dinas (read-only), Superadmin | BELUM ADA (baru `ADMIN_TOKEN` statis) |
| Billing | Plan per SPPG/bulan; metering panggilan AI (dari F10); invoice; masa tenggang; suspend tanpa hapus data | BELUM ADA (F10 Non-Goal "manajemen billing" — untuk produk, ini harus jadi Goal) |
| Onboarding | Registrasi SPPG, impor data sekolah & kru, kalibrasi awal (foto sampel, koordinat sekolah untuk geofence) | BELUM ADA |
| SLA & dukungan | Uptime API, p95 latency per endpoint (sudah di spec), kanal dukungan WA, status page | SEBAGIAN (latency), SLA belum |
| Kepercayaan institusi | Laporan audit immutable, ekspor bukti, retensi foto 30 hari (P4), kebijakan PDP tertulis | SEBAGIAN (P4), belum operasional |
| Harga | Butuh `cost_per_sppg_per_day` terukur (lihat §3) + margin; kandidat: per SPPG/bulan all-in dengan kuota AI wajar | BELUM BISA DIHITUNG |

**Urutan pembeli yang realistis:** (1) 3–5 SPPG pilot gratis terukur 30 hari →
(2) 1 penyelenggara wilayah berbayar (puluhan SPPG) dengan laporan audit sebagai alasan
membayar → (3) dinas/BGN sebagai pembeli dasbor agregat (F07). Jangan mulai dari dinas:
siklus pengadaan negara membunuh startup; mulai dari penyelenggara yang merasakan sakit harian.

## 6. Peta jalan AI-first menuju sellable (3 gerbang)

```mermaid
flowchart LR
  G1["GERBANG 1 — Bukti AI Benar<br/>F01 + F06 + F03 + audit trail A1-A5<br/>200 foto kalibrasi, 5 SPPG pilot"] --> G2["GERBANG 2 — Produk Harian<br/>offline, eskalasi, rekap audit,<br/>tenant + RBAC + metering F10"]
  G2 --> G3["GERBANG 3 — Langganan<br/>billing, SLA, F02/F05/F08 penuh,<br/>dasbor wilayah F07"]
```

- **Gerbang 1 (Bukti AI benar):** Implementasikan F01 + F06 + F03 di atas fondasi
  keamanan yang sudah ada, dengan A1–A5 (confidence, evidence, 2-tap, audit, eval).
  Tutup D2 dan D12 lewat kalibrasi ahli. Kriteria lulus: golden set F01 ≥ 80% cocok
  verdict manusia (sudah tertulis di F01 §9 — jalankan, jangan tulis ulang).
- **Gerbang 2 (Produk harian):** Mode offline 1 shift, eskalasi berjenjang, rekap
  audit harian 1-klik, multi-tenancy + RBAC, metering biaya per SPPG dari F10.
  Kriteria lulus: 5 SPPG memakai 14 hari berturut tanpa pendampingan, ≥ 90% shift
  tutup dengan bukti lengkap.
- **Gerbang 3 (Langganan):** Billing per SPPG, SLA tertulis, F02/F05/F08 versi penuh,
  dasbor wilayah F07. Kriteria lulus: 1 penyelenggara membayar 3 bulan berturut dan
  memperpanjang tanpa diminta.

Yang sengaja **ditunda** (ponytail — jangan bangun sekarang): M01 absen wajah,
M22 skor kru video, M24 disiplin otomatis, M17 pengalihan batch antar dapur,
F09 video generatif penuh. Semua itu bernilai jual rendah dibanding risikonya hari ini.

## 7. Keputusan yang harus diambil manusia (OPEN-QUESTION prioritas)

| ID | Keputusan | Menahan |
|---|---|---|
| D2 | Ambang skor QC per jenis menu (kalibrasi ahli gizi) | Gerbang 1 |
| D12 | Batas suhu resmi per jenis muatan (ahli keamanan pangan) | Gerbang 1 |
| D4 | Tabel AKG + gizi bahan lokal per 100 g (sumber resmi) — **RESOLVED 2026-11-30** | F05 sellable |
| D3 | Korpus SOP/HACCP/halal resmi + hak pakai | F02 sellable |
| D6 | Format & kanal resmi laporan ke BGN/dinas | Gerbang 3 |
| D17/D18 | Dasar persetujuan biometrik karyawan | M01 (ditunda) |
| BARU-E1 | Siapa pembeli pertama: penyelenggara SPPG atau dinas? | Harga & GTM |
| BARU-E2 | Harga per SPPG/bulan setelah `cost_per_sppg_per_day` terukur | Billing |

## 8. Yang dikerjakan pada sesi ini (bukti kode)

Fondasi Gerbang 1 ditanam sebagai kode teruji, bukan dokumen tambahan:

1. `kitchen-qc/app/config.py` — secret fail-closed di production (`KC_ENV=production`
   tanpa secret kuat → aplikasi menolak start), allowlist format upload eksplisit.
2. `kitchen-qc/tests/test_security.py` — test pertama repo: HMAC valid, signature
   dirusak, replay > 300 dtk, header hilang, dan penolakan secret default di production.
3. `kitchen-qc/app/ai_contract.py` — kontrak AI-first A1–A5 sebagai kode: setiap hasil
   AI wajib punya `confidence`, `evidence`, `model`, `prompt_version`; keputusan di
   bawah ambang otomatis `needs_review`; gerbang ganda (confidence + evidence).
