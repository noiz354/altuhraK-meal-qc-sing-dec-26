# 02 — Domain Spec: Meal QC

Status: **Draft baseline** · Versi 1.0 · Diperbarui 2026-11-27
Sumber: `specs/F01..F10`, `specs/SEQUENCES.md`, `design-system/01-FITUR-DAN-LAYAR.md`,
`research/source/meal-qc-requirements.txt`, `archive/MEAL-QC-INFERENCE.md`.

Dokumen ini menetapkan **istilah, entitas, keadaan, dan invarian**. Kalau kode/spec/UI
bertentangan, invarian di §5 menang; konflik dicatat di `05-TRACEABILITY.md`.

## 1. Glosarium

| Istilah | Arti |
|---|---|
| **SPPG** | Satuan Pelayanan Pemenuhan Gizi — dapur penyedia makan sekolah (MBG). |
| **Batch** | Satu siklus masak–kirim–saji untuk satu SPPG pada satu tanggal/waktu. |
| **Ompreng** | Talam makan bersekat; satu ompreng = satu porsi siswa. |
| **Kuadran Q1–Q4** | Empat bagian ompreng (bukan jenis makanan). Sisa diukur per kuadran. |
| **Bukti** | Foto, voice note, atau catatan lapangan yang menunjuk batch/ompreng. |
| **AiResult** | Keluaran AI: `verdict`, `confidence`, `evidence[]`, `model`, `prompt_version`, `latency_ms`. |
| **Gate** | Aturan `auto` hanya bila evidence tidak kosong dan confidence ≥ ambang; selain itu `needs_review`. |
| **Sinyal** | Laporan lapangan (sisa tinggi, lauk asin, ompreng kurang, insiden). |
| **Keputusan** | Tindakan owner: revisi menu, alihkan sisa, atau buka insiden. |
| **Insiden** | Laporan gejala/kejadian yang butuh tindak lanjut; **bukan** vonis keracunan. |
| **Ledger / audit trail** | Rantai hash append-only: `record_id`, `event`, `prev_hash`, `row_hash`. |
| **ACK** | Konfirmasi petugas bahwa alert sudah ditindaklanjuti. |

## 2. Entitas

```mermaid
erDiagram
  SPPG ||--o{ BATCH : memasak
  SCHOOL ||--o{ BATCH : menerima
  BATCH ||--o{ EVIDENCE : "foto/voice"
  EVIDENCE ||--o| AI_RESULT : dinilai
  AI_RESULT ||--o{ AUDIT_EVENT : menulis
  BATCH ||--o{ SIGNAL : menghasilkan
  SIGNAL ||--o{ DECISION : "menjadi dasar"
  DECISION ||--o{ AUDIT_EVENT : menulis
  BATCH ||--o{ INCIDENT : "dapat memicu"
  INCIDENT ||--o{ AUDIT_EVENT : menulis
  SPPG ||--o{ MENU_PLAN : menyusun
```

| Entitas | Field minimum | Catatan |
|---|---|---|
| `SPPG` | `sppg_id`, `nama`, `kota` | Tanpa data siswa. |
| `SCHOOL` | `school_id`, `nama`, `kode` | Nama sekolah = PII terbatas yang diizinkan (P4). |
| `BATCH` | `batch_id`, `sppg_id`, `school_id`, `tanggal`, `porsi`, `status` | Satu batch satu sekolah; multi-sekolah = banyak batch. |
| `EVIDENCE` | `record_id`, `batch_id`, `quarter?`, `photo_uri`, `taken_at`, `idempotency_key`, `precheck` | Voice note: `audio_uri`, `transcript`, `urgency`. |
| `AI_RESULT` | `verdict`, `confidence`, `evidence`, `model`, `prompt_version`, `gate`, `latency_ms` | Kontrak `ai_contract.AiResult`. |
| `SIGNAL` | `signal_id`, `source`, `urgency`, `text`, `batch_id`, `created_at` | Sumber: dapur, sekolah, orang tua, medis. |
| `DECISION` | `decision_id`, `type`, `chosen`, `actor`, `evidence`, `created_at` | `type`: `menu | redistribute | incident`. |
| `INCIDENT` | `incident_id`, `batch_id`, `symptoms`, `reported_by`, `status` | Tanpa diagnosis medis. Cold-chain (AT-05): `coldchain_incidents` (`sensor_id`, `suhu_puncak`, `snapshot_ambang`, `kondisi`, `pengakuan`, `tingkat_eskalasi`) — satu jalur masuk AT-03. |
| `AUDIT_EVENT` | `seq`, `record_id`, `event`, `prev_hash`, `row_hash`, `created_at` | Append-only + trigger tolak update/delete. |
| `MENU_PLAN` | `plan_id`, `sppg_id`, `period`, `entries`, `constraints` | Gizi dihitung per 100 g dari `akg.csv`+`tkpi.csv` (D4 RESOLVED 2026-11-30); status kepatuhan `null` sampai ambang diputuskan. |

