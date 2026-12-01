# Sinkronisasi tiket adopt AT-01…AT-05 ke spec lama — 2026-11-30

Status: **Selesai** · Pemilik: agen (sesi 2026-11-30)
Terkait: `30-11-26-adopt-tickets/AT-01.md`…`AT-05.md` · `docs/specs/F05-menu-2mingguan-planner.md` · `docs/specs/F07-nl-to-sql-analyst.md` · `docs/specs/F06-rantai-coldchain-distribution.md` · `docs/specs/F03-voice-kitchen-log-triage.md` · `docs/specs/F41-voice-note-lab.md` · `docs/specs/F29-alert-eskalasi.md` · `docs/05-TRACEABILITY.md`

## 1. Tujuan

Menyinkronkan tiket adopt AT-01…AT-05 ke spec lama (`docs/specs/Fxx-*.md`) dan traceability tanpa mengubah status fitur — dengan catatan drift eksplisit.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/specs/F05-menu-2mingguan-planner.md` | Header v0.3; FR-0a (menu 1 porsi, skema `aktual/akg/selisih/capaian`); pecahan AT-01. Status tetap PARTIAL |
| `docs/specs/F06-rantai-coldchain-distribution.md` | Header v0.3; FR-0/FR-1 ditegaskan (ambang 3-status, incident explainable 4 elemen). Status tetap PARTIAL |
| `docs/specs/F03-voice-kitchen-log-triage.md` | Header v0.3; FR-2 ditulis ulang (template 2 kalimat server, bukan LLM; simpan→TTS). Status tetap PARTIAL |
| `docs/specs/F41-voice-note-lab.md` | Header v0.2; endpoint TTS + WAV 16 kHz dari jumlah sampel. Status tetap PARTIAL |
| `docs/specs/F29-alert-eskalasi.md` | Header v0.2; FR-1 ditulis ulang (kondisi/pengakuan/tingkat, prioritas leksikografis, panel "Semua normal" bersyarat). Status tetap PARTIAL |
| `docs/05-TRACEABILITY.md` | Baris F03/F05/F06/F07/F29/F41 diperbarui (endpoint + test + penanda v-spek + AT). §5 ditambah drift D1–D8. §6 ditambah `F07_NL_SQL_ENABLED`. §3 O03/X01 diperbarui. Status tidak diubah |
| `kitchen-qc/tests/test_api_layar_backend.py` | `test_01_menu_plan_unverified`, `test_01b_menu_plan_body_and_idempotency`: ekspektasi disesuaikan dari `akg_source:"unverified"` → `"akg.csv (Permenkes 28/2019) + tkpi.csv (TKPI 2017)"` dan `open_questions: ["ambang per porsi"]` |
| `docs/work/2026-11-30-sinkronisasi-tiket-adopt-at01-at05.md` | File ini |

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc .venv/bin/python -m pytest kitchen-qc/tests -q -p no:xdist --override-ini="addopts=" --no-header --tb=line
```
Hasil: **302 passed, 1 skipped, 2 warnings in 28.16s**

```bash
python3 scripts/verify_docs.py --fast
```
Hasil: **PASS: dokumen, link, spec, work log, traceability, flag, ikon, JS**

Perintah pertama yang mengandung `-p no:xdist` + `--override-ini="addopts="` wajib dipakai karena default pytest.ini mengaktifkan `-p no:xdist` + `-n 0` bersamaan yang konflik (pytest 9). Tanpa flag itu, 46 error `psycopg` muncul (test gagal karena data bersama, bukan karena kegagalan logika). Trace ke `localhost:4317` gagal (OTLP tidak berjalan) — tidak memengaruhi hasil test (warnings saja).

Test yang diperbaiki butuh 2 iterasi: pertama ekspektasi diganti dari `"unverified"` → nilai CSV, kedua `"ambang" in open_questions` diganti `any("ambang" in q for q in ...)` karena list berisi `"ambang per porsi"`, bukan `"ambang"`.

## 4. Keputusan

