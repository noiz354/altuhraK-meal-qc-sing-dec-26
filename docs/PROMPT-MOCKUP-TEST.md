# Prompt: Terapkan Flow Diagram ke Mockup — Meal QC / MBG-SPPG

**2026-11-27 · versi 4 · ganti `PROMPT-MOCKUP-SELARAS-VISUAL.md` (v3)**

Tujuan: setiap alur di `docs/diagrams/*.svg` (render dari blok mermaid
di `docs/specs/SEQUENCES.md`, `docs/02-DOMAIN-SPEC.md`,
`docs/04-UX-SPEC.md`, `docs/design-system/01-FITUR-DAN-LAYAR.md`,
`docs/specs/F11-*.md`) benar-benar **terjadi dan bisa diklik** di
`mockup/` — bukan digambar ulang, bukan ditempel sebagai gambar
statis. Baca prompt ini **dengan dua skill aktif**:

| # | Skill ID | Kalimat terpicu | Apa yang wajib dilakukan dengan skill itu |
|---|---|---|---|
| 1 | `product-design-and-ux` (SUDAH DIMUAT, baca SKILL.md + `references/task-flows-and-state-models.md`, `references/interface-contracts-and-responsive-behavior.md`, `references/screen-state-inventory.md`) | “rancang alur, mockup, boleh tidak? state, recovery, handoff” | Tulis setiap layar sebagai **mesin state** (`@mermaid stateDiagram` + transition + recovery), bukan gambar. Setiap aksi: Entry point, Preconditions, Happy path, Cabang keputusan, State kosong/loading/error/offline/sukses, Batal/interupsi/retry. Turunkan `interface-contract.md` per layar (konten, kontrol, aksesibilitas, aksi, transisi, persistence, permission, reflow, telemetry, open decision). |
| 2 | `verification-methodology` (MUAT sebelum menulis baris) | “verifikasi, sebelum bilang selesai, pass/fail” | Ubah checklist §10–§11 menjadi kriteria pass/fail dengan perintah + nilai eksak (angka, kode status, jumlah baris, nama elemen + keadaan). Tanpa nilai harapan = `OPEN-QUESTION (D<n>)`, jangan anggap lulus. |

Dua skill itu **wajib disebut di laporan akhir** (nama skill + query
yang dijalankan bila relevan + hasil mana yang ditolak dengan alasan —
output tanpa catatan = diterima). Jangan memuat skill lain tanpa
alasan domain; jangan `npx skills add` ulang; jangan mengubah isi
`.agents/skills/`.

---

## 0. Konteks yang sudah diverifikasi (jangan diukur ulang)

**F11 fitur** (`docs/05-TRACEABILITY.md` + `docs/FEATURE-FLAGS.md`):

| ID | Nama | Status | Yang benar-benar jalan |
|---|---|---|---|
| F01 | Vision QC Sentinel | **BUILD** | `POST /v1/qc/photos` (auth `X-Api-Key`, maks 8 MB, precheck blur/gelap/HEIC). Output `AiResult` (tanpa evidence → `needs_review`). 74+ test termasuk golden 20 kasus. **Satu-satunya endpoint demo-ready.** |
| F02 | SOP & Halal Copilot (RAG bersitasi) | PARTIAL | `m2_rag` ada, tapi korpus SOP/halal belum ada (D3) — belum bisa menjawab dari dokumen nyata. |
| F03 | Voice kitchen log & triase | PARTIAL (FR-1 BUILD) | `POST /v1/kitchen-logs/voice` (STT id-ID via `adapters/llm_stt.py`, WAV ≤120 dtk) + perekam `media-capture.js` (WAV 16 kHz, IndexedDB, lazy-load). TTS konfirmasi 2 kalimat, triase otomatis, webhook → **belum dibangun**. |
| F04 | Invoice & gizi OCR → ERP | SPEC_ONLY | Hanya spec. Tidak ada kode OCR/faktur. |
| F05 | Menu 2-mingguan (alergen & budget) | PARTIAL | `m4_menu` ada (logika perencana); AKG per porsi dari CSV resmi (D4/D11 RESOLVED 2026-11-30); endpoint menu nyata (AT-01) belum ada. |
| F06 | Rantai dingin & distribusi (HMAC) | PARTIAL | `m7_coldchain` + library HMAC/`security.verify()` (anti-replay 300 dtk) ada; ambang suhu belum diputuskan (D12), endpoint webhook belum. |
| F07 | NL-to-SQL analyst | SPEC_ONLY | Hanya spec. Belum ada query builder / read-only policy. |
| F08 | Aduan ortu/sekolah triase | PARTIAL | `m3_triage` ada (klasifikasi urgensi), belum ada endpoint/pipeline aduan. |
| F09 | Pelatihan dapur video/audio | SPEC_ONLY | Hanya spec. Tidak ada modul pelatihan. |
| F10 | Platform: cache, router, RAG-eval | PARTIAL | `m8_eval` (evaluasi) saja; cache/router belum. |
| F11 | Live pantau dapur (snapshot adaptif T1) | SPEC_ONLY | Spec + ADR-0005 + golden set ukuran frame (20 kasus) + golden verdict (24 kasus → bukti verdict dari frame dilarang, 6/15). 0 endpoint, tanpa kamera nyata. |

