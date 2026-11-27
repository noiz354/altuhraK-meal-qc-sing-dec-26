# Dockerfile + prototipe tersambung ke API — 2026-11-27

Status: **Sebagian** — Dockerfile selesai & teruji; prototipe tersambung & teruji end-to-end;
panggilan Vultr nyata **DIBLOKIR** (API key tidak valid).
Terkait: `AGENTS.md` §9 item 3–4 · `docs/03-ARCHITECTURE-SPEC.md` §4 · `05-TRACEABILITY.md`

## 1. Tujuan

Menjalankan tiga saran berurutan: (1) Dockerfile, (2) prototipe disambungkan ke 2 endpoint
yang berjalan, (3) satu panggilan Vultr nyata dengan bukti.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `Dockerfile` | BARU — python:3.12-slim, non-root uid 10001, `libheif1`, HEALTHCHECK `/openapi.json` |
| `.dockerignore` | BARU — mengecualikan `.venv`, `node_modules`, `assets`, `docs`, test |
| `kitchen-qc/app/config.py` | + `CORS_ORIGINS` dari env |
| `kitchen-qc/app/api.py` | + `CORSMiddleware` (hanya bila `CORS_ORIGINS` diisi) |
| `docs/inspiration/api-client.js` | BARU — klien `fetch` tanpa framework: `postPhoto`, `postVoice`, `ping`, config di localStorage |
| `docs/inspiration/index.html` | + `<input type="file" id="photo-file">`, baris status API, muat `api-client.js` |
| `docs/inspiration/app.js` | + pemilih foto nyata, pratinjau blob, panel koneksi API, jalur nyata di `#confirm-capture` dengan fallback simulasi |

## 3. Bukti

### Docker

```bash
docker build -t meal-qc .
```
Hasil: build sukses, image **314 MB**.

```bash
docker run -d --name meal-qc-test -p 8022:8000 \
  -e KC_ENV=dev -e QC_API_KEY=dev-admin-token \
  -e CORS_ORIGINS=http://localhost:8033 -e VULTR_INFERENCE_API_KEY=... meal-qc
```
Hasil: container `Up (healthy)` — HEALTHCHECK lulus. `GET /openapi.json` → **200**.
`POST /v1/qc/photos` tanpa file → **422**.

### CORS

```bash
curl -s -D- -o /dev/null -H "Origin: http://localhost:8033" http://localhost:8022/openapi.json
```
Hasil: `access-control-allow-origin: http://localhost:8033`

Tanpa middleware ini, prototipe **gagal total**: `blocked by CORS policy` pada `ping()` dan
`POST /v1/qc/photos`. Ditemukan lewat uji browser, bukan dugaan.

### Prototipe → API, end-to-end (Chromium)

```bash
python3 -m http.server 8033   # docs/inspiration
node /tmp/opencode/test-proto-api.js
```
Hasil:

| Periksa | Hasil |
|---|---|
| Baris status | `Terhubung ke http://localhost:8022.` |
| Pratinjau foto | `blob:http://localhost:8033/…`, `alt` terisi, `hidden: false` |
| Sheet hasil | `HASIL F01 · NYATA · needs_review · Confidence 0.00 · Gate needs_review · Model deepseek-v4.1-flash-1017 · Prompt f01-v0 · ID ea78314e…` |
| Kalimat advisory | tampil |
| Error halaman | **tidak ada** |

Screenshot: `/tmp/opencode/proto-api.png`.

### Test suite

```bash
.venv/bin/python -m pytest kitchen-qc/tests -q
```
Hasil: **98 passed** (sebelum dan sesudah perubahan CORS).

## 4. Keputusan

1. **HEALTHCHECK memakai `/openapi.json`, bukan `/v1/health`.** `/v1/health` masih `planned`
   di kontrak; memakainya akan membuat container selalu `unhealthy`.
2. **CORS opt-in lewat env, bukan selalu aktif.** Default kosong = middleware tidak dipasang,
   sehingga perilaku 98 test dan endpoint produksi tidak berubah. Alternatif (`allow_origins=["*"]`)
   ditolak: membuka API ber-key ke semua origin.