- **Status tidak dinaikkan** untuk semua F03/F05/F06/F07/F29/F41 — sesuai aturan `05-TRACEABILITY.md` §4 dan tiket AT-01…AT-05 sendiri (AC-4). Kode+test tidak yet membuktikan klaim seluruh tiket (skema incident, template TTS, state machine eskalasi belum ada di kode).
- **`test_01*` diperbarui, bukan dihapus** — ekspektasi lama (`"unverified"`) memang tidak benar lagi setelah AT-01; bukan test yang dihapus agar lulus.

## 5. Open question

- `D4/D11` — ambang per porsi (AT-01). Dampak: `akg_status` tetap `null`; status F05 tidak boleh naik.
- `D13` — read-only policy + allowlist final + apakah rilis ke pengguna (AT-02). Dampak: Slice 2-3 tetap di balik flag mati; status F07 tetap SPEC_ONLY.
- `D12` — ambang suhu + durasi + langkah eskalasi (AT-03, AT-05). Dampak: ambang `belum_diputuskan`/`sementara`; status F06/F29 tidak naik.
- `D9`/`TTS_MODEL` — golden set STT/TTS + model TTS terdaftar (AT-04). Dampak: `POST /v1/kitchen-logs/tts` menjawab 502/`provider_unavailable`; status F03/F41 tetap PARTIAL.

## 6. Yang dilewati (wajib bila ada)

- **Work log sinkronisasi ditulis setelah kerja** (tugas ini): diperbarui di file ini pada akhir sesi.
- Spec F07 dan F41 ditulis ulang penuh? — ditunda sampai owner memutuskan. Sinkronisasi F07 dilakukan sesi sebelumnya; F41 disinkronkan minimal (header).
- Tidak ada perubahan status di `05-TRACEABILITY.md` — sesuai keputusan.
- Tidak ada write ke `docs/FEATURE-FLAGS.md` (sudah memuat `F07_NL_SQL_ENABLED`).

## 7. Next step

- [ ] Kerjakan AT-03 Slice 2 (webhook → incident + `GET /v1/incidents/{id}`) dan update `05-TRACEABILITY.md` §2 F06 + drift D8 saat ada bukti.
- [ ] Kerjakan AT-04 (endpoint TTS `log_id` + template 2 kalimat) dan update `05-TRACEABILITY.md` §2 F03 + drift D6 saat ada bukti.
- [ ] Kerjakan AT-05 (`GET /v1/incidents?kelompok=aktif|riwayat`, ack atomic) dan update `05-TRACEABILITY.md` §2 F29 + drift D7 saat ada bukti.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F05 Menu planner | `kitchen-qc/tests/test_ml_m4_menu_at01.py::test_akg_list_matches_fixture` + `test_menu_assessment_computes_capaian` | Menu dinilai dari stub → kepatuhan AKG salah; owner salah putuskan revisi menu |
| F05 Menu planner | `kitchen-qc/tests/test_api_layar_backend.py::test_01_menu_plan_unverified` + `test_01b_menu_plan_body_and_idempotency` | `akg_source`/`open_questions` salah → klien membaca "unverified" sebagai sinyal ambang belum diputuskan |
| F06 Cold chain | `kitchen-qc/tests/test_ml_m7_coldchain.py::test_newton_predict_cools_toward_ambient` + `test_security.py::test_valid_signature_ok` | Alarm suhu tidak terkirim atau webhook kehilangan data → keamanan pangan tidak terverifikasi |
| F07 NL-to-SQL | `kitchen-qc/tests/test_nl_guard.py::test_nl_guard_rejects_drop` + `test_nl_sql.py::test_nl_guard_rejects_drop` | Query menulis lolos → data produksi rusak |
| F03 Voice log | `kitchen-qc/tests/test_api_f03_voice.py::test_voice_stt_failure_is_502_not_fake_success` | TTS/STT salah baca → log tidak terverifikasi dan juru masak tidak yakin |
| F29 Alert eskalasi | `kitchen-qc/tests/test_api_layar_backend.py::test_14_coldchain_hmac` | HMAC gagal → webhook coldchain palsu masuk |
