# F32 — Opt-out & realokasi porsi

> **Feature ID** F32 · **Spec** v0.1 · **Spec status** Draft · **Impl** FLAG
> **Owner** TBD · **Diperbarui** 2026-11-28 · **Layar** #screen-32 · Labs
> **Endpoint** — (flag `opt_out_realokasi`; tanpa endpoint) · **Modul** —
> **Test** `test_prototype_contracts.py` (toggle) · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & sasaran
Porsi tak diambil dialihkan; butuh keputusan dinas D6 sebelum nyata.

## 2. Cerita pengguna
- Sebagai owner, saya memakai layar #screen-32 agar porsi tak diambil dialihkan.

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- — (flag `opt_out_realokasi`; tanpa endpoint) (bila `—` berarti belum ada endpoint: state lokal mockup saja).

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