**5 komponen level-requirement sudah BUILD:** foto→verdict, gate
confidence, precheck, audit hash-chain, HMAC. **Yang belum ada di kode:**
idempotency key, retensi 30 hari, alias endpoint `/v1/qc/checks`, JWT
multi-peran. Provider inferensi kini **provider gateway**
(`endpoint provider gateway terdaftar`, ADR-0010) — provider gateway **tidak punya**
embedding/rerank/TTS/decision router. Semua klaim lama “pendekatan lama” harus
diganti di render baru.

**Prototipe UI** (`docs/inspiration/`, statis, offline, tanpa build):
- **Web (Owner):** KPI sisa Q1–Q4, tren 7 hari, triase sinyal, sheet
  keputusan (revisi menu / alihkan porsi / insiden), jejak audit,
  4 state (live/loading/kosong/gagal). Data mock.
- **Dapur:** unggah foto Q1–Q4, rekam voice note, antrean offline,
  layar kunci passkey (simulasi).
- **Lapangan:** laporan sinyal dari sekolah (tautan/QR, bukan aplikasi penuh).
- **Labs:** 13 toggle eksperimen + 2 kartu terkunci; semua OFF default,
  label “Eksperimen · data simulasi”.
- Teknologi: HTML + CSS + JS murni, Chart.js/Lucide/Inter/Fira
  di-vendor; three.js 0.187.0 lazy-load (dapur 3D 6 zona, hanya zona
  Pengiriman berdata); `media-capture.js` lazy-load (perekam
  WAV/WebM → IndexedDB).

**13 Lab + 2 LOCKED** (`docs/FEATURE-FLAGS.md`, regsitry satu-satunya):

| Key | Isi demo | Kenyataan |
|---|---|---|
| `kitchen_cup`, `opt_out_realokasi`, `supplier_payout`, `quota_plans`, `fraud_detection`, `medical_portal`, `cctv_analytics`, `native_apps` | Papan skor, saklar realokasi, saldo simulasi, paket kuota, alert variance, kasus seed, tile CCTV, status link/QR | Semua mock/placeholder, tidak menyentuh data batch/API. `cctv_analytics` tidak menilai orang (risiko P4). |
| `kitchen3d` | Denah 3D 6 zona | Geometri fiktif; hanya 1 zona berdata. |
| `live_monitor` | Chip rung L2/L1 + “bukan bukti QC” | Tanpa kamera nyata. |
| `voice_note` / `incident_clip` | Perekam WAV ≤120 dtk / WebM ≤30 dtk | Rekam + simpan lokal saja; tanpa analisis AI (P1). |
| `passkey_login` | Layar kunci Dapur (Face ID/fingerprint + PIN) | Simulasi 0,9 dtk; tanpa WebAuthn nyata. Dipilih karena template biometrik tidak keluar perangkat. |
| `face_login_server` | — | **LOCKED (P4)**: face recognition di server dilarang — butuh DPIA/consent/liveness (ADR-0007). |
| `alt_provider` | — | **LOCKED (P1)**: model non-provider gateway = pelanggaran konstitusi (ADR-0010). |

Mockup `mockup/` sudah punya kerangka ini: sidebar 31 layar `00–30` +
`demo-data.js` satu sumber + hash routing `#screen-01…30` +
`localStorage mealqc.mockup.v1` + flag `mealqc.flags.v1`. **Jangan
tulis ulang dari nol** — lanjutkan folder yang sudah ada.

---

## 1. 26 alur flow diagram — apa yang wajib bisa diklik di mockup

Sumber blok mermaid: `docs/specs/SEQUENCES.md:1-732` (render:
`docs/diagrams/meal-qc-sequences-*.svg` + `sequences-*.svg`, 26 blok,
0 gagal). Setiap alur di bawah: **status → layar mockup → elemen yang
wajib diklik → event yang ditulis ke audit → catatan ⚠️ copy wajib**.
Tanpa 5 hal itu alur belum “diterapkan”.

