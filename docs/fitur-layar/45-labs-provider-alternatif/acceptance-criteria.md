# Acceptance Criteria (Final-State) — Layar 45 — Labs Provider alternatif

> Kriteria untuk aplikasi JADI (dengan backend nyata). Mockup memenuhi bentuknya hari ini; angka-angka di bawah harus diluluskan kembali saat endpoint benar-benar ada.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Layar dibuka | — | chip 'LOCKED · P1' tampil; hint penolakan tampil verbatim |
| AC-2 | Inspeksi switch | DOM | tidak ada `<input type=checkbox data-flag-toggle>` untuk kunci ini |
| AC-3 | Sumber referensi | cek `00-CONSTITUTION.md` P1 | P1 menyebut aivokey satu-satunya; model lokal dilarang (Ollama/ONNX/whisper.cpp/LoRA) |
| N-AC1 | Provider lain dipakai | — | DILARANG — P1 (ADR-0008): semua inferensi wajib lewat aivokey `https://api.aivokey.dev/v1` |

## Verifikasi hari ini (mockup) vs final

| Level | Perintah | Hasil hari ini |
|---|---|---|
| Mockup | `node --check mockup/app.js` | exit 0 |
| Mockup | `python3 scripts/verify_docs.py --fast` | PASS |
| Final | `.venv/bin/python -m pytest kitchen-qc/tests -q` | 98 passed, 1 skipped |
| Final | Playwright aliran penuh `PROMPT-MOCKUP-NO-API.md` §5 (alur 0-6) | belum dijalankan |