3. **Klien API tanpa framework.** `api-client.js` ~110 baris `fetch`. Alternatif (React/Vite)
   ditolak: prototipe ini statis tanpa build dan `AGENTS.md` §3 melarang stack baru.
4. **Fallback simulasi dipertahankan.** Tanpa API key atau tanpa berkas nyata, alur lama tetap
   jalan dan menulis "Mode simulasi" — demo tidak mati saat server tidak tersedia.
5. **`escapeHtml` ditambahkan** sebelum menyisipkan `evidence`/`verdict` dari model ke `innerHTML`.
   Teks dari model adalah input tidak tepercaya.

## 5. Open question

- `Q-DEPLOY1` — **API key Vultr di environment tidak valid.** `GET /v1/models` → 200 **tanpa**
  key (endpoint publik), tapi `POST /v1/chat/completions` → `401 Invalid API key`. Panjang key
  36, prefix `PDEAAWAU`. **Dampak:** item §9 #3 (bukti panggilan nyata) tidak bisa diselesaikan;
  semua verdict jatuh ke `needs_review` lewat jalur fail-open. Pemutus: pemilik produk
  (sediakan key valid).
- `Q-DEPLOY2` — Container berjalan `healthy`, tapi belum ada URL publik. Butuh host
  (VPS/Coolify/Fly). **Dampak:** item §9 #4 (URL demo) belum tertutup. Pemutus: pemilik produk.
- `Q-DEPLOY3` — `POST /v1/kitchen-logs/voice` mengembalikan `{"error":...}` (drift A12). Klien
  sudah menangani keduanya, tapi kontrak tetap tidak konsisten. Pemutus: arsitek.
- `Q-DEPLOY4` — Belum ada test otomatis untuk `api-client.js` di suite Python. Uji end-to-end
  di atas manual (node + puppeteer). **Dampak:** regresi klien tidak tertangkap CI. Pemutus: arsitek.

## 6. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Image Docker | `docker build` + `docker run` + HEALTHCHECK (manual, belum di suite) | Image gagal build; container unhealthy; deploy mustahil |
| CORS | `curl -H "Origin: ..."` (manual) | Prototipe tidak bisa memanggil API sama sekali (`blocked by CORS policy`) |
| Klien API foto | `node /tmp/opencode/test-proto-api.js` (manual, end-to-end) | Bukti foto tidak terkirim; verdict tidak tampil; demo jatuh ke simulasi tanpa penjelasan |
| Pratinjau foto | uji end-to-end: `#shot-img` `hidden:false`, `alt` terisi | Petugas mengira foto terambil padahal kosong |
| Fallback simulasi | uji end-to-end jalur tanpa API key | Demo mati total saat server tidak tersedia |
| Advisory P4 | uji end-to-end: teks "advisory" ada di sheet | Klaim AI advisory hilang dari UI; melanggar P4 |
| Test suite | `kitchen-qc/tests/` → `98 passed` | Tidak ada jaring pengaman untuk endpoint F01/F03 |

## 7. Yang dilewati

| # | Hal | Alasan |
|---|---|---|
| L1 | Panggilan Vultr nyata (item §9 #3) | API key tidak valid → 401. Bukan bisa diselesaikan dari sisi kode. |
| L2 | URL demo publik (item §9 #4) | Tidak ada host. Dockerfile siap, tapi belum di-deploy. |
| L3 | Uji jalur voice dari prototipe | `postVoice` ada di klien, tapi UI perekam prototipe masih simulasi; butuh kerja UI terpisah |
| L4 | Test otomatis `api-client.js` | Uji end-to-end manual; menambah ke suite Python butuh node di CI |
| L5 | `docker compose up` (Postgres/Valkey/Coolify) | Tidak dijalankan di sesi ini; hanya image API yang diuji |
| L6 | README demo 3 menit (item §9 #5) | Belum ditulis |

## 8. Next step

- [ ] **Minta API key Vultr yang valid** — memblokir item §9 #3.
- [ ] Deploy image ke host, simpan URL — memblokir item §9 #4.
- [ ] Tulis skrip demo 3 menit (`docs/DEMO-3-MENIT.md`).
- [ ] Sambungkan perekam voice prototipe ke `postVoice`.
- [ ] Tambah uji `api-client.js` ke suite (butuh node di runner).
