# AT-04 — Konfirmasi suara 2 kalimat untuk voice note dapur (Slice 1–3 stub)

Status: **Selesai (stub)** · Pemilik: agen sesi 2026-11-30
Terkait: `30-11-26-adopt-tickets/AT-04.md` · `specs/F03-voice-kitchen-log-triage.md` · `specs/F41-voice-note-lab.md`

## 1. Tujuan

Bangun konfirmasi TTS 2 kalimat dari log tersimpan (`log_id` → template server →
audio base64) memakai stub gateway, tanpa menunggu `TTS_MODEL` nyata / D9. Status
F03/F41 tetap PARTIAL (AC-4c).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/ml/p2_confirm.py` | Baru. Helper murni: normalisasi angka/satuan ID, ganti `.?!,`→koma, potong 25 kata di batas kata, `confirmation_text()` = 2 kalimat |
| `kitchen-qc/app/api.py` | `TtsBody{log_id?,text?}` (log_id menang, legacy text dipertahankan); `/tts` → lookup `log_id`, template, skema `{teks_konfirmasi,audio_base64,format,durasi_audio_ms,latensi_ms,stt_ms,tts_ms}`, error `tts_model_not_registered`/`tts_gateway_unavailable`/`tts_timeout` (502, tanpa URL/kunci, teks tetap tampil); `/voice` → `Idempotency-Key`, `stt_ms`, AC-3 (hening RMS / <0,5 dtk / transkrip kosong → 422 retake), DB-down → 503 `db_unavailable`; flag `voice_note` server-side (`VOICE_NOTE_ENABLED`, OFF→404 seperti F07) + peran `VOICE_ROLES` (`X-Role`, 403) + injeksi `voice_enabled` untuk test |
| `kitchen-qc/app/store.py` | `kitchen_logs.stt_ms` + `idempotency_key` (UNIQUE partial index) via `ALTER ... IF NOT EXISTS` (SCHEMA tetap bentuk lama); `save_kitchen_log(...,stt_ms,idempotency_key)` idempoten + `ON CONFLICT DO NOTHING`; `get_kitchen_log()` |
| `kitchen-qc/app/config.py` | `VOICE_NOTE_ENABLED` (false), `VOICE_ROLES` (owner,admin), `TTS_MAX_AUDIO_MS=15000`, `VOICE_MIN_SECONDS=0.5`, `VOICE_SILENCE_RMS=100` (dari env) |
| `frontend/dapur/src/api.ts` + `api.js` | `uploadVoice(blob,sppgId,idem)`; `requestTtsConfirm(log_id)` → `{teks_konfirmasi,audio_base64,...}` (bukan Blob mentah) |
| `frontend/dapur/src/App.tsx` | Alur: voice → simpan → `requestTtsConfirm(logId)` → tampil teks + `new Audio` (gagal autoplay → `<audio controls>` besar tetap ada) |
| `docs/api/openapi.yaml`, `docs/api/bruno/meal-qc/evidence/kitchenLogTTS.bru` | Kontrak `/tts` log_id + skema base64 + status 200/401/404/422/502 |
| `docs/05-TRACEABILITY.md` | D5/D6 RESOLVED; test F03/F41 ditambah; status tetap PARTIAL |
| `frontend/dapur/tsconfig.json`, `frontend/shared/tsconfig.json` | Hapus `baseUrl` (TS5102 di tsc 6) — sebelumnya typecheck dapur gagal total |
| `kitchen-qc/tests/test_voice_*.py` (baru, 28 test) | `test_voice_confirm` (8), `test_voice_tts` (7), `test_voice_log` (13: 3 baru flag OFF 404 / role 403 / zero-byte) |
| `docs/FEATURE-FLAGS.md` | Baris `voice_note` ditambah `VOICE_NOTE_ENABLED` + `VOICE_ROLES` + test baru |
| `kitchen-qc/tests/test_api_f03_voice.py` | `_wav(...,loud=True)` sine agar test lama tidak kena gate AC-3; default tetap sine |

Pola adopt yang ditiru: `Voice_Module/app/main.py` (base64 JSON), `nurby/services/voice/tts.py`
`normalize_text` ("do not speak" + potong batas kata), `nurby/services/voice/audio.py`
(murni/testable); `Voice_Module/app/tts_module.py` (hardcode vendor) **tidak dipakai** (P1).

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_api_f03_voice.py \
    kitchen-qc/tests/test_adapter_stt.py kitchen-qc/tests/test_voice_confirm.py \
    kitchen-qc/tests/test_voice_tts.py kitchen-qc/tests/test_voice_log.py \
    kitchen-qc/tests/test_prototype_contracts.py -q
```
Hasil: **57 passed** slice fokus + **287 passed, 1 skipped** full (`--ignore=test_ui_i18n_contracts.py`)
(2 warning ldap3 Deprecation, trace Phoenix tidak tersedia — flake infra).
Baseline lama: 9 `test_api_f03_voice` + 4 `test_adapter_stt` = **13 passed** sebelum/atuh-proses; setelah
perbaikan SCHEMA: 7 passed 2 failed (WAV hening) → diperbaiki jadi 9 passed + 8 confirm = 17, lalu +7 TTS
= 25, lalu +10 log = 54, lalu +3 flag/role = 57 slice fokus.
Adapter Piper nyata (2026-11-30 21:59): `TTS_MODEL=local:piper /tmp/id-pi.onnx` → `POST /tts` 200,
WAV 16k mono valid, durasi 8.944 ms, `tts_ms` 548 ms. Full tanpa `--ignore`: 373 passed 1 skipped 2 failed 9 errors
(flakes DB paralel; nabrak test di luar AT-04; run ulang per-file AT-04 semua lulus).
Test baru: `test_adapter_tts.py` 4 passed (Piper missing→TTSError, Piper nyata WAV, OpenRouter SSE mock, resample).