| # | Alur (status) | Layar mockup | Elemen diklik → perilaku | Event audit |
|---|---|---|---|---|
| S01 | Ledger append + hash chain (PARTIAL) | 13 Verifikasi rantai | tombol `Verifikasi ulang` → utuh: chip `Rantai utuh` + jumlah baris; putus: `Rantai terputus di baris <id>` + baris ditandai | `verify_chain` (PASS/FAIL) |
| S02 | Capture zero-friction + gate (BUILD) | 09 QC foto | pilih foto → precheck dulu → blur/gelap → `retake` tanpa model; lolos → verdict + confidence + evidence; tanpa evidence → `needs_review` | `qc_result_created` |
| S03 | Terima bahan → gudang 3 zona (FAKE) | 11 Nota / 19 Jadwal | zona basah/dingin/ruang; FEFO; ⚠️ demo = simulasi | `bahan_diterima` |
| S04 | Batch cooking SOP (PARTIAL) | 09/19 | checklist langkah; blokir lanjut bila wajib terlewat | `sop_step_selesai` |
| S05 | Dispatcher fase 1 antar (FAKE) | 20 Pemberangkatan | urutan sekolah + jam; foto muat; 1 tap di gerbang | `muat`, `tiba` |
| S06 | Dispatcher fase 2 jemput (FAKE) | 06 Balikin | hitung kembali; selisih → event + laporan rusak; foto bongkar | `jemput`, `selisih` |
| S07 | Serah terima + TTD (FAKE) | 04 Terima | satpam cek jadwal; guru TTD digital | `serah_terima` |
| S08 | QC Q1–Q4 before/after (BUILD) | 01 Audit | pasangan foto per kuadran; <10 sampel/blur → `perlu verifikasi manual`; ⚠️ “Sisa bukan bukti selera siswa” (I1) | `evaluasi_menu` |
| S09 | Triase voice note (PARTIAL) | 02 Triase / 10 Retake | STT `<model STT terdaftar>`; urgensi; kata kunci gejala berat → eskalasi; ⚠️ jangan tanya “#siswa berapa?” vs sinyal | `laporan`, `eskalasi` |
| S10 | Action-to-Ack tiket (PARTIAL) | 02 Triase | tiket wajib ACK; tenggat tercatat; lewat → eskalasi ke Owner | `tiket_tertutup`/`eskalasi` |
| S11 | Pengalihan sisa → Food Bank (CUT) | 22 Pengalihan | jangan klaim “layak donasi”; ⚠️ “Sisa piring bukan otomatis layak donasi” (I5) | `pengalihan` |
| S12 | Re-optimasi menu (PARTIAL) | 03 Keputusan / 21 Dasar | 3 usulan + alasan; ⚠️ “Bukti belum cukup bila sampel sedikit” | `rencana_menu` |
| S13 | Alert → portal medis → trace (FAKE) | 14 Alert | klaster → peringatan dini + jumlah terpapar + konfirmasi IGD; **jangan tulis “keracunan”** (I1); portal = seed/tanpa identitas siswa | `dugaan_insiden` |
| S14 | Pencairan supplier (FAKE) | 25 Rekap | cek insiden aktif; tahan bila ada temuan; ⚠️ uang hanya simulasi | `pembayaran` |
| S15 | Auto-scheduling sidak (FAKE) | 12 Sidak | pilih kitchen berbobot risiko; sidak mendadak; temuan berat → perbaikan bertenggat | `sidak` |
| S16 | Siklus izin lokasi (FAKE) | 12 Sidak | status izin terlihat; ⚠️ pencabutan butuh konfirmasi Kepdinas | `status_izin` |
| S17 | Kitchen Cup (CUT) | 30 Labs | toggle `kitchen_cup`; ⚠️ “Tidak membantu keputusan harian owner” (Labs) | — (Labs) |
| S18 | Opt-out + realokasi (CUT) | 30 Labs | toggle `opt_out_realokasi`; sebelum batas → realokasi; lewat → ditolak | `realokasi` |
| S19 | Metering kuota (FAKE) | 29 Platform | cek sisa kuota; habis → kartu upgrade; ⚠️ jangan tampilkan angka menakutkan | `pemakaian` |
| S20 | Fraud price-to-portion (CUT) | 30 Labs | ⚠️ “Foto bukan bukti fraud tanpa faktur” (I1) | — (Labs) |
| S21 | Laporan harian ortu (CUT) | — | tidak ada layar; bila dibuka: filter alergi/halal | `profil` |
| S22 | Sampling 100 foto (CUT) | — | jangan klaim sampling massal | — |
| S23 | Mode swasta checklist (CUT) | — | pola checklist harian saja | `checklist` |
| S24 | Subsidi silang 3T (FAKE) | 19 Jadwal | kuota porsi terlihat per sekolah | `alokasi_subsidi` |
| S25 | Agen AI perizinan (CUT) | 26 SOP (stub) | ⚠️ “Agen mengusulkan, manusia memutuskan” (I3) | — |
| S26 | Live pantau T1 adaptif (SPEC_ONLY) | 30 Labs `live_monitor` | frame `monitoring_only`; ⚠️ I11 (golden 6/15 → verdict tetap dilarang) | `frame_stored` |

