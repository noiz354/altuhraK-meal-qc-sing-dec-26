# Tech Stack — 30 Kandidat, Dinilai

Tanggal: 2026-11-27 · Sumber: `kitchen-qc/` (kode berjalan), `docs/research/TECH-STACK-NOV2026-RECOMMENDATION.md` (deklarasi), PyPI + npm registry (versi, diambil langsung)

## 0. Temuan utama

**858 baris kode, 7 paket pip.** Dari 30 teknologi yang dinilai di dokumen ini:

| Kelompok | Jumlah |
|---|---|
| Sudah dipakai (7) | 7 |
| **Dideklarasikan** di `TECH-STACK-NOV2026-RECOMMENDATION.md` tapi **dipakai: nol** | **16** |
| Kandidat lain yang belum dideklarasikan | 7 |
| Total | 30 |

Enam belas yang menganggur: ARQ, Valkey, Postgres+pgvector, Alembic, WeasyPrint, OpenPyXL, pyjwt, Coolify, Celery, React+Vite, Next.js, Tailwind+shadcn, Dexie, Workbox, Supabase Auth, pydantic-ai. Diverifikasi dengan `rg -c` per nama di dokumen itu.

```
Impor nyata di seluruh kitchen-qc/app (858 baris):
  __future__ typing json time httpx hashlib datetime dataclasses
  uuid sqlite3 pillow_heif os math logging itertools io hmac
  fastapi base64 PIL
```

Artinya: dokumen tech stack menggambarkan aplikasi yang **belum ada**. Itu bukan kesalahan dokumen — itu target. Yang salah adalah membacanya sebagai "sudah dipakai", lalu menambah 30 lagi di atasnya.

**Jawaban singkat untuk "30 tech stack yang bisa dipakai":** ada 30, tapi yang layak **dipakai sekarang** hanya **2**, dan **11 harus dibuang**, bukan ditunda.

| Verdict | Jumlah |
|---|---|
| Sudah dipakai | 7 |
| **PAKAI SEKARANG** | **2** |
| NANTI (ada pemicu jelas) | 10 |
| **BUANG** | **11** |
| Total dinilai | 30 |

## 1. Sudah dipakai (7) — jangan diubah

| # | Teknologi | Versi terpasang | Peran | Bukti |
|---|---|---|---|---|
| 1 | FastAPI | 0.163.1 | API | `requirements.txt` |
| 2 | uvicorn | 0.54.0 | Server dev | idem |
| 3 | httpx | 0.28.1 | Klien Vultr + MockTransport di test | idem |
| 4 | Pillow | 13.0.0 | Decode + precheck | idem |
| 5 | pillow-heif | 1.8.1 | HEIC (foto iPhone) | idem |
| 6 | python-multipart | 0.0.34 | Upload | idem |
| 7 | pytest | 9.2.0 | 74 test | idem |

Catatan: versi terbaru di PyPI sudah lebih tinggi (fastapi 0.165.0, httpx 0.29.0, pillow-heif 1.9.0). **Jangan upgrade** sebelum submit — 74 test hijau di versi sekarang.

## 2. PAKAI SEKARANG (2)

Hanya dua yang punya alasan kuat dan tidak bisa ditawar.

| # | Teknologi | Versi | Untuk | Kenapa sekarang, bukan nanti |
|---|---|---|---|---|
| 8 | **slowapi** | 0.1.10 (2026-06-13) | Rate limit `POST /v1/qc/photos` | Endpoint upload tanpa batas = siapa pun dengan API key bisa menghabiskan kuota Vultr. Ini satu-satunya risiko keamanan/biaya yang belum tertutup. ±10 baris. |
| 9 | **structlog** | 26.1.0 (2026-06-06) | Log terstruktur | `api.py` sekarang menyusun JSON manual dengan `json.dumps`. structlog menghapus itu dan memberi `request_id` yang bisa dilacak. Kalau tidak sekarang, log demo tidak bisa di-query saat debugging. |

