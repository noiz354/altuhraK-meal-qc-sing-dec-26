# F09 SPEC — Pelatihan Dapur: Video/Audio Multibahasa

> **Feature ID** F09 · **Spec** v0.2 · **Spec status** Draft · **Impl status** SPEC_ONLY
> **Owner** TBD · **Diperbarui** 2026-11-27 · **Layar** —
> **Endpoint** — · **Modul** —
> **Test** — · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & Sasaran
Ribuan petugas SPPG perlu pelatihan higiene/HACCP/alergen yang seragam dan murah. Fitur ini mengubah modul teks menjadi **audio narasi id-ID** + **video pendek** + subtitle + kuis singkat, dengan tracking penyelesaian per petugas.

## 2. Cerita Pengguna
- Sebagai petugas dapur, saya mendengarkan voice note "cuci tangan 6 langkah" sambil bekerja.
- Sebagai koordinator SPPG, saya melihat siapa yang sudah menyelesaikan modul + skor kuisnya.

## 3. Fungsional & Acceptance Criteria
- FR-1: `POST /v1/training/modules` (`{"judul":"Cuci Tangan 6 Langkah","teks":"<± 300 kata>","bahasa":"id"}`) → generate paket:
  `{"audio_uri":str,"transcript":str,"video_uri":str|null,"subtitle_srt":str,"kuis":[{"soal":str,"pilihan":[A..D],"jawaban":"A|B|C|D"}]}`
  - Given teks ± 300 kata bahasa Indonesia, When generate, Then: `transcript` cocok dengan narasi audio dalam toleransi **± 5%** jumlah kata; audio TTS id-ID durasi **120–180 detik**; `kuis` berisi tepat **3** soal dengan `jawaban` valid di antara `pilihan`.
  - Given permintaan video (opsional `video:true`), Then job **asynchronous**: respons awal **202** `{"job_id":...}`, polling `GET /v1/training/jobs/{id}` sampai `status:"done"` dalam **≤ 15 menit**, hasil video **≤ 60 detik** resolusi **≥ 720p** (`OPEN-QUESTION (D5)` batas API video).
  - Given `bahasa:"en"`, Then teks diterjemahkan dulu ke Inggris lalu narasi EN (fasultatif; di luar itu **400** `{"error":"bahasa_not_supported"}` untuk bahasa selain id/en).
- FR-2: `subtitle_srt` format SRT standar; setiap cue offset **± 0,5 detik** dari kata terkait pada `transcript`.
- FR-3: Progress petugas: `POST /v1/training/progress` (`petugas_id`, `module_id`, `skor_kuis 0..3`) → tersimpan; laporan penyelesaian per SPPG via `GET /v1/training/progress?sppg_id=`.

## 4. Data Model
`training_modules(id, judul, bahasa, teks, audio_uri, transcript, video_uri null, subtitle_srt, kuis jsonb, created_at)` · `training_jobs(id, module_id, status, error null)` · `training_progress(petugas_id, module_id, skor_kuis int, completed_at)`

## 5. Antarmuka
- `POST /v1/training/modules` (201) · `POST /v1/training/modules?video=true` (202) · `GET /v1/training/jobs/{id}` (200) · `POST /v1/training/progress` (201) · `GET /v1/training/progress` (200).

## 6. Pemetaan provider gateway (ADR-0010)
Serverless Inference: TTS (narasi id-ID) + chat (translate, kuis) + image & video (B-roll ilustrasi) · Object Storage (media hasil) · Managed PostgreSQL (modul + progress).

## 7. Non-Goals
- Editing video timeline manual. Pembuatan modul interaktif SCORM penuh. Subtitle lebih dari 2 bahasa.

## 8. Open Question
- `D5` batas/harga job video (global). `D1` model TTS/image/video (global). `OPEN-QUESTION (D15)` (baru): standar durasi & bobot kuis kelulusan pelatihan SPPG (asumsi sementara: lulus bila `skor_kuis ≥ 2` dari 3).

## 9. Verifikasi
Golden set 5 modul teks (masing-masing ± 300 kata): audio 120–180 dtk **5/5**; selisih kata transcript ≤ 5%; 3 soal per modul dengan kunci valid; 1 job video penuh (202 → done ≤ 15 menit, durasi ≤ 60 dtk, ≥ 720p dicek `ffprobe`); uji `bahasa:"jp"` → 400.

## 10. Pecahan Tugas
- [ ] Pipeline teks → narasi TTS id-ID + transcript (cek toleransi 5%)
- [ ] Generator 3 kuis + kunci (schema tetap)
- [ ] Job video async (submit → poll → simpan ke Object Storage) + subtitle SRT
- [ ] Progress petugas + laporan penyelesaian
- [ ] Golden set 5 modul + skrip ffprobe