**Status implementasi:** `qc_records` + `audit_logs` (hash chain, trigger immutability) ada di
`kitchen-qc/app/store.py`. `INCIDENT` cold-chain ada sebagai `coldchain_incidents` + `coldchain_units`
(AT-05, `app/coldchain/store.py`; ia adalah implementasinya `INCIDENT` AT-03/AT-05).
Entitas `SIGNAL`, `DECISION` belum ada sebagai tabel di kode — hanya di UI prototipe dan spec.

## 3. Siklus ompreng

```mermaid
stateDiagram-v2
  [*] --> Dikirim: SPPG tutup batch
  Dikirim --> Diterima: sekolah konfirmasi
  Dikirim --> TidakDiterima: lewat batas waktu
  Diterima --> Dihitung: sisa Q1–Q4 dicatat
  Dihitung --> Dibalikin: ompreng diserahkan balik
  Dibalikin --> [*]: SPPG verifikasi jumlah
  TidakDiterima --> Dikirim: kirim ulang
```

Setiap transisi menulis satu `AUDIT_EVENT`.

## 4. Keadaan bukti & keputusan

```mermaid
stateDiagram-v2
  [*] --> Captured
  Captured --> Precheck: validasi blur/gelap/ukuran
  Precheck --> Retake: blur | gelap | resolusi rendah
  Precheck --> Analyzed: lolos precheck
  Analyzed --> Auto: evidence ada & confidence >= ambang
  Analyzed --> NeedsReview: evidence kosong | confidence < ambang
  Auto --> Persisted
  NeedsReview --> Persisted: manusia 2-tap
  Retake --> Captured: ulang foto
  Persisted --> [*]
```

```mermaid
stateDiagram-v2
  [*] --> Proposed: AI menyarankan
  Proposed --> Reviewed: owner membuka bukti
  Reviewed --> Recorded: pilih opsi + konfirmasi
  Reviewed --> Deferred: minta bukti tambahan
  Recorded --> Executed: tindakan dijalankan
  Executed --> Verified: hasil dicek
  Deferred --> Proposed: bukti baru
```

Insiden: `Reported → Triaged → Escalated → Closed`. **Dilarang** transisi langsung
`Reported → Closed` tanpa verifikasi.

## 5. Invarian (mengikat)

| # | Invarian | Konsekuensi |
|---|---|---|
| I1 | **Observasi ≠ kesimpulan.** Sisa Q4 bukan bukti selera, gizi, keracunan, atau fraud. | Copy UI dan AC tidak boleh menyimpulkan. |
| I2 | Tanpa `evidence`, hasil AI **tidak boleh** `auto`. | `ai_contract.gate()`. |
| I3 | Semua output AI **advisory**; keputusan di petugas. | Strip advisory di setiap hasil. |
| I4 | Tanpa nama/wajah siswa. Tanpa face recognition di server. | `siswa_ref` pseudonim; login staf = PIN + passkey perangkat (ADR-0007). |
| I5 | Sisa piring **bukan otomatis** layak donasi. | Butuh verifikasi suhu/waktu/kondisi. |
| I6 | Foto QC retensi **30 hari** lalu purge. | Lifecycle Object Storage. |
| I7 | Inferensi hanya lewat provider terdaftar (gateway kompatibel-OpenAI/Google). | P1; model lokal hanya bila owner menyetujui; tidak ada vendor lock-in. |
| I8 | Audit append-only dengan hash chain. | Update/delete ditolak trigger. |
| I9 | Unggahan idempoten. | `idempotency_key` unik; 2× kirim = 1 baris. |
| I10 | Status tidak pernah hanya warna. | Selalu teks/ikon. |
| I11 | **Frame pemantauan bukan bukti QC.** Frame `mode=monitoring` tidak pernah menghasilkan `auto`. Verdict dari frame hanya boleh bila golden verdict lulus (≥ 90% verdict sama + baseline confidence ≥ 0,70). **Diuji 2026-11-27: 6/15 verdict sama → tetap dilarang.** | `gate=monitoring_only`; verdict hanya dari foto sengaja (F01); bukti `specs/F11-GOLDEN-VERDICT.md` §4 |

