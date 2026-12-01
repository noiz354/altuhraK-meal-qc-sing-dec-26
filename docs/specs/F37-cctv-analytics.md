# F37 — CCTV analytics placeholder

> **Feature ID** F37 · **Spec** v0.2 · **Spec status** Draft · **Impl** FLAG
> **Owner** TBD · **Diperbarui** 2026-11-30 (sinkron AT-07 + AT-09) · **Layar** #screen-37 · Labs
> **Endpoint** — (flag `cctv_analytics`; tanpa penilaian orang) · **Modul** —
> **Test** `test_prototype_contracts.py` (toggle) · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`
> Ticket: `30-11-26-adopt-tickets/AT-07.md` (AT-09 tidak mengubah F37; `cctv_analytics` hanya diuji tidak mengubah output tile)

## 1. Masalah & sasaran
4 tile kamera placeholder; tidak menilai orang; pendukung, bukan bukti sah.

## 2. Cerita pengguna
- Sebagai auditor, saya memakai layar #screen-37 agar 4 tile kamera placeholder.

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).
- FR-2 [dihapus 2026-11-30, AT-07]: larangan penilaian orang/F37 pada F11 dicabut.
- FR-3 [dihapus 2026-11-30, AT-07]: larangan menilai higiene/kesegaran dari frame monitoring dicabut.

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- — (flag `cctv_analytics`; tanpa penilaian orang) (bila `—` berarti belum ada endpoint: state lokal mockup saja).

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set belum; test: `test_prototype_contracts.py` (toggle); bukti demo: `docs/work/evidence/mockup-*.png`.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
