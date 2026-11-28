# Development — Meal QC

Konvensi kerja untuk repo ini. Aturan mengikat ada di `AGENTS.md`; dokumen ini ringkasan praktis.

## 1. Setup awal (sekali)

```bash
# Python
uv venv .venv
uv pip install --python .venv/bin/python -r kitchen-qc/requirements.txt

# Node (Bruno CLI + toolchain frontend)
npm install

# Secret
cp .env.example .env      # isi LLM_API_KEY/GOOGLE_API_KEY sesuai provider; .env tidak di-commit

# Git hook (warning saja)
bash scripts/install_hooks.sh

# Skill pihak ketiga (opsional, 8,6 MB)
npx skills install
```

## 2. Siklus kerja

| Langkah | Perintah | Kapan |
|---|---|---|
| Test cepat | `.venv/bin/python -m pytest kitchen-qc/tests -q -k <pola>` | tiap perubahan |
| Test penuh | `.venv/bin/python -m pytest kitchen-qc/tests -q` | sebelum commit |
| Kontrak API | `python3 scripts/check_api_contract.py` | setelah ubah `openapi.yaml` atau `api.py` |
| Bruno | `npx bru run docs/api/bruno/meal-qc --env local` | setelah ubah kontrak |
| Verifikasi dokumen | `python3 scripts/verify_docs.py --fast` | setelah ubah `docs/` |
| Verifikasi penuh | `python3 scripts/verify_docs.py` | sebelum commit terakhir |
| Diagram | `./render-diagrams.sh` | setelah ubah blok mermaid |

## 3. Menambah endpoint

Urutannya **kontrak dulu, kode kemudian**:

1. Tambah path + operation + schema di `docs/api/openapi.yaml`, isi `x-status: planned`.
2. `python3 scripts/gen_bruno.py` — Bruno ikut.
3. Implementasi di `kitchen-qc/app/api.py`.
4. Ubah `x-status` menjadi `implemented`.
5. `python3 scripts/gen_bruno.py` lagi, lalu `python3 scripts/check_api_contract.py`.
6. Tambah test; naikkan status di `docs/05-TRACEABILITY.md` (hanya di situ).
7. Tulis work log di `docs/work/`.

Hook akan menolak (peringatan) bila `x-status` tidak cocok dengan kode.

## 4. Menambah fitur

Wajib meninggalkan **dua artefak** (`AGENTS.md` §7):

1. Dokumen kanonik yang relevan — `specs/Fxx-*.md` + `05-TRACEABILITY.md`, atau `03` + ADR,
   atau `02`, `01`+`FEATURE-FLAGS.md`, `design-system/`+`04`, `06`.
2. Work log `docs/work/YYYY-MM-DD-<slug>.md` dari `_TEMPLATE.md`.

**Yang dilewati wajib dicatat** di md, bukan hanya di jawaban chat (§7, sebelum §7.1).

## 5. Fitur media & spasial

`AGENTS.md` §3A: setiap permukaan visual/audio/video/spasial wajib punya baris di
`FEATURE-FLAGS.md` + `data-flag-toggle` di prototipe. Default OFF, dan **OFF = 0 byte** —
tidak ada `three.js`/muxer/ONNX yang dimuat sebelum flag dinyalakan.

## 6. Konvensi kode

- Python 3.12, FastAPI murni. **Jangan** tambah framework tanpa diminta.
- Semua inferensi lewat `app/adapters/` → provider terdaftar (gateway kompatibel-OpenAI/Google, P1). Model lokal hanya bila owner menyetujui (P1).
- Secret hanya dari `config.py` (env). Jangan hardcode.
- `config.py` membaca env **sekali saat import** — untuk test, spawn subprocess
  (lihat `test_config_escalation.py`).
- Test tidak boleh menyentuh jaringan: `httpx.MockTransport`.
- Test yang **tidak bisa dijalankan** tanpa sesuatu (key model, kamera, perangkat)
  memakai marker (`pytest.ini`) dan **skip dengan alasan**, bukan `fail`.
  Marker tersedia: `live_model`, `needs_device`, `slow`. Lihat `test_live_verdict.py`
  sebagai pola: tanpa `LLM_API_KEY` + `VISION_MODEL` valid → `SKIPPED`, bukan `FAILED`.
- `verify()` punya parameter `now=` — pakai itu untuk test replay, jangan `sleep`.

## 7. Git

- Branch utama: `main`.
- Hook pre-commit = **peringatan saja** (exit 0). Tidak memblokir.
- Jangan `git add -f` untuk `.env`, `assets/`, `node_modules/`, `.venv/`.
- `.gitattributes` mengunci LF untuk `.sh`, `.bru`, `.py`, `.md`, `.yaml`, `.json`.

## 8. Yang belum ada (jangan diklaim)

| Hal | Status |
|---|---|
| Dockerfile / URL demo | belum ada |
| CI | belum ada — hook hanya lokal |
| Auth multi-peran | 1 `X-Api-Key` untuk semua aktor |
| Postgres | SQLite (ADR-0004) |
| Normalisasi error | dua bentuk hidup: `{"detail":...}` dan `{"error":...}` (drift A12) |