## 6. Open questions

`D1` **RESOLVED** (model list 2026-11-17). Sisanya mengikat sampai dijawab.

| ID | Pertanyaan | Fitur | Status |
|---|---|---|---|
| D2 | Ambang skor/confidence per jenis menu | F01 | OPEN |
| D3 | Korpus SOP/HACCP/halal resmi + hak pakai | F02 | OPEN |
| D4 | AKG per usia + komposisi bahan lokal | F04, F05 | **RESOLVED (2026-11-30)** — sumber resmi: `akg.csv` Permenkes 28/2019 + `sumber/tkpi.csv` TKPI 2017 (1.146/1.146 kode vs PDF resmi; 83,6% sel cocok, selisih terdokumentasi) |
| D5 | Batas durasi/ukuran/harga job video & image | F09 | OPEN |
| D6 | Kanal/format integrasi BGN/dinas | F06, F07, F08 | OPEN |
| D7 | Jumlah foto ahli untuk kalibrasi awal | F01 | OPEN |
| D8 | Kebijakan versi dokumen di indeks RAG | F02 | OPEN |
| D9 | Target WER STT di dapur bising (asumsi ≤15%) | F03 | OPEN |
| D10 | Daftar supplier + harga kontrak | F04 | OPEN |
| D11 | Pembagian usia penerima per SPPG (target AKG) | F05 | **RESOLVED (2026-11-30)** — golongan ditentukan eksplisit per menu (kolom `jk, usia_min, usia_max` di `akg.csv`); golongan tidak ada → "data tidak tersedia", bukan asumsi campuran. Ambang per porsi (status kepatuhan) tetap OPEN — lihat AT-01 |
| D12 | Ambang suhu per jenis muatan (asumsi 8/60 °C) | F06 | OPEN |
| D13 | Definisi resmi “porsi turun” | F07 | OPEN |
| D14 | Definisi “gejala sama” untuk klaster aduan | F08 | OPEN |
| D15 | Durasi & bobot kuis pelatihan | F09 | OPEN |
| D16 | Baseline MRR golden set 50 | F10 | OPEN |
| D17 | Target waktu keputusan owner (baru 2026-11-27) | Produk | OPEN |
| D18 | Target p95 per endpoint (baru 2026-11-27) | Semua | OPEN |

Open question UX/teknis dipisah agar tidak mencampur keputusan produk:
`Q-UX1` ambang eskalasi N menit; `Q-UX2` `ompreng_id` manual vs turunan;
`Q-T1` Postgres vs SQLite untuk pilot (lihat ADR-0004).

## 7. Retensi & kepemilikan data

| Data | Retensi | Pemilik |
|---|---|---|
| Foto QC | 30 hari, auto-purge | SPPG |
| Frame live (`live_frames`, F11) | 30 hari, auto-purge + audit `frame_purged` | SPPG |
| Voice note | 30 hari (asumsi, samakan dengan foto — **belum diputuskan**) | SPPG |
| `qc_records` | selama kontrak | SPPG |
| `audit_logs` | ≥ 1 tahun (asumsi) | SPPG + dinas |
| Data siswa | **tidak disimpan** | — |

Retensi voice note dan audit ≥1 tahun belum masuk konstitusi → catat sebagai Q-DATA1/Q-DATA2
bila dipakai di kontrak pilot.

## 8. Dokumen terkait

- Aturan produk & metrik: `01-PRODUCT-SPEC.md`
- Kontrak API & data: `03-ARCHITECTURE-SPEC.md`
- Layar & state UI: `04-UX-SPEC.md`
- Alur 25 langkah: `specs/SEQUENCES.md`