Kalau harus pilih satu: **slowapi**. Log manual sudah jalan, kuota belum terlindungi.

## 3. NANTI (10) — tiap satu punya pemicu jelas

Aturan: jangan pasang sebelum pemicunya terjadi. Kalau pemicu tidak terjadi, tidak dipasang.

| # | Teknologi | Versi | Pemicu | Kenapa belum |
|---|---|---|---|---|
| 10 | **idb** | 8.0.4 (2026-10-06) | F04 antrean offline dibangun | Pengganti `localStorage` yang terukur gagal (0,75 foto). `idb` 1,2 KB, jauh lebih kecil dari Dexie. Pasang saat F04, bukan sebelum. |
| 11 | **ARQ** | 0.28.0 (2026-04-16) | Ada job > 2 detik yang memblokir request | Sekarang semua sinkron. Analisis batch 100 foto belum ada. |
| 12 | **Valkey** | (broker) | ARQ dipasang | Ikut ARQ. |
| 13 | **Postgres + pgvector** | psycopg 3.3.9 | Deploy multi-SPPG (P2) | SQLite + 74 test cukup untuk satu demo. Pindah = kerja migrasi tanpa manfaat demo. |
| 14 | **Alembic** | 1.20.1 (2026-10-22) | Postgres dipasang | Migrasi SQLite sekarang cukup `CREATE TABLE IF NOT EXISTS`. |
| 15 | **WeasyPrint** | 70.0 (2026-09-08) | Ekspor PDF laporan auditor | Tidak ada di jalur demo 3 menit. |
| 16 | **OpenPyXL** | 3.1.5 (2024-06-28) | Ekspor XLSX | Idem. Catatan: rilis terakhir 2024, proyek melambat. |
| 17 | **pyjwt** | 2.15.1 (2026-09-28) | Ada >1 aktor dengan hak berbeda | Sekarang 1 API key untuk semua. 5 aktor baru perlu token. |
| 18 | **sentry-sdk** | 3.0.1 (2026-11-25) | Ada URL produksi | Butuh akun + DSN. Demo lokal tidak butuh. |
| 19 | **Coolify** | — | Deploy ke VPS | Belum ada Dockerfile, belum git repo. Deploy dulu, orkestrasi kemudian. |

## 4. BUANG (11) — bukan "nanti", tapi tidak dipakai

Ini bagian yang menjawab keluhan "banyak hal belum dipakai". Bukan karena belum sempat — karena **tidak dibutuhkan**.

| # | Teknologi | Versi | Kenapa dibuang |
|---|---|---|---|
| 20 | **Celery** | 5.7.0 (2026-11-05) | Butuh broker (Redis/RabbitMQ) + worker process + hasil backend. Untuk 858 baris dengan satu endpoint sinkron, ini 3 proses baru untuk nol pekerjaan async. Dokumen sendiri sudah menyebut ARQ lebih ringan — dan keduanya belum dibutuhkan. |
| 21 | **React 19 + Vite 8** | 19.3.1 / 8.4.0 | UI sudah HTML + CSS token (`docs/inspiration/`, mockup). Menambah React = build step, node_modules, dan 74 test tidak lagi cukup untuk memverifikasi UI. |
| 22 | **Next.js** | 16.4.6 (2026-11-09) | Tidak ada kebutuhan SSR. Tidak ada halaman publik. |
| 23 | **Tailwind + shadcn** | 4.3.5 / 0.9.5 | Design system sudah berupa token CSS murni dengan kontras terukur. Tailwind akan menduplikasi token itu. `shadcn-ui` rilis terakhir 2025-02 (paket lama, digantikan CLI). |
| 24 | **Dexie** | 4.4.7 | `idb` 1,2 KB melakukan hal yang sama untuk kebutuhan F04. Dexie untuk query kompleks yang tidak ada. |
| 25 | **SQLAlchemy** | 2.1.9 (2026-11-16) | `store.py` memakai `sqlite3` langsung dengan hash chain eksplisit. ORM akan menyembunyikan SQL yang justru jadi bukti audit. |
| 26 | **Workbox / vite-plugin-pwa** | 7.4.1 / 2.0.0 | Service worker penuh menambah kompleksitas deploy; antrean offline cukup IndexedDB + fetch manual. |
| 27 | **Supabase Auth (GoTrue)** | — | 1 API key cukup untuk demo. Multi-tenant belum ada. |
| 28 | **apscheduler** | 3.11.3 | **Eskalasi N menit dihitung saat dibaca, bukan dengan timer.** `if now - sent_at > ESCALATION_CRITICAL_MIN and not acked: escalate()`. Timer menambah proses yang bisa mati; hitung-lazy selalu benar. |
| 29 | **zustand / TypeScript** | 5.1.0 / 7.0.2 | Butuh React. Tanpa React keduanya tidak punya tempat. |
| 30 | **pydantic-ai** | 2.76.0 (2026-11-27) | Proyek memanggil model lewat `httpx` ke satu endpoint Vultr dengan kontrak `AiResult` sendiri. Framework agen menambah lapisan tanpa menambah kemampuan. Rilis hari ini = belum teruji. |

