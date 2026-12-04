# F44 — Face recognition server (FLAG, demo passkey)

> **Feature ID** F44 · **Spec** v0.2 · **Spec status** FLAG (2026-12-01, owner: semula LOCKED) · **Impl** FLAG
> **Owner** TBD · **Diperbarui** 2026-12-01 · **Layar** #screen-44 · FLAG
> **Endpoint** — (FLAG; wajah di server tetap dilarang P4; demo passkey perangkat saja, tanpa endpoint) · **Modul** —
> **Test** `test_passkey_lock_contract` (pin lock contract) · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`
>
> Perubahan 2026-12-01 (owner): LOCKED → FLAG. Artinya demo passkey perangkat boleh tampil; **pengenalan wajah di server tetap dilarang** (P4 tidak berubah) — passkey perangkat saja.

## 1. Masalah & sasaran
Wajah dicocokkan di backend — dilarang; pakai passkey perangkat.

## 2. Cerita pengguna
- Sebagai —, saya memakai layar #screen-44 agar wajah dicocokkan di backend — dilarang.

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- — (FLAG; tanpa endpoint — demo passkey perangkat saja, state lokal mockup; wajah di server tetap dilarang P4).

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set belum; test `test_passkey_lock_contract`; bukti demo: `docs/work/evidence/mockup-*.png`.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