**Dampak ke mockup:** setiap layar 01–30 yang disentuh harus mampu
menjawab: (1) alur S mana yang ditampilkan; (2) event apa yang ditulis
ke audit bila tombol diklik; (3) catatan ⚠️ apa yang tersimpan di copy.
Alur CUT tidak perlu bisa diklik penuh — tapi jangan ditampilkan
layar “berfungsi” yang menutupi STATUS CUT itu.

---

## 2. State machine + invariant — diterapkan, bukan ditempel

Sumber: `docs/02-DOMAIN-SPEC.md:1-169` (ER + 3 state diagram +
I1–I11) dan `docs/04-UX-SPEC.md:97-130` (state wajib). Setiap layar
mockup wajib punya pasangannya di §5.

**Siklus ompreng** (`02-DOMAIN-SPEC.md:61-72`):
`Dikirim → Diterima → Dihitung → Dibalikin` + `TidakDiterima → Dikirim`
(kirim ulang). Setiap transisi menulis **satu** `AUDIT_EVENT` —
layar 04/05/06 harus membuktikan transisi itu bisa terjadi dan
teks statusnya berubah (badge `dikirim → diterima`, dll), bukan
sekadar tombol mati.

**Keadaan bukti & keputusan** (`02-DOMAIN-SPEC.md:76-104`):
`Captured → Precheck → (Retake | Analyzed → Auto | NeedsReview →
Persisted)` dan `Proposed → Reviewed → (Recorded | Deferred) →
Executed → Verified`; insiden `Reported → Triaged → Escalated → Closed`.
**Dilarang** transisi langsung `Reported → Closed` tanpa verifikasi;
dilarang `Auto` tanpa evidence.

**Invarian I1–I11** (`02-DOMAIN-SPEC.md:106-120`) adalah kontrak copy UI:

| # | Invarian | Konsekuensi untuk mockup |
|---|---|---|
| I1 | Observasi ≠ kesimpulan. Sisa Q4 bukan bukti selera/gizi/keracunan/fraud. | Alert: “Sisa tinggi bukan bukti selera…”. Jangan ada copy “siswa tidak suka” / “keracunan” / “fraud”. |
| I2 | Tanpa `evidence`, AI tidak boleh `auto`. | Verdict tanpa evidence → `needs_review` + chip. |
| I3 | Semua output AI advisory; keputusan di petugas. | Strip advisory verbatim di setiap hasil AI. |
| I4 | Tanpa nama/wajah siswa; tanpa face recognition server. | `siswa_ref` pseudonim (`A7F2`); staf = PIN + passkey perangkat (ADR-0007). |
| I5 | Sisa piring bukan otomatis layak donasi. | Pengalihan berlebih wajib “verifikasi suhu + kondisi fisik”. |
| I6 | Foto QC retensi 30 hari lalu purge. | Tampilkan tanggal kedaluwarsa di kartu bukti. |
| I7 | Provider: gateway terdaftar (tanpa lock-in). | **Jangan** tulis “pendekatan lama” di render baru; F02/F03-FR2/F10 terblokir provider. |
| I8 | Audit append-only hash chain. | Verifikasi rantai: “mendeteksi”, bukan “tamper-proof”. |
| I9 | Unggahan idempoten. | Dua kali kirim = satu baris (antrean menampilkan `idempotency_key`). |
| I10 | Status tidak pernah hanya warna. | Selalu teks/ikon (donat 0.72 + label; bar + persen). |
| I11 | Frame pemantauan bukan bukti QC. | Live pantau: label + `monitoring_only`; verdict hanya dari foto sengaja; golden 6/15 → tetap dilarang. |