## 5. Yang perlu diperhatikan

**a. Celery bukan satu-satunya yang menganggur.** Dari 16 deklarasi, 11 dibuang dan 5 ditunda. Dokumen `TECH-STACK-NOV2026-RECOMMENDATION.md` perlu ditandai bahwa isinya **target**, bukan kondisi.

**b. `pydantic-ai` vs `pydantic`.** `AGENTS.md` menyebut skill `building-pydantic-ai-agents`, dan `pydantic` sudah dipakai lewat FastAPI. Tapi **pydantic-ai** (framework agen) berbeda dari **pydantic** (validasi). Yang dipakai proyek ini hanya yang kedua.

**c. Rate limit adalah satu-satunya celah nyata.** `POST /v1/qc/photos` menerima file sampai 8 MB, memanggil model berbayar, tanpa batas percobaan. Dengan API key yang bocor, satu orang bisa menghabiskan kuota.

## 6. Yang harus diverifikasi sebelum memasang apa pun

| Periksa | Cara |
|---|---|
| Versi cocok dengan Python 3.12 | `requires_python` di tabel sudah dicatat |
| Tidak menabrak 74 test | jalankan `pytest` setelah tambah |
| Lisensi | `slowapi` MIT, `structlog` ganda (Apache-2.0 / MIT) — keduanya aman |
| Tidak melanggar P1 | tidak ada yang menyentuh inferensi |

## 7. Kesimpulan

Kalau tujuannya **demo yang jalan**: pasang **slowapi** saja (10 baris), dan tandai 11 teknologi lain sebagai **dibuang** di dokumen tech stack supaya tidak ada yang mengira sudah dipakai.

Kalau tujuannya **platform produksi**: urutannya Postgres → Alembic → ARQ → Valkey → Object Storage → Coolify. Itu 6 langkah, bukan 30.

---

## Lampiran: cara angka ini diperoleh

```bash
# 1. Impor nyata
grep -rhE "^(import|from) " kitchen-qc/app --include="*.py" | awk '{print $2}' | cut -d. -f1 | sort -u

# 2. Dependensi terpasang
cat kitchen-qc/requirements.txt

# 3. Deklarasi yang tidak dipakai
rg -i "celery|arq|valkey|react|vite|dexie|workbox|next|supabase|neon|alembic|weasyprint|reportlab|openpyxl|coolify|pgvector" docs/research/TECH-STACK-NOV2026-RECOMMENDATION.md

# 4. Versi + tanggal rilis (langsung dari registry, bukan ingatan)
curl -s https://pypi.org/pypi/<paket>/json | jq -r '.info.version'
curl -s https://registry.npmjs.org/<paket> | jq -r '."dist-tags".latest'
```

Semua versi dan tanggal di dokumen ini berasal dari respons registry pada 2026-11-27. Yang tidak bisa diverifikasi (harga, kualitas, kecocokan tim) **tidak diklaim**.
