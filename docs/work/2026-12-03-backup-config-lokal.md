# 2026-12-03 — Backup config lokal + loader `.env`

## 1. Tujuan

Membuat cadangan konfigurasi yang benar-benar dipakai app (`.env` root, `frontend/.env`, `OPENROUTER_KEY`, snapshot registry provider) di luar git, dan menjembatani `.env` ke environment backend lokal — karena `config.py` tidak pernah membaca `.env`.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `scripts/load-env.sh` | **Baru** (108 baris). Mem-parse `.env` (PEM multi-baris, nilai ber-spasi, komentar, kunci duplikat → nilai terakhir menang) lalu `export`; melewati nilai kosong; membaca `~/.config/meal-qc/secrets.env` lebih dulu; env yang sudah ada menang. |
| `~/.config/meal-qc/backup-2026-12-03/` (di luar repo, dir `700`) | `env.root` (600), `env.frontend` (600), `shell-keys.env` (600, hanya `OPENROUTER_KEY`), `providers.snapshot.sql` (600), `MANIFEST.md` (600), `restore.sh` (700). |
| `~/.config/meal-qc/secrets.env` | **Baru** (600). Isi = `OPENROUTER_KEY` dari `~/.bashrc`, supaya lokal tidak bergantung pada shell login. |
| `config.py`, `store.py`, `api.py` | **Tidak diubah.** Loader sengaja di shell, bukan dependency baru. |

Tidak ada endpoint baru; route tetap 162.

## 3. Bukti

### 3.1 Inventaris config & nilai (diperiksa langsung)

| Kelompok | Var | Nilai terukur | Status |
|---|---|---|---|
| Mode | `ENV` / `KC_ENV` | `LOCAL` / `dev` | ✅ |
| Auth | `QC_API_KEY` | kosong di `.env` → `config.QC_API_KEY` = `dev-admin-token` | ✅ |
| Webhook | `WEBHOOK_SECRET` | kosong → `dev-webhook-secret` | ✅ dev |
| DB | `DATABASE_URL` | kosong → `postgresql://mealqc:***@127.0.0.1:5433/mealqc`; live PostgreSQL 16.15 | ✅ |
| Cache | `VALKEY_HOST/PORT/DB` | `localhost` / `6379` / `0`; live `PONG` | ✅ |
| Push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | SET; `openssl ec -check` → **EC Key valid**; publik turunan cocok `BHVA1X138tbxydUSHHz4…`; sha8 publik `43911236` = `frontend/.env` | ✅ |
| AI key | `OPENROUTER_API_KEY` / `OPENROUTER_KEY` | kosong di `.env`; `OPENROUTER_KEY` di `~/.bashrc` len=73 prefix `sk-or-` sha8 `437bed07` | ⚠️ hanya di shell |
| AI key | `GOOGLE_API_KEY`, `LLM_API_KEY`, `LLM_BASE_URL` | kosong | ❌ Google/fallback mati |
| Model | `CHAT/VISION/STT/IMAGE/VIDEO/EMBED/RERANK/ROUTER_MODEL` | **semua kosong** | ❌ |
| Model | `TTS_MODEL`, `PIPER_MODEL_PATH` | `local:piper /tmp/id-pi.onnx`; file `/tmp/id-pi.onnx` **tidak ada** | ❌ |
| Registry | tabel `providers` | **0 baris** | ❌ AI tidak jalan |
| Flag | `F07_NL_SQL_ENABLED`, `F22_*`, `F28_*`, `VOICE_NOTE_ENABLED`, `LIVE_ENABLED`, `LIVE_MONITOR_ENABLED` | `1,1,1,1,false,true` | ✅ |
| Limit | `MAX_UPLOAD_MB`, `MAX_AUDIO_SECONDS`, `HMAC_TOLERANCE_S` | `8`, `120`, `300` | ✅ |
| Rate | `RATE_LIMIT_PER_MINUTE` | `.env` 120; **efektif 60** sebelum loader (tidak diexport) | ⚠️ → ✅ setelah loader |
| Port | `API_PORT`, `DB_PORT`, FE 5173–5179, addon 8101–8107 | sesuai `.env` | ✅ |
| FE | `frontend/.env` | `VITE_API_TARGET=http://localhost:8000`, `VITE_API_KEY=dev-admin-token`, VAPID sama | ✅ |

