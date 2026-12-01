# F29 — Alert + eskalasi ACK

> **Feature ID** F29 · **Spec** v0.3 · **Spec status** Draft · **Impl** PARTIAL
> **Owner** TBD · **Diperbarui** 2026-12-01 (sinkron AT-05 + AT-13) · **Layar** #screen-14 (X01) · Lintas
> **Endpoint** `POST /v1/batches/{batch_id}/incidents` + `POST /v1/incidents/{id}/ack` + `GET /v1/incidents?kelompok=aktif|riwayat` (AT-05) + `PUT /v1/batches/{id}/waste` (`sumber_data`) + `GET /v1/stats/waste-aggregation` (AT-11/AT-13) · **Modul** `kitchen-qc/app/coldchain/` + outbox
> **Test** `test_api_layar_backend.py` sebagian · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`
> Ticket: `30-11-26-adopt-tickets/AT-05.md` (prioritas + pengakuan) + `AT-13.md` (waste/prediksi). Incident berasal hanya dari jalur AT-03 (bukan jalur kedua).

## 1. Masalah & sasaran
Banner CRITICAL + stepper 3 langkah + countdown Q-UX1 + konfirmasi hentikan eskalasi.

## 2. Cerita pengguna
- Sebagai petugas→kepala→dinas, saya memakai layar #screen-14 agar banner critical + stepper 3 langkah + countdown q-ux1 + konfirmasi hentikan eskalasi..

## 3. Fungsional & acceptance criteria

**Dipisah dari AT-05 (definisi gabungan; detail di AT-05 § Acceptance Criteria):**

- `kondisi` (berlangsung/pulih), `pengakuan` (belum/sudah), `tingkat_eskalasi` 0..N. Prioritas urutan leksikografis (severity, eskalasi, dampak, umur; `incident_id` sebagai pemutus). `severity` dihitung dari snapshot ambang terkonfigurasi (bukan ditebak); dampak = jumlah batch aktif per unit.
- Panel "Semua normal" hanya jika ambang aktif + setiap unit dengan pembacaan baru + tidak ada incident aktif + data segar (diputuskan server, field `ringkasan`, AC-5). Escalation tanpa kanal: status + entri outbox `eskalasi` saja; pengiriman push/SMS = tiket terpisah.
- Eskalasi eskalasi X dari `terdeteksi_pada`/kenaikan terakhir; tenggat di DB; update kondisional (job ganda hanya 1 kenaikan); `ack` konkuren → satu 200 + satu 409 + audit atomik.

- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- `POST /v1/batches/{batch_id}/incidents` + `.../{incident_id}/ack` + `POST /v1/webhooks/coldchain` (bila `—` berarti belum ada endpoint: state lokal mockup saja).

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set belum; test: `test_api_layar_backend.py` sebagian; bukti demo: `docs/work/evidence/mockup-*.png`.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
