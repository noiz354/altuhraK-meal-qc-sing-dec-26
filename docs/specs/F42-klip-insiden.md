# F42 — Klip insiden (Lab)

> **Feature ID** F42 · **Spec** v0.2 · **Spec status** Draft · **Impl** FLAG
> **Owner** TBD · **Diperbarui** 2026-11-30 (sinkron AT-09) · **Layar** #screen-42 · Labs
> **Endpoint** — (flag `incident_clip`; WebM ≤30 dtk, tanpa AI) · **Modul** —
> **Test** `test_media_module_contract` · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`
> Ticket: `30-11-26-adopt-tickets/AT-09.md` (F42 tidak diubah oleh AT-09; sanitizer XSS di AT-09/§3 berlaku untuk laporan)

## 1. Masalah & sasaran
Klip bukti mentah untuk ditinjau manusia; bukan bukti keracunan/gizi.

## 2. Cerita pengguna
- Sebagai kru, saya memakai layar #screen-42 agar klip bukti mentah untuk ditinjau manusia.

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- — (flag `incident_clip`; WebM ≤30 dtk, tanpa AI) (bila `—` berarti belum ada endpoint: state lokal mockup saja).

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set belum; test: `test_media_module_contract`; bukti demo: `docs/work/evidence/mockup-*.png`.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