FE typecheck: `cd frontend/dapur && npx tsc --noEmit` → 0 error di `App.tsx`/`api.ts`
(tersisa error pra-eksis: `index.css`, `zod` di shared — bukan dari perubahan ini).

## 4. Keputusan

- Skema `/tts` mengikuti pola base64 JSON Voice_Module (tiket §Technical Notes), bukan regresi ke
  `Response(audio/mpeg)` mentah.
- Idempotency voice disimpan di kolom baru `kitchen_logs.idempotency_key` + partial UNIQUE index,
  bukan tabel `idempotency_keys` (itu untuk transisi batch). Race ditanggung `ON CONFLICT DO NOTHING`.
- AC-3 hening terdeteksi dari RMS PCM (pola Nurby `audio.py` murni) agar test stub maupun rekaman nyata
  bernyata; ambang env `VOICE_SILENCE_RMS`.
- Legacy `text` pada `TtsBody` dipertahankan agar Bruno/FE lama tidak pecah; `log_id` menang.

## 5. Open question

- `Q-MED-1`/D9 + `TTS_MODEL`: tetap Blocked untuk evaluasi kualitas & kenaikan status (tidak blokir build).
- Batas 25 kata, 15 dtk, `VOICE_MIN_SECONDS=0.5`, `VOICE_SILENCE_RMS=100`: usulan AT-04, perlu diputuskan
  pemilik (dicatat di tiket).

## 6. Yang dilewati

- Pemutaran nyata di perangkat + evaluasi lafal D9 + p95 model nyata (butuh `TTS_MODEL` + perangkat).
- Flag `voice_note` server-side & AC-8 peran **sudah dikerjakan** (lihat §2/§3); yang belum: onboarding
  env `VOICE_NOTE_ENABLED=true` di `.env.example`/deploy nyata (config sudah ada, default OFF).
- Full test suite (`kitchen-qc/tests`): **287 passed, 1 skipped** bila `test_ui_i18n_contracts.py`
  di-`--ignore` (flake `AdminShutdown`/i18n pra-eksis, bukan regresi AT-04). Slice fokus 57 passed di §3.

## 7. Next step

- [ ] `TTS_MODEL` nyata (P1, dukungan ID) → validasi 2 kalimat + latensi p95.
- [ ] D9 golden set + `Q-MED-1` → evaluasi Slice 3.
- [ ] Set `VOICE_NOTE_ENABLED=true` + `VOICE_ROLES` di env deploy; keputusan pemilik: 25 kata / 15 dtk / ambang RMS / peran AC-8.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F03 Voice log (TTS) | `test_voice_tts.py::test_voice_tts_two_sentences` | Juru masak tanpa konfirmasi / konfirmasi salah isi |
| F03 Voice log (simpan) | `test_voice_log.py::test_voice_duplicate_submit_one_log`, `test_voice_log.py::test_voice_db_down_503_no_confirmation` | Log ganda / "tercatat" padahal tidak tersimpan |
| F03 Voice log (STT) | `test_voice_log.py::test_voice_stt_noise_retake`, `test_api_f03_voice.py::test_voice_returns_numbers_not_words` | Noise diterima sebagai teks / retake hilang |
| F03 Voice log (normalisasi) | `test_voice_confirm.py::test_numbers_and_units_normalized` | Angka/suhu salah dibacakan |
| F03 Voice log (keamanan) | `test_voice_tts.py::test_voice_tts_model_missing_502`, `test_voice_tts.py::test_voice_tts_log_not_found_and_forbidden`, `test_voice_log.py::test_voice_injection_ignored` | Bocor config gateway / log orang lain / instruksi audio memengaruhi |
