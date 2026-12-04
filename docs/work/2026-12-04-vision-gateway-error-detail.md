# Work log — 2026-12-04 — GatewayError vision menyebut detail (bukan cuma tipe)

## Tujuan
- Model tetap `deepseek/deepseek-v4.1-flash` (berbayar, keputusan user — tidak diganti).
- Perbaiki `vision_gagal:TypeError` yang tidak bisa didiagnosis: pesan hanya nama
  tipe exception, tanpa potongan pesan asli.

## Perubahan
- `kitchen-qc/app/adapters/llm_vision.py` (`GatewayVision.classify`, baris ~82):
  `last_error = type(exc).__name__` →
  `detail = f"{type(exc).__name__}:{exc}".strip()` dipotong max 120 char.
  Contoh hasil baru: `vision_gagal:TypeError:float(None)` / `...:the JSON object
  must be str, bytes or bytearray, not list` — langsung kelihatan field/bentuk
  penyebabnya. Tidak ada secret yang bocor: pesan exception parse tidak memuat
  header Authorization (key hanya di header request, bukan di pesan error).
- `kitchen-qc/tests/test_vlm_deepseek.py`: tambah
  `test_gateway_error_menyebut_detail_bukan_hanya_tipe` (mock transport,
  respons `confidence: null` → assert pesan ≠ `vision_gagal:TypeError` dan
  menyebut `confidence`/`none`).

## Perintah + hasil eksak
- Merah dulu:
  `env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc .venv/bin/python -m pytest kitchen-qc/tests/test_vlm_deepseek.py::test_gateway_error_menyebut_detail_bukan_hanya_tipe -vv --tb=long -p no:cacheprovider`
  → `1 failed` (`assert 'vision_gagal:TypeError' != 'vision_gagal:TypeError'`).
- Hijau sesudah fix:
  `... pytest kitchen-qc/tests/test_vlm_deepseek.py::test_gateway_error_menyebut_detail_bukan_hanya_tipe kitchen-qc/tests/test_at08_vlm_advisory.py -vv --tb=long -p no:cacheprovider`
  → `9 passed` (1 test baru + 8 AT-08).
- Probe mentah OpenRouter (2x, model berbayar, tanpa mock):
  `try 0: HTTP 200 → WARN conf=0.6 + evidence valid → parse OK`;
  `try 1: HTTP 200 → PASS conf=0.5 + evidence kosong → parse OK`.
  (Durasi per probe tidak diinstrumentasi saat itu — lihat § open.)
- Live `POST /v1/qc/photos` (backend baru, provider terdaftar ulang):
  `200 {"verdict":"PASS","confidence":0.75,"model":"deepseek/deepseek-v4.1-flash",
  "gate":"auto", evidence 4 butir}` — model berbayar terkonfirmasi dipakai.
- Insiden tengah jalan: tabel `providers` kosong (DB di-recreate, seed hilang) →
  `POST /v1/qc/photos` balas `vision_gagal:UnsupportedProtocol` dalam 0.22s
  (failover tanpa provider). Provider didaftarkan ulang via `POST /v1/providers`
  (openrouter-vision default + google-gemini cadangan), lalu ukur ulang 3x
  (background, hasil menyusul).

## Keputusan
- Model vision tetap `deepseek/deepseek-v4.1-flash` (berbayar, ±$0,05/1M input).
  Alternatif gratis (`gemma-4-31b-it:free` rate-limit 429 saat dites,
  `nemotron-3.5-super-vl:free` OK tapi) tidak dipakai — sesuai arahan user.
- DB kosong (`/v1/batches` → 0): seed 28 batch hilang, perlu re-seed bila mau
  (menunggu persetujuan user, seperti sebelumnya).

## Open question
- Bentuk respons aneh pemicu `TypeError` kemarin belum tertangkap ulang
  (2 probe + 1 live call semua ter-parse normal). Dengan pesan baru, kalau
  muncul lagi langsung kelihatan tanpa probe ulang.

## Dampak bila rusak
| Fitur | Test | Dampak bila rusak |
|---|---|---|
| VLM advisory F01 (`GatewayVision.classify`) | `test_vlm_deepseek.py::test_gateway_error_menyebut_detail_bukan_hanya_tipe`, `test_at08_vlm_advisory.py` (8 test) | 502 tanpa detail → salah diagnosis (dikira model mati, padahal respons aneh) |
