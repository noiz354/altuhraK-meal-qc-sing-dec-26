# TECH STACK — Terpasang vs Terpakai

Tanggal: 2026-11-27 · Dasar keputusan: `docs/research/TECH-STACK-30-KANDIDAT.md`

Pemilik produk memutuskan **memasang semua**. Dokumen ini mencatat apa yang benar-benar terjadi, supaya tidak ada yang mengira "terpasang" berarti "dipakai".

## 1. Ringkasan

| | Jumlah |
|---|---|
| Kandidat dinilai | 30 |
| **Terpasang** | **30** |
| **Dipakai kode** | **7** |
| Terpasang tapi belum dipakai | 23 |
| Test setelah pemasangan | **74 lulus** |

## 2. Yang dipakai kode (7)

`fastapi`, `uvicorn`, `python-multipart`, `httpx`, `pillow`, `pillow-heif`, `pytest`

Pin **tidak berubah**. Semua tetap versi yang sudah lulus 74 test.

## 3. Yang terpasang, belum dipakai (23)

| Kelompok | Paket | Status |
|---|---|---|
| Rate limit | `slowapi` 0.1.10 | terpasang, belum disambungkan ke `api.py` |
| Log | `structlog` 26.1.0 | terpasang, `api.py` masih `json.dumps` manual |
| Queue | `celery` 5.7.0, `arq` 0.28.0, `dramatiq` 2.2.1, `huey` 3.5.4 | terpasang, tidak ada worker |
| Broker | `redis` 5.3.1 (klien) | terpasang, tidak ada koneksi |
| Scheduler | `apscheduler` 3.11.3 | terpasang, tidak dipakai |
| DB | `sqlalchemy` 2.1.9, `alembic` 1.20.1, `psycopg` 3.3.9, `pgvector` 0.5.1 | terpasang, `store.py` masih `sqlite3` |
| Auth | `pyjwt` 2.15.1 | terpasang, masih 1 API key |
| Observability | `sentry-sdk` 3.0.1, `prometheus-client` 0.26.0 | terpasang, belum ada DSN/endpoint |
| Util | `orjson` 3.13.0, `tenacity` 9.1.2 | terpasang |
| Ekspor | `weasyprint` 70.0, `openpyxl` 3.1.5 | terpasang, teruji render |
| Agen | `pydantic-ai` 2.76.0, `pydantic-settings` 2.16.3 | terpasang |
| Frontend | React 19.3.1, Vite 8.4.0, Next 16.4.6, Tailwind 4.3.5, Dexie 4.4.7, `idb` 8.0.4, zustand 5.1.0, workbox 7.4.1, vite-plugin-pwa 2.0.0, TypeScript 7.0.2, Playwright 1.65.1 | `npm install` selesai (385 paket, 529 MB), belum ada kode yang memakai |

## 4. Server (belum berjalan)

`docker-compose.yml` berisi Valkey, Postgres+pgvector, Supabase Auth (GoTrue), Coolify.

**Status: belum pernah dijalankan.** Docker daemon tidak aktif di mesin ini (Docker Desktop WSL mati). `docker compose config --quiet` → exit 0 (file valid secara sintaks), tapi container belum dinyalakan.

```bash
docker compose up -d valkey postgres                    # inti
docker compose --profile auth up -d supabase-auth       # Supabase Auth
docker compose --profile ops up -d coolify              # Coolify
```

## 5. Dua konflik dependensi yang ditemukan

Ini bukan teori — resolusi gagal dua kali sebelum berhasil.

| Konflik | Sebab | Penyelesaian |
|---|---|---|
| `redis==8.2.0` vs `arq==0.28.0` | arq mensyaratkan `redis[hiredis]>=4.2.0,<6` | turunkan ke **redis 5.3.1** |
| `tenacity==9.2.1` vs `pydantic-ai==2.76.0` | pydantic-ai → google-genai → `tenacity<9.2.0` | turunkan ke **tenacity 9.1.2** |

Artinya: "pasang semua versi terbaru" **tidak mungkin**. Versi tertinggi tiap paket saling bertabrakan.

## 6. Verifikasi yang dijalankan

| Periksa | Perintah | Hasil |
|---|---|---|
| 74 test | `.venv/bin/python -m pytest kitchen-qc/tests -q` | **74 passed** |
| 28 modul terimpor | `python -c "import ..."` per modul | **28/28 OK** |
| WeasyPrint benar-benar render | `import weasyprint; weasyprint.__version__` | `70.0` |
| SQLAlchemy query | `create_engine('sqlite://')` + `select 1` | `1` |
| npm 12 paket terpasang | `require(pkg + '/package.json').version` | 12/12 OK |
| compose valid | `docker compose config --quiet` | exit 0 |

## 7. Biaya yang nyata

| Hal | Angka |
|---|---|
| `node_modules` | **529 MB** |
| Paket npm | 385 |
| Paket pip tambahan | ~40 |
| Waktu pasang | ±2 menit (npm 1 mnt, pip 40 dtk) |
| Dependency baru yang perlu dijaga | 23 |

## 8. Yang harus dilakukan sebelum submit

1. **Jangan biarkan `node_modules/` masuk repo** — sudah ada di `.gitignore`.
2. **Jangan upgrade pin yang terkunci** — 74 test bergantung padanya.
3. **Putuskan mana yang benar-benar disambungkan.** Memasang 23 paket tanpa menyambungkannya berarti 23 permukaan yang bisa rusak tanpa memberi nilai demo. Minimal: `slowapi` (rate limit) dan `structlog` (log).
4. **Docker belum terverifikasi.** Kalau Coolify/Postgres mau diklaim jalan, nyalakan dulu dan simpan buktinya.

## 9. OPEN-QUESTION

1. Apakah `slowapi` dan `structlog` akan disambungkan ke `api.py`? Keduanya ±10 baris masing-masing.
2. Apakah Docker akan dinyalakan (butuh Docker Desktop aktif di WSL)?
3. Apakah frontend React akan dibangun, atau tetap prototipe HTML di `docs/inspiration/`? Dua-duanya sekarang ada.