Catatan: `VALKEY_PORT` ditulis **2×** di `.env` (baris 22 & 70); parser memakai nilai terakhir → `6379`.

### 3.2 Loader bekerja (dari `env -i`, tanpa bantuan shell)

```
$ env -i HOME=$HOME PATH=/usr/bin:/bin bash -c 'source scripts/load-env.sh; echo ...'
ENV=LOCAL KC_ENV=dev RATE=120
OPENROUTER len=73 prefix=sk-or-
VAPID pub len=87
TTS=[local:piper /tmp/id-pi.onnx]
```

```
$ cd kitchen-qc && source ../scripts/load-env.sh && python -c 'from app import config; ...'
QC_API_KEY        = dev-admin-token
WEBHOOK_SECRET    = dev-webhook-secret
RATE_LIMIT        = 120          # sebelum loader: 60
OPENROUTER set    = True
DATABASE_URL      = 127.0.0.1:5433/mealqc
```

PEM tidak rusak: `openssl ec -in <hasil parse> -check` → `EC Key valid`, dan public key turunannya cocok dengan `VAPID_PUBLIC_KEY`.

### 3.3 Backend benar-benar jalan dengan loader (port uji 8021, lalu dimatikan)

```
health=200
tanpa key: 401
dev-admin-token: 200
providers: {"items":[],"capabilities":["chat","vision","stt","embed",...
```

### 3.4 Backup & restore terverifikasi

```
cmp .env ~/.config/meal-qc/backup-2026-12-03/env.root      -> IDENTIK
cmp frontend/.env .../env.frontend                          -> IDENTIK
restore.sh <repo>  -> "OK: .env + frontend/.env dipulihkan"; "OPENROUTER_KEY sudah ada — tidak ditimpa"
cmp setelah restore                                         -> masih IDENTIK
psql -v ON_ERROR_STOP=1 -f providers.snapshot.sql            -> exit 0
stat: dir 700; MANIFEST/env.root/env.frontend/shell-keys/providers.snapshot 600; restore.sh 700
```

## 4. Keputusan

| # | Keputusan | Alasan |
|---|---|---|
| D-1 | Loader di **shell** (`scripts/load-env.sh`), bukan `python-dotenv` | Tidak menambah dependency; `config.py` tetap satu pintu env (AGENTS.md §8A) |
| D-2 | **Nilai kosong tidak diexport** | `.env` punya `QC_API_KEY=` kosong; kalau diexport, `os.environ.get("QC_API_KEY", ADMIN_TOKEN)` mengembalikan `""` → **semua request 401**. Terbukti saat uji: `QC_API_KEY set = False` sebelum perbaikan |
| D-3 | Env yang sudah ada **menang** atas `.env` | Uji paralel/CI (`ENV=CLOUD`, port bebas) tidak tertimpa |
| D-4 | `OPENROUTER_KEY` disimpan di `~/.config/meal-qc/secrets.env` (600), bukan di `.env` repo | P2: secret tidak masuk repo; tetap terbaca loader tanpa bergantung `~/.bashrc` |
| D-5 | Backup **hanya** yang dipakai app (sesuai pilihan user) | `GITHUB_TOKEN`, `COOLIFY_TOKEN`, `FIGMA_PAT`, `FAST_APPLY_API_KEY` tidak disalin → mengurangi satu titik kebocoran |
| D-6 | `restore.sh` membackup `.env` lama ke `.env.bak.<epoch>` sebelum menimpa | Rollback 1 perintah, tanpa menghapus data |
| D-7 | `providers.snapshot.sql` ditulis sebagai `SELECT 1 WHERE false` saat tabel kosong | `INSERT … ON CONFLICT` tanpa baris = SQL invalid; file harus tetap bisa dijalankan |

## 5. Open question