**State wajib per layar** (`04-UX-SPEC.md:97-130`): kosong = ikon + satu
kalimat + satu aksi; memuat = skeleton + `aria-busy` bukan spinner;
galat = pesan dekat sumber + `Coba lagi`; `needs_review` = chip
`Perlu verifikasi` + alasan gate, aksi owner tetap aktif; offline =
chip `MENUNGGU SINKRON`/`SINKRON`/`GAGAL` + antrean terlihat; retake =
alasan (`blur`/gelap/resolusi) + satu tindakan; pemantauan = label
`Pemantauan — bukan bukti QC` + chip rung.

---

## 3. Kontrak A1–A5 + pola keputusan — diterapkan

`04-UX-SPEC.md:150-158`; bukti di `inspiration/README.md:49-61`;
keputusan pola di `docs/work/2026-11-28-mockup-product-design/07-pattern-selection.md`.

| Pola | Bukti | Penerapan wajib |
|---|---|---|
| **A1 Sheet + aksi + sukses** | 8.32.59, 8.34.34 (1), 8.36.14 | sheet konfirmasi, **satu** tombol primer, layar sukses lingkaran hijau |
| **A2 State komponen** | 8.36.06 (2), 8.36.06, 8.36.11, 8.36.12 (2) | default/focus/error/disabled, skeleton shimmer (bukan spinner), kosong, toast hitam |
| **A3 Ringkasan dulu** | 8.36.32 (2), 8.35.39 | alert → KPI → tren → tabel → audit; jangan lompat ke detail |
| **A4 60/30/10** | 8.35.05 | netral dominan, satu aksen, status + teks/ikon; aksen hanya fill/ikon, teks kecil selalu token netral |
| **A5 Motion hemat** | 8.36.49 | stagger 80–120 ms, hormati `prefers-reduced-motion` |

Keputusan pola (`07-pattern-selection.md`): Q1–Q4 sebagai kartu 2×2
(bukan select — select butuh 2 tap, tidak bisa scan banding); triase
2-tap tutup (bukan swipe/hold — keyboard tidak bisa; 1-tap+undo ditolak:
irreversible tanpa jejak); keputusan via panel bukan redirect halaman
penuh (kehilangan konteks batch — deep-link diatasi via hash re-entry
yang sudah ada); tabel nota `overflow-x:auto` bukan ubah kolom
(menumpuk merusak scoping angka vs qty); status tidak hanya warna;
advisory selalu terlihat bukan tooltip (tooltip hilang saat cetak/akses).

**Prinsip UX yang mengikat** (`04-UX-SPEC.md:10-18`): bukti dulu baru
dekorasi; satu tindakan utama per layar (≥44px; Dapur 64px tangan basah);
AI advisory selalu berlabel; status tidak pernah hanya warna; offline
terlihat (antrean tidak disembunyikan di menu); tanpa PII siswa.

---

## 4. Per layar — visual + perilaku wajib (17 layar + 25 flow mockup)

Sumber AC: `docs/design-system/01-FITUR-DAN-LAYAR.md:1-336`. Wireframe
low-fi 17 layar: `wireframes.html` — struktur + keadaan wajib + satu aksi
utama per layar; warna/token tetap di `00-MASTER.md`, **bukan** visual final.

