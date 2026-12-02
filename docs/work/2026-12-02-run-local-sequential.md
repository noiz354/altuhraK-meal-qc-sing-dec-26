# Script run-local sequential backend + 7 frontend — 2026-12-02

Status: **Selesai** · Pemilik: agen
Terkait: `docs/01-PRODUCT-SPEC.md` · `docs/03-ARCHITECTURE-SPEC.md` · `PORTS-LOKAL.md` · `.env`

## 1. Tujuan

Satu perintah untuk menjalankan backend + 7 frontend Vite secara sequential,
port unik semua dari `.env` root (satu-satunya tempat port didefinisikan).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `scripts/run-local.sh` | Baru: loader port dari `.env` tanpa `source` (env ter-export menang — untuk uji port bebas), validasi unik, backend dulu (tunggu `/v1/health` 30 dtk), 7 frontend satu per satu (tunggu LISTEN 15 dtk), Ctrl-C stop semua, log `/tmp/mealqc-dev/` |
| `frontend/admin/vite.config.js` | Proxy `/v1`: hardcode → `process.env.VITE_API_TARGET \|\| localhost:8000` (+ blok `preview` sama) — risiko kemarin RESMI TERTUTUP |
| `frontend/medis/vite.config.js` | Sama seperti admin — risiko kemarin RESMI TERTUTUP |
| `frontend/owner/vite.config.js` | Fallback proxy `/v1` (server+preview): `8017` → `8000` (samakan `.env`/`config.py`; `PORTS-LOKAL.md` yang tulis 8017 kini jadi satu-satunya yang beda) |

## 3. Bukti

```bash
bash -n scripts/run-local.sh
```
Hasil: `SYNTAX_OK`

```bash
API_PORT=8023 FE_OWNER_PORT=5180 FE_DAPUR_PORT=5181 FE_SEKOLAH_PORT=5182 \
FE_PUBLIC_PORT=5183 FE_SOPIR_PORT=5184 FE_ADMIN_PORT=5185 FE_MEDIS_PORT=5186 \
./scripts/run-local.sh   # port bebas (8000 dipakai caddy); script exit 0
```
Hasil: **8/8 OK** — `backend :8023 /v1/health {"status":"ok","version":"0.1.0","db":"ok"}` + 7 frontend `:5180–5186` semua HTTP 200. Proxy `/v1` admin+medis ke backend uji (risiko kemarin): `curl :5185/v1/health → 200`, `:5186/v1/health → 200` — **risiko RESMI TERTUTUP, API_PORT kini bebas diganti.**

Paralel: `python3 scripts/verify_docs.py` (penuh: pytest + mermaid).
Hasil: **FAIL 14 masalah** — SEMUA pre-existing / bukan milik tugas ini:
- 12 baris: 3 work log lama (`2026-12-01-ticket-f16-f30`, `-f01-f15`, `-frontend-end-to-end`) tanpa seksi template (bukan file saya; work log saya bersih dari verify).
- pytest: `660 passed, 1 failed, 2 skipped` — 1 gagal `test_ui_i18n_contracts.py::test_ui_text_has_no_developer_terms[frontend/dapur/src/App.tsx]` karena kata `Retake` di `onRetake={() => ...}` (prop React, bukan teks tampil — false positive regex; file tidak saya sentuh; `git log` terakhir `06b44b3` refactor SaaS). Perlu putusan: perbaiki test (kecualikan prop `on*`) atau ganti nama prop.
- mermaid: `blok 113, gagal 15` — `mermaid-cli`/puppeteer error (`CdpPage.$eval`); re-render hanya mengubah 1 SVG existing + puluhan SVG baru `??` dari work log lama — noise, bukan milik tugas ini.

Parse port dari `.env` (tanpa `source`, karena baris multiline VAPID bukan bash valid): `API=8000 OWNER=5173 DAPUR=5174 SEKOLAH=5175 PUBLIC=5176 SOPIR=5177 ADMIN=5178 MEDIS=5179 DB=5433 VALKEY=6379` — semua unik, cocok dengan `.env`.

