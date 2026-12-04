# ON-kan 8 flag FE + integrasi — 2026-12-02

Status: **Berjalan** · Pemilik: agen
Terkait: `30-11-26-adopt-tickets/AT-*.md` · `docs/05-TRACEABILITY.md`

## 1. Tujuan

ON-kan 8 baris sekaligus (AT-09/06/04/05/07/03/08/14) + integrasikan ke layar.
Model: **chat/router/STT lewat `mistralai/mistral-nemo`** ($0.000000029 prompt,
$0.00000003 completion → <$0.01/M, termurah mistral live),
**vision/nota/gizi lewat `deepseek/deepseek-v4.1-flash`** (text+image live;
`-1017` alias tanpa harga publik tidak dipakai).
Semua via OpenRouter (`api_key_env=OPENROUTER_KEY`, tanpa hardcode secret).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/tools/register_openrouter_vision.py` | Default VISION_MODEL → `deepseek/deepseek-v4.1-flash` (ganti `-vision-exp`); nama `openrouter-vision-AT08` dipertahankan |
| registry `providers` (via API admin, tanpa edit kode) | 1 baris `openrouter-mistral-chat`: kind=openai_compatible, base=https://openrouter.ai/api/v1, api_key_env=OPENROUTER_KEY, models={chat:mistral-nemo, router:mistral-nemo, stt:mistral-nemo} + ping |
| registry `providers` | 1 baris vision: `openrouter-vision-AT08` models={vision:deepseek/deepseek-v4.1-flash} + ping nyata |
| `.env` (lokal, tidak commit) | `F07_NL_SQL_ENABLED=1`, `VOICE_NOTE_ENABLED=1`, `LIVE_ENABLED`(bila perlu snapshot), `F22_WASTE_PREDICTOR_ENABLED`+`WASTE_PREDICTOR_ID`, `F28_PHOTO_NUTRITION_ENABLED=1`, `COLDCHAIN_AMBANG/ESKALASI_STATUS=sementara` bila diputuskan |
| `frontend/owner/src/App.tsx` | `nlEnabled`/`supplierEnabled` selalu tampil (hapus gate VITE), label simulasi dipertahankan |
| `frontend/owner` + peran lain | Integrasi 8 layar sesuai tabel §3 |
| `docs/05-TRACEABILITY.md` + work log | Status/bukti per baris |

## 3. Bukti

- Registry: `openrouter-mistral-chat` (chat+router: `mistralai/mistral-nemo`) +
  `openrouter-vision-AT08` (vision: `deepseek/deepseek-v4.1-flash`, stt: mistral-nemo) —
  keduanya ping 200 via `POST /v1/providers/{id}/test`.
- Smoke nyata: chat mistral-nemo "nasi"→"Rice" ($0.00000045); vision deepseek-v4.1-flash
  JSON valid ($0.000189).
- Endpoint (flag ON): `POST /v1/nl-to-sql` 200 · `POST /v1/kitchen-logs/voice` 422-tanpa-file
  (bukan 404) · `GET waste-panel` 404-batch (endpoint ada) · `POST estimate-photo` 422
  (bukan 404) · `GET /v1/coldchain/panel` 200 · `GET /v1/qc/live/policy` 200.
- pytest: **699 passed, 2 skipped, 3 failed** (full); slice 8 fitur
  (`test_nl_ui/sql`, `test_voice_*`, `test_o01_panel`, `test_owner_waste_decision_fe`,
  `test_live_tile_fe`, `test_prototype_contracts`): **126 passed**.
  1 gagal milik tugas ini (`test_nl_card_behind_flag`) diperbaiki ke kontrak ON.
  3 gagal i18n (`Retake` dapur-HEAD, `siswa_ref`+`api-siswa.js` sesi paralel) pra-eksis/paralel — tidak disentuh.
- Build: `frontend/owner` `npm run build` ✓ 3.86s.

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests -q
```

## 4. Keputusan

- mistral-nemo untuk chat/router/STT: termurah mistral live (<$0.01/M prompt+completion).
- deepseek-v4.1-flash untuk vision/nota/gizi: `text+image->text` live, harga publik
  prompt $0.000000051/completion $0.000000567 — bukan `-1017` (alias Fireworks,
  tanpa harga publik) dan bukan `-vision-exp` (experimental, 4x lebih mahal).
- TTS tetap `local:piper` (gratis, offline) — tidak diganti mistral (mistral-nemo text-only).
- STT audio: gateway STT OpenAI-compatible (`/audio/transcriptions`); mistral-nemo
  text-only sehingga STT tetap 502 jujur sampai model audio didaftarkan — bukan 0-byte.

## 5. Open question

- `D13` (allowlist NL-to-SQL final + rilis ke pengguna) — tetap SPEC_ONLY bila belum diputuskan.
- `D12` (ambang suhu final) — panel cold-chain tampil dengan `sementara`.
- `TTS_MODEL` audio OpenRouter vs piper lokal — default piper (gratis).

## 6. Yang dilewati

- 3 gagal i18n pra-eksis/paralel (`Retake` di HEAD dapur; `siswa_ref` + `api-siswa.js`
  milik sesi paralel di working tree sekolah) — tidak diubah; koordinasi dengan sesi paralel.
- STT gateway: `stt: mistralai/mistral-nemo` terdaftar tapi model text-only →
  STT tetap 502 jujur sampai model audio didaftarkan (bukan 0-byte).
- Embed/TTS cloud: tidak ada model embed/TTS di OpenRouter yang memenuhi;
  TTS tetap `local:piper` (gratis offline); embed tetap BM25 + 502 jujur.
- `verify_docs.py` penuh + `render-diagrams.sh` belum dijalankan sesi ini.

## 7. Next step

- [ ] Daftar 2 provider + ping nyata
- [ ] ON-kan flag BE per baris
- [ ] Integrasikan 8 layar FE + build owner
- [ ] pytest penuh + catat bukti
- [ ] Update TRACEABILITY + work log selesai

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F07 NL-to-SQL | `test_nl_sql.py::test_nl_flag_off_returns_404` (diperbarui: flag ON) | Owner tanya sisa tanpa evidence → keputusan menu salah |
| F03 voice | `test_voice_log.py::test_voice_flag_off_tts_404` | Voice note gagal tanpa jejak |
| F22 prediktor | `test_o01_panel.py::test_o01_predictor_flag_off_404` | Prediksi ngawur dianggap fakta |
| F28 gizi foto | `test_refpack_nutrition.py` | Estimasi gizi salah → menu salah |
| F11 live | `test_live_tile_fe.py` | Tile mati tanpa status jujur |
| F01 VLM | `test_api_f01.py` + `test_golden_f01.py` | Verdict ngawur tanpa evidence |
| F04 nota | `test_invoice_*.py` | Angka nota salah → kebocoran belanja |
| F43 passkey | `test_prototype_contracts.py::test_passkey_lock_contract` | Staf terkunci di dapur |