| ID | Apa yang terlihat | Perilaku wajib (bukan dekorasi) |
|---|---|---|
| O01 Audit Q1–Q4 | 4 kartu bukti foto (satu per kuadran) + chip status + strip advisory oranye muda kiri orange. Tombol biru `Tandai Menu Perlu Revisi`. | Buka langsung `#screen-01`; reload mempertahankan layar; sampel <10 → chip `Sampel <10`; confidence < ambang (D2) → `Perlu verifikasi` tapi tombol tetap aktif dengan konfirmasi. |
| O02 Triase | Daftar baris rapat 36px urut CRITICAL merah → WARN kuning → INFO biru. Filter 3 chip di atas. Tiap baris sumber + jam mono. | **2-tap tutup**: tap 1 minta konfirmasi, tap 2 menutup (audit dapat diinspeksi). Swipe/hold ditolak — keyboard tidak bisa. |
| O03 Menu | Atas: bar chart batang menurun + label angka di batang. Bawah: tabel menu · sisa 7 hari · biaya · alergen. Dua baris usulan + chip kartu AKG. Tombol `Pilih menu & kirim ke dapur`. | Capaian AKG dari CSV resmi (D4 RESOLVED); status kepatuhan menunggu ambang per porsi. Label nilai langsung di batang. |
| SC01 Terima | Stepper `− 118 +` besar, 3 radio Kondisi, baris selisih `−2` chip kuning. Tombol `Konfirmasi terima`. Strip offline kuning muda bila tak ada sinyal. | Selisih (dikirim 120 − diterima 118) jadi `selisih_terima` chip WARN. Offline → antrean, chip `MENUNGGU SINKRON` ≤200 ms. |
| SC02 Hitung | Grid 2×2 kuadran mono, baris Total `75%` mono, tombol `Simpan` mati abu + alasan terlihat. | Tiap nilai tersimpan terpisah (bukan rata-rata). 1 kuadran terisi → chip `Sampel <4`, simpan tetap boleh. |
| SC03 Balikin | Diterima/Dihitung mono, field dibalikin, strip `Selisih 3 ompreng — temuan, bukan blokir` kuning muda (bukan error merah). | Selisih = temuan, **bukan** error input; status tetap bisa ditutup. |
| SC04 Antrean | Baris thumbnail + nama file + ukuran, chip `MENUNGGU/GAGAL/SINKRON`, `retry 1/2`, `Coba lagi`, `Sinkron semua` biru. Badge jumlah di atas. | Baris berubah `SINKRON` satu per satu; badge mengumumkan `2 bukti menunggu` via `role="status"`, bukan angka telanjang. Antrean selalu terlihat, tidak di menu. |
| SC05 Pantangan | Daftar `A7F2` mono + chip kategori (alergi merah muda lembut, non-halal biru). Input ref + 3 chip dipilih. **Tidak ada field nama.** | Alergi = FAIL-soft + `Wajib dicek sebelum distribusi`. Tanpa nama/wajah siswa (I4, P4). |
| SC06 Onboarding | Grid 4 slot foto 2×2 centang hijau / `Belum ada`, indikator `3/4`. Tombol `Ajukan verifikasi` abu-mati + alasan `foto operator belum ada`. | 3/4 slot → tombol disabled **dengan alasan**, bukan tombol mati tanpa penjelasan. **Tidak ada** field KTP/SIM. |
| D01 QC foto | Kotak kamera garis putus, tombol `Ambil foto`, verdict chip + temuan + strip advisory (confidence, model, prompt_version). | Blur → chip `Foto perlu diulang` + alasan (`blur`/`gelap`); **tanpa panggilan model**. Setiap verdict: strip advisory verbatim. |
| D02 Retake | Thumbnail gagal + alasan mono `blur` + kotak panduan 1 kalimat konkret `Dekatkan kamera, tahan 1 detik` + `Ambil ulang`. | Satu tindakan konkret (bukan kalimat umum). `vision.calls == 0` untuk retake. |
| D03 APD | 4 checklist (kepala/masker/sarung tangan/celemek) chip hijau terpakai / merah tidak. Kotak timelapse + `Ambil snapshot`. | Item tidak terpakai: ikon `warning-circle` + teks, bukan hanya merah. Penilaian APD wajib lewat provider gateway terdaftar vision (P1); kamera tidak ada → WARN + input manual. |
| D04 Nota | Kotak foto nota, tabel baris (Beras 50kg), chip hijau/kuning `Perlu dicek`, `Koreksi` per baris, total `— belum final`. | F04 SPEC_ONLY; total tidak final sampai dikonfirmasi; OCR simulasi + koreksi manual. |
| D05 Live pantau | Frame 4:3 gelap + chip `L2` + teks `Pemantauan — bukan bukti QC`, interval/byte + antrean, ghost `Lihat langsung · 60 dtk`, tombol mati bila rung rendah. | 7 state (`04-UX-SPEC.md:109-119`); chip rung + teks interval; `Analisis frame ini` hanya bila long edge ≥480; frame `monitoring_only` tidak pernah `auto` (I11). |
| A01 Sidak | 3 kartu sekolah (prioritas merah, terlalu bagus kuning, acak biru), kotak alasan stratifikasi, `Jadwalkan sidak`. | Alasan pemilihan tampil eksplisit (mis. “Skor konsisten tinggi 14 hari”). |
| A02 Rantai | Blok mono: chip `Rantai utuh` hijau + `500 baris diperiksa`, 3 baris seq + hash pendek, ghost `Verifikasi ulang`, strip `mendeteksi — bukan tamper-proof`. | Utuh → chip + jumlah baris; terputus → chip FAIL + `Rantai terputus di baris <id>`, baris ditandai. **Klaim “tamper-proof” dilarang** (I8). |
| X01 Alert | Banner merah `CRITICAL` + hitung mundur, stepper 3 chip `1 Petugas → 2 Kepala → 3 Dinas`, Dikirim/ACK jam mono, biru `Konfirmasi tindak lanjut`. | Level 1 tidak di-ACK dalam N menit → level 2 terkirim, stepper `Eskalasi`. N belum diputuskan (`OPEN-QUESTION Q-UX1`); tombol 44px. |

