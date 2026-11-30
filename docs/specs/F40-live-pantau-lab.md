# F40 — Live pantau dapur (Lab)

> **Feature ID** F40 · **Spec** v0.2 · **Spec status** Draft · **Impl** PARTIAL (F11)
> **Owner** TBD · **Diperbarui** 2026-11-30 (sinkron AT-07) · **Layar** #screen-40 · Labs
> **Endpoint** `GET /v1/qc/live/policy|frames|{id}.jpg|{id}.mjpeg` (F11) · **Modul** `app/ml/m9_live_ladder.py`
> **Test** `test_ml_m9_live_ladder` + golden 20 · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`
> Ticket: `30-11-26-adopt-tickets/AT-07.md` (AT-07 tidak mengubah F40; F40 meneruskan F11)

## 1. Masalah & sasaran
Tile L2/L1 + frame 4:3 monitoring_only; verdict frame dilarang (I11).

## 2. Cerita pengguna
- Sebagai owner, saya memakai layar #screen-40 agar tile l2/l1 + frame 4:3 monitoring_only.

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).
- FR-2 [dihapus 2026-11-30, AT-07]: larangan kamera di area siswa dicabut.

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- `GET /v1/qc/live/policy|frames|{id}.jpg|{id}.mjpeg` (F11) (bila `—` berarti belum ada endpoint: state lokal mockup saja).

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set belum; test: `test_ml_m9_live_ladder` + golden 20; bukti demo: `docs/work/evidence/mockup-*.png`.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