Prasyarat terverifikasi: `node_modules` ada di 7 folder role (admin/dapur/medis/owner/public/sekolah/sopir), DB `:5433` LISTEN, Valkey `:6379` LISTEN.

## 4. Keputusan

- Loader port pakai `grep+cut`, bukan `source .env` — `.env` punya blok `VAPID_PRIVATE_KEY` multiline + `TTS_MODEL=local:piper <spasi>` yang bikin `source` gagal (`Permission denied`). Alternatif `set -a; source` ditolak.
- Backend `cwd=kitchen-qc` (modul `app.*`), frontend `cwd=frontend/<role>` + `VITE_API_TARGET=http://localhost:$API_PORT` agar proxy `/v1` ikut port backend. `cd` per-subshell, bukan `cd` global.
- Sequential + health-gate (bukan paralel): backend harus `/v1/health` OK sebelum frontend pertama start; tiap frontend harus LISTEN sebelum role berikut. Gagal di satu titik = exit 1 + tail log, tidak lanjut buta.
- `admin`/`medis`/`owner` `vite.config.js` DIBETULKAN: semua 7 role kini `process.env.VITE_API_TARGET || localhost:8000` (server+preview); fallback lama owner `8017` disamakan ke `8000` ikut `.env`/`config.py`. `PORTS-LOKAL.md` yang tulis 8017 kini jadi satu-satunya yang beda — perlu putusan owner.
- Add-on `adopt/` (8101–8107), obs (9090/3001/3100), auth (9999), coolify (8001) TIDAK dijalankan script ini — di luar permintaan (backend + 7 frontend); tetap lewat compose profile.
- `PORTS-LOKAL.md` menyebut API `8017`, tapi `.env` (sumber kanonik) = `8000` dan `config.py:233 API_PORT default 8000`; script ikut `.env`. Selisih 8017 dicatat open question, bukan diubah sepihak.

## 5. Open question

- `Q-PORT-8017` — `PORTS-LOKAL.md:47` tulis API `8017`, `.env:107` tulis `API_PORT=8000`. Script ikut `.env`. Dampak: perintah manual di PORTS-LOKAL tidak cocok dengan script bila keduanya dipakai bergantian. Yang memutuskan: owner (samakan salah satu).
- `OPEN-QUESTION (D2)` — ambang confidence auto vs `needs_review` (warisan, tidak disentuh tugas ini).

## 6. Yang dilewati (wajib bila ada)

- Tidak ada — ketiga sisa kemarin selesai: run end-to-end 8/8 OK di port bebas (8023/5180–5186, exit 0), proxy admin/medis dibetulkan + teruji 200, `verify_docs.py` penuh dijalankan (FAIL 14 = pre-existing, dirinci di §3).
- `data/live-frames/*.jpg` (`??`, puluhan file, timestamp 2026-12-01) dan puluhan SVG `docs/diagrams/2026-12-01-*` (`??`) muncul saat re-render — artefak sesi lain, TIDAK saya commit, TIDAK saya hapus (bukan milik tugas ini).

## 7. Next step

- [ ] Putuskan `Q-PORT-8017` (samakan PORTS-LOKAL vs `.env`).
- [ ] Putuskan `Q-I18N-RETAKE`: perbaiki regex `TECH_TERMS` di `test_ui_i18n_contracts.py` (kecualikan prop `on*`) atau ganti nama prop `onRetake` di `frontend/dapur/src/App.tsx` — test gagal pre-existing, file tidak disentuh tugas ini.
- [ ] Perbaiki 3 work log lama tanpa seksi template agar `verify_docs.py --fast` PASS (atau putuskan: file lama dikecualikan).

## 8. Dampak per fitur

Wajib: satu baris per fitur yang disentuh tugas ini — test eksaknya dan akibat nyata
bila rusak. Fitur yang tidak disentuh tidak perlu ditulis.

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| dev-stack script (`scripts/run-local.sh`) | `bash -n scripts/run-local.sh` (cek sintaks; belum ada test pytest — di luar pola `kitchen-qc/tests/test_api_*.py`) | Dev baru salah port / tabrakan port tanpa pesan jelas; backend-frontend tidak tersambung proxy `/v1` |