Layar mockup 16–25 (pendaftaran SPPG/sekolah, rute, jadwal,
pemberangkatan, dasar keputusan, pengalihan, supplier, nota, rekap)
mengikuti kolom perilaku tabel §1 S03–S07/S14/S24. Layar 26–29 adalah
stub SPEC_ONLY (F02/F07/F09/F10 + chip `OPEN-QUESTION`) — **jangan**
dibangun ulang menjadi “berfungsi”.

---

## 5. Bacaan wajib per layar → skill diterapkan (jangan dilompat)

Sebelum menyentuh layar apapun, baca penuh file di bawah (kecuali
dicentang). Laporkan skill yang dimuat + hasil yang ditolak.

| Layar mockup | Bacaan wajib |
|---|---|
| 01 | `01-FITUR-DAN-LAYAR.md` §O01; `SEQUENCES.md` §S08; `04-UX-SPEC.md` A1/A3 |
| 02 | `01` §O02; `SEQUENCES` §S09–S10; `07` keputusan 2-tap |
| 03 | `01` §O03; `SEQUENCES` §S12; §S11 (food bank) |
| 04–06 | `01` §SC01–SC03; §S05–S07; `04-UX-SPEC.md` offline |
| 07 | `01` §SC04; `04-UX-SPEC.md` §5 offline; `LIVE-STREAMING.md` histeresis/antrean |
| 08 | `01` §SC05; `02-DOMAIN-SPEC.md` I4 |
| 09 | `01` §D01; `SEQUENCES` §S02/S08; `specs/F01-vision-qc-sentinel.md` |
| 10 | `01` §D02; §S02 (precheck tanpa model) |
| 11 | `01` §D04; `SEQUENCES` §S03 |
| 12 | `01` §A01; `SEQUENCES` §S15–S16 |
| 13 | `01` §A02; `SEQUENCES` §S01; I8 |
| 14 | `01` §X01; `04-UX-SPEC.md` §5.1; §S13 |
| 15 | `01` §SC06 |
| 16–25 | §S03–S07; `demo-data.js` |
| 26–29 | F02/F07/F09/F10 spec + `OPEN-QUESTION` terkait (D3/D5; D4 RESOLVED 2026-11-30) |
| 30 | `FEATURE-FLAGS.md` (semua) + §7 prompt ini |

Urutan baca yang mengikat sebelum menulis mockup: `00-CONSTITUTION.md`
→ `02-DOMAIN-SPEC.md` §5 (I1–I11) → `04-UX-SPEC.md` → `00-MASTER.md` →
`01-FITUR-DAN-LAYAR.md` → `SEQUENCES.md` §1 (S01–S26). Lebih detail
tentang 11 aktor + 25 layar M01–M25 + CCTV (hasil baca arsip penuh):
`PROMPT-MOCKUP-SELARAS-VISUAL.md` §14–§16.

---

## 6. Motion, aksesibilitas, kontras — diterapkan

- Motion A5: stagger 80–120 ms untuk baris/kartu baru; hover 150–200 ms;
  sheet 250 ms `cubic-bezier(.2,0,0,1)`; `prefers-reduced-motion`
  mematikan animasi; jangan animasikan `width`/`height`.
- Target sentuh ≥44px (Dapur 64px); jarak ≥8px; fokus outline 2px
  `#2563EB` offset 2px — `outline:none` dilarang; badge async
  `role="status" aria-atomic="true"` + teks bermakna; ikon SVG (bukan
  emoji); label field selalu terlihat; toggling status tidak hanya warna.
- Kontras teks ≥4.5:1; aksen hanya fill/ikon; teks kecil selalu token
  netral (`04-UX-SPEC.md:141-148`).
- Patuhi `00-MASTER.md` §9 checklist 12 poin.

---

## 7. Verifikasi — pass/fail, bukan saran (`verification-methodology`)

Setiap baris adalah kriteria pass/fail. Tanpa angka harapan = `OPEN-QUESTION`.

### 7.1 Nol jaringan — bukti, bukan janji

- [ ] `rg -n "fetch\(|XMLHttpRequest|WebSocket|http://|https://" *.js *.html` → **harus kosong**
- [ ] CDN/font web/Tailwind/React/icon internet → hanya SVG inline, font vendor lokal (`rg "fonts.googleapis"` kosong)
- [ ] `localStorage` satu-satunya state (`mealqc.mockup.v1` + `mealqc.flags.v1`); reload tidak menghilangkan data demo

### 7.2 Semua layar bisa diklik (flow §1)

