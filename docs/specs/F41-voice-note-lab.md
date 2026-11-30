# F41 — Voice note → log (Lab)

> **Feature ID** F41 · **Spec** v0.2 · **Spec status** Draft · **Impl** PARTIAL (F03)
> **Owner** TBD · **Diperbarui** 2026-11-30 (sinkron AT-04) · **Layar** #screen-41 · Labs
> **Endpoint** `POST /v1/kitchen-logs/voice` (F03 FR-1) · `POST /v1/kitchen-logs/tts` (F03 FR-2, AT-04) · **Modul** `adapters/llm_stt.py`, `adapters/llm_tts.py`
> **Test** `test_api_f03_voice` + `test_adapter_stt` · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`
> Ticket: `30-11-26-adopt-tickets/AT-04.md` (konfirmasi 2 kalimat template; WAV 16kHz ≤120 dtk dari jumlah sampel)

## 1. Masalah & sasaran
Rekam WAV 16kHz ≤120 dtk → antrean lokal; transkrip sebelum kirim.

## 2. Cerita pengguna
- Sebagai dapur, saya memakai layar #screen-41 agar rekam wav 16khz ≤120 dtk → antrean lokal.

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- `POST /v1/kitchen-logs/voice` (F03 FR-1) (bila `—` berarti belum ada endpoint: state lokal mockup saja).

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set belum; test: `test_api_f03_voice` + `test_adapter_stt`; bukti demo: `docs/work/evidence/mockup-*.png`.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
