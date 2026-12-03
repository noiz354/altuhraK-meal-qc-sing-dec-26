# F25 — Retake precheck tanpa model

> **Feature ID** F25 · **Spec** v0.1 · **Spec status** Draft · **Impl** BUILD
> **Owner** TBD · **Diperbarui** 2026-12-04 (precheck jadi advisory) · **Layar** #screen-10 · Dapur
> **Endpoint** `POST /v1/qc/photos` (precheck advisory + VLM) · **Modul** `app/ml/m1_vision_qc.py` + `app/adapters/llm_vision.py`
> **Test** `test_ml_m1_*` + blur-calibration · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & sasaran
Alasan blur/gelap/resolusi + 1 tindakan konkret + Ambil ulang.

**Revisi 2026-12-04 (keputusan owner): precheck bukan lagi vonis.** Sebelumnya
`precheck()` yang gagal langsung menghasilkan `verdict="retake"` dengan
`model="precheck"` dan **model tidak dipanggil** (`vision.calls == 0`). Akibatnya
foto low-texture — mis. selfie/wajah dengan latar gelap polos — divonis "foto
buram" padahal tajam, tanpa pernah dinilai VLM. Sekarang:
- `precheck()` tetap menghitung `gelap`/`blur` + dhash, tetapi hasilnya **advisory**:
  dikembalikan di field `reasons` untuk ditampilkan sebagai catatan.
- Penilaian tetap dilakukan **VLM** lewat registry provider (OpenRouter → Google
  Gemini sebagai cadangan). Verdict/confidence/evidence berasal dari model.
- Bila semua provider gagal: **502** `vision_gagal:<provider>=<error>; ...`
  (bukan verdict palsu, bukan `retake` karangan).

## 2. Cerita pengguna
- Sebagai kru dapur, saya memakai layar #screen-10 agar alasan blur/gelap/resolusi + 1 tindakan konkret + ambil ulang.

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- `POST /v1/qc/photos` → `{id, verdict, confidence, gate, evidence[], model, prompt_version, reasons[], dhash}`.
  `reasons` = alasan precheck (advisory); `model` = model VLM yang benar-benar menjawab.

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set belum; test: `test_ml_m1_*` + blur-calibration; bukti demo: `docs/work/evidence/mockup-*.png`.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