- [ ] Buka via `python3 -m http.server`, klik semua 30 layar, selesaikan 7 alur §11
- [ ] Alur 0 pertama: SPPG (16) → sekolah (17) → rute (18) → jadwal 1 hari (19) → berangkatkan batch (20) → guru: terima → hitung → balikin (04–06) → Owner: audit berubah (01). **Kalau alur ini putus di satu layar, mockup gagal.**
- [ ] Guru: terima → hitung sisa → balikin satu batch, lalu lihat perubahannya di layar Owner
- [ ] Owner: tandai revisi menu dari layar audit, terlihat di keputusan menu
- [ ] Alert FAIL muncul → konfirmasi menghentikan stepper eskalasi → tercatat di audit
- [ ] Matikan internet (DevTools offline): semua aksi tetap jalan, masuk antrean, chip `Menunggu sinkron` muncul
- [ ] Reload di tengah jalan: antrean dan pantangan tetap ada (localStorage)
- [ ] Auditor: verifikasi rantai utuh → PASS; buka rantai yang terputus → FAIL + nomor baris

### 7.3 Visual — screenshot vs `docs/inspiration/screenshots/`

- [ ] Screenshot sendiri tiap layar yang disentuh (`python3 -m http.server` + Chrome DevTools, 1440px & 390px), bandingkan dengan PNG yang dipetakan di `PROMPT-MOCKUP-SELARAS-VISUAL.md` §2–§3. Setiap visual yang tidak menyerupai screenshot yang relevan wajib dijelaskan di laporan — *“tidak lihat” bukan alasan*. Cantumkan **path screenshot baru** di laporan.
- [ ] Satu screenshot per state: Normal, Memuat, Kosong, Gagal — tunjukkan empat gambar itu; kalau kosong/gagal tidak ada di layar, nyatakan. Tiga state itu wajib ada di setiap layar per §2.
- [ ] Verifikasi konten: kontras ≥4.5:1, status + teks/ikon (I10), label field terlihat, fokus Tab selalu terlihat, tidak ada emoji sebagai ikon (semua SVG). Patuhi checklist 12 poin `00-MASTER.md` §9.

### 7.4 Screenshot basi (S1–S5) — harus diuji ulang

| ID | Selisih | Perintah |
|---|---|---|
| S1 | `labs-flags.png` bertuliskan “P1 (pendekatan satu-vendor lama)” / “seluruh inferensi wajib pendekatan lama” (sudah provider gateway, ADR-0010) | **Ambil ulang** semua screenshot yang memuat teks penyedia. |
| S2 | `voice-recorder.png` menampilkan tombol “Simpan ke antrean” (tidak ada di kode) | Buktikan ada di kode yang berjalan, atau hapus dari dokumen. |
| S3 | Mobile pakai segmented control 3 peran di atas | Putuskan satu: bottom nav ≤5 (sesuai skill) atau segmented (sesuai screenshot). Tulis keputusan + alasan di laporan. |
| S4 | `owner-mobile.png` memotong judul alert (“Q4 SDN 05 di bawah…”) | Buktikan tidak terpotong di 390px, atau ubah jadi judul pendek + detail (seperti `dapur-mobile.png`). |
| S5 | `labs-flags.png` + `voice-recorder.png` tanpa label `Mode simulasi` | Tambahkan label, atau catat pengecualian beralasan. |

### 7.5 Teknis + dokumentasi

- [ ] Tab keyboard dari awal sampai akhir: fokus selalu terlihat, tidak ada jebakan fokus
- [ ] `node --check` setiap file `.js`
- [ ] `python3 scripts/verify_docs.py --fast` → PASS (pytest + mermaid)
- [ ] Bandingkan token warna/font dengan `docs/design-system/00-MASTER.md`: tidak ada duplikat, tidak ada nilai baru yang tidak tercatat
- [ ] Sebutkan di laporan: skill mana yang dimuat, query apa yang dijalankan, dan hasil mana yang **ditolak** (dengan alasan)
- [ ] Tabel pemetaan **nomor prompt (1–25) → layar di `mockup/` (`01..30`)**. Setiap nomor prompt wajib menunjuk tepat satu layar. Nomor tanpa pasangan = pekerjaan belum selesai.

### 7.6 Laporan akhir wajib

- [ ] Tabel `Screenshot | cocok / menyimpang | alasan`
- [ ] Tabel `Alur S01–S26 | diterapkan di layar <n> | bukti (tombol/event apa) | masih menyimpang (bila ada)`
- [ ] Daftar tombol mati: **tidak ada** (setiap tombol harus mengubah state yang terlihat)
- [ ] `OPEN-QUESTION (D<n>)` untuk setiap nilai yang belum diputuskan + dampaknya
