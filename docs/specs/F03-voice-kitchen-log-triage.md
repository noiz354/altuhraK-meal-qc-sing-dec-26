# F03 SPEC — Voice Hands-Free Kitchen Log & Triage

> **Feature ID** F03 · **Spec** v0.3 · **Spec status** Draft · **Impl status** PARTIAL
> **Owner** TBD · **Diperbarui** 2026-11-30 (sinkron AT-04) · **Layar** O02
> **Endpoint** `POST /v1/kitchen-logs/voice` (BUILD 2026-11-27) · `POST /v1/kitchen-logs/tts` (input `log_id`, AT-04) · **Modul** `adapters/llm_stt.py`, `adapters/llm_tts.py`
> **Test** `test_api_f03_voice` (9), `test_adapter_stt` (4) · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`
> Ticket: `30-11-26-adopt-tickets/AT-04.md` (template 2 kalimat; bukan LLM yang menyusun kalimat)

## 1. Masalah & Sasaran
Petugas dapur tangan penuh dan area basah — input keyboard tidak praktis. Fitur ini menerima laporan suara (id-ID), mengubahnya jadi log terstruktur (suhu, porsi, insiden, keluhan), membalas konfirmasi singkat via TTS, dan mentriase keluhan kesehatan untuk eskalasi cepat.

## 2. Cerita Pengguna
- Sebagai juru masak, saya melapor lisan "sup 62 derajat, porsi 412" dan sistem mencatat tanpa mengetik.
- Sebagai kepala SPPG, saya menerima eskalasi otomatis saat petugas melapor anak mual.

## 3. Fungsional & Acceptance Criteria
- FR-1: `POST /v1/kitchen-logs/voice` (multipart `audio`: ogg/wav/m4a, maks **120 detik** / **8 MB**, `sppg_id`) → STT id-ID (P1) → ekstraksi terstruktur.
  - Given audio id-ID "suhu sup enam puluh dua derajat, porsi empat ratus dua belas, nasi ayam", When diproses, Then respons berisi `{"suhu_c":62,"porsi":412,"menu":"nasi ayam","kategori":"operasional"}` — angka dalam BENTUK BILANGAN, bukan teks.
  - Given audio 121 detik atau 9 MB, Then **413** `{"error":"max_120s_8_mb"}`.
  - **Status implementasi:** durasi 120 dtk ditegakkan hanya untuk `wav` (dibaca via `wave` stdlib);
    `ogg`/`m4a` dibatasi ukuran 8 MB saja dan respons membawa `duration_checked:false`.
    `shortcut:` tambahkan probe ffprobe/mediabunny bila batas 120 dtk wajib untuk semua format.
  - Format di luar `ogg/wav/m4a` → **415**; STT gagal setelah 3 percobaan → **502** `{"error":"stt_gagal"}`
    (bukan transcript kosong yang tampak sukses).
  - Transkrip tidak membawa skor keyakinan, jadi `confidence=0.0` dan `gate` selalu `needs_review` (A1).
- FR-2: Konfirmasi TTS id-ID (P1) maksimal **2 kalimat** (redaksi AT-04: "Tercatat: {isi}. Catatan sudah disimpan.") — server menyusun dari template, **bukan LLM**. Durasi ≤ 15 dtk (usulan), audio tidak kosong dan dapat didekode. Isi log = transkrip tersimpan (setelah normalisasi angka/satuan); urutan simpan → TTS (AC-7); TTS gagal setelah log tersimpan tidak membatalkan log (AC-6). Detail: `30-11-26-adopt-tickets/AT-04.md`.
- FR-3: Triase keluhan kesehatan: ekstraksi `gejala[]`, `jumlah_korban`, `sekolah` → severity 1–4 (4 = suspek keracunan).
  - Given laporan "dua belas anak mual dan muntah di SDN 5", Then `kategori:"kesehatan"`, `severity:4`, dan webhook notifikasi dinas terkirim dalam **≤ 5 menit** (kode 200 dari penerima; kegagalan kirim → retry 3× lalu antre manual, P6).
  - Given ≥ 3 laporan gejala sama (mual/muntah/diare) pada sekolah sama dalam 24 jam, Then semua laporan mendapat `cluster_id` yang sama (deteksi klaster = tanggung jawab F08, kontrak field sama).
- FR-4: Latency p95 (suara → log JSON) < **30 detik**.

## 4. Data Model
`kitchen_logs(id, sppg_id, taken_at, audio_uri, transcript text, suhu_c numeric null, porsi int null, menu text null, kategori text check (operasional,kesehatan,insiden), severity int 1-4 null, cluster_id uuid null, model text, latency_ms int)`

## 5. Antarmuka
- `POST /v1/kitchen-logs/voice` (201) · `GET /v1/kitchen-logs?sppg_id=&date=` · `POST /v1/kitchen-logs/{id}/confirm` (koreksi manual petugas).

## 6. Pemetaan provider gateway
Serverless Inference: transcriptions (STT id-ID) + chat (ekstraksi) + TTS (konfirmasi) · Object Storage (audio, retensi 30 hari) · Managed PostgreSQL.

## 7. Non-Goals
- Identifikasi pembicara. Transkrip rapat panjang > 120 detik. Terjemahan antar bahasa daerah (di luar id-ID).

## 8. Open Question
- `D1` model STT/TTS persis. `OPEN-QUESTION (D9)` (baru): target kualitas STT di kebisingan dapur — word error rate maksimal yang disepakati dinas (asumsi sementara ≤ **15%** pada golden set 20 rekaman; nilai resmi belum ada → jangan dianggap lulus tanpa kesepakatan).

## 9. Verifikasi
Golden set 20 rekaman id-ID (10 operasional, 5 kesehatan, 5 angka): field angka (`suhu_c`, `porsi`) harus **100% tepat** pada 5 kasus angka; 5 kasus kesehatan → `severity:4` semua; uji batas 121 dtk/9 MB → 413; uji webhook eskalasi ≤ 5 menit (stopwatch).

## 10. Pecahan Tugas
- [x] Endpoint upload audio + validasi durasi/ukuran/format (`POST /v1/kitchen-logs/voice`)
- [x] Pipeline STT → ekstraksi JSON (schema FR-1) — normalisasi angka diserahkan ke model, belum diuji golden set
- [ ] TTS konfirmasi ≤ 2 kalimat
- [ ] Triase severity 1–4 + webhook eskalasi (HMAC P3)
- [ ] Golden set 20 rekaman + skrip cek field