| ID | Pertanyaan | Dampak bila salah |
|---|---|---|
| OQ-19 | Registry `providers` 0 baris: daftarkan provider OpenRouter sekarang (pakai `OPENROUTER_KEY`) atau biarkan? | Tanpa provider, fitur AI (chat/vision/STT/embed/rerank/TTS/router) tetap mati walau key ada |
| OQ-20 | Model per kemampuan kosong semua (`CHAT_MODEL` dll). Pakai model apa untuk lokal? | Adapter menolak jalan eksplisit (bukan menebak), jadi fitur AI 503/404 |
| OQ-21 | `TTS_MODEL=local:piper /tmp/id-pi.onnx` — file tidak ada. Taruh model Piper permanen (mis. `~/.local/share/meal-qc/`) atau matikan TTS lokal? | TTS 404; dan `/tmp` hilang saat reboot |
| OQ-22 | `GOOGLE_API_KEY` kosong — vision Google memang tidak dipakai? | Fitur yang butuh Google tetap mati |
| OQ-23 | `RATE_LIMIT_PER_MINUTE=120` di `.env` vs default kode 60: nilai mana yang kanonik? | Sweep/uji bisa kena 429 kalau salah asumsi |

## 6. Yang dilewati

1. **pytest tidak dijalankan** (larangan user).
2. **`scripts/run-local.sh` tidak diubah** — ia masih hanya memuat port; pemanggilan `source scripts/load-env.sh` dilakukan manual. Menyatukannya ke `run-local.sh` = perubahan alur start, belum diminta.
3. **Tidak ada provider AI yang didaftarkan** (OQ-19) — backup menyimpan kondisi apa adanya (0 baris), bukan memperbaikinya.
4. **`/tmp/id-pi.onnx` tidak dipulihkan** (file memang tidak ada).
5. **Token non-app tidak dibackup** (D-5).
6. **Backup tidak dienkripsi** — hanya permission `600`/`700`. Enkripsi (age/gpg) belum dipakai.
7. **`~/.bashrc` tidak dibersihkan** — `OPENROUTER_KEY` masih ada di sana; `secrets.env` adalah salinan, bukan pengganti.
8. **`scripts/verify_docs.py` mode `--fast`** (mode penuh = pytest); hasil di §7.

## 7. Next step

1. Jawab OQ-19/OQ-20: daftarkan provider + isi model, lalu uji satu panggilan gateway nyata (`POST /v1/qc/photos` dengan foto dari `assets/`).
2. Pindahkan model Piper ke path permanen bila TTS lokal mau dipakai.
3. Opsional: panggil `source scripts/load-env.sh` dari `scripts/run-local.sh` supaya satu perintah cukup.
4. Opsional: enkripsi folder backup (age) sebelum disalin ke mesin lain.

## 8. Dampak per fitur

| Fitur | Objek | Bukti | Dampak bila rusak |
|---|---|---|---|
| Semua endpoint `/v1/*` | `QC_API_KEY` (default dari `ADMIN_TOKEN`) | §3.2, §3.3 (`401` tanpa key, `200` dengan key) | Kalau nilai kosong ikut diexport, **semua** request 401 (bug yang tertangkap di D-2) |
| Rate limit | `RATE_LIMIT_PER_MINUTE` | §3.2 (60 → 120) | Sweep/uji bisa kena 429 tak terduga, atau proteksi terlalu longgar |
| Persistensi | `DATABASE_URL`, `VALKEY_*` | §3.2 (`127.0.0.1:5433`, `localhost:6379`) | Backend gagal start / cache mati |
| Web push | `VAPID_*` | §3.1 (`openssl ec -check` valid, cocok frontend) | Panel notifikasi mati; polling in-app tetap jalan |
| AI (F01/F02/F03/F10) | `OPENROUTER_KEY` + registry `providers` | §3.1, OQ-19 | Fitur AI tidak jalan walau key tersedia |
| TTS (F03 FR-2) | `TTS_MODEL`, `PIPER_MODEL_PATH` | §3.1 (file tidak ada) | Konfirmasi suara 404 |
| Frontend 7 role | `frontend/.env` | §3.1, §3.4 (identik, terpulihkan) | Proxy `/v1` salah target (default vite `:8027`) → UI kosong |
| Pemulihan bencana | folder backup + `restore.sh` | §3.4 | Kehilangan `.env`/`frontend/.env`/key tanpa salinan |
