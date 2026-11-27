# Matriks async/sync + queue — 2026-11-28

Status: **Selesai** · Pemilik: agen
Terkait: `docs/MATRIKS-ASYNC-SYNC-QUEUE.md` · `docs/api/openapi.yaml` · `docs/TECH-STACK-TERPASANG.md`

## 1. Tujuan

User meminta: tentukan beberapa flow yang bisa dibuat async dibandingkan sync, dan buatkan matriks yang memakai sistem message queue.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/MATRIKS-ASYNC-SYNC-QUEUE.md` | BARU — matriks 45 layar + 11 flow; mermaid flowchart sync-vs-async; pilihan queue ARQ/Celery/Dramatiq/BackgroundTasks; §5 batas yang tidak boleh async; §6 rekomendasi urutan; §7 4 open question |
| `docs/work/2026-11-28-matriks-async-sync-queue.md` | BARU — work log ini |

Tidak ada kode diubah.

## 3. Bukti

```bash
./render-diagrams.sh docs/MATRIKS-ASYNC-SYNC-QUEUE.md
```

Hasil: **1 blok, gagal: 0, svg: 115**

```bash
wc -l docs/MATRIKS-ASYNC-SYNC-QUEUE.md docs/fitur-layar/*/spec.md
```

Hasil: docs/MATRIKS-ASYNC-SYNC-QUEUE.md 98 baris; 46 spec masing-masing 47 baris (total spec 2328 baris)

### Berapa banyak yang layak async? (dari matriks)

| Layak async | Count | Flow |
|---|---|---|
| YA langsung | **6** | QC foto F01, voice note F03, SOP RAG, OCR nota, webhook keluar, batch agregasi/ekspor |
| YA setelah jadi | **4** | Triase sinyal, menu plan, NL-to-SQL, training media |
| TETAP sync (jangan di queue) | **35** | CRUD batch/waste/sppg/sekolah, audit hash chain, webhook masuk HMAC, antrean offline klien, live frame, dan 30 labs non-endpoint |

## 4. Keputusan

- **Hanya flow dengan 3 ciri yang boleh async:** panggilan eksternal lambat (30–60 dtk), bisa retry safely, atau berat CPU. Sisanya tetap sync.
- **Pilihan queue rekomendasi: ARQ + Redis/Valkey.** Paket `arq` + `redis 5.3.1` sudah terpasang (`TECH-STACK-TERPASANG.md` §3); Valkey sudah ada di `docker-compose.yml`. Alternatif Celery lebih berat dan tidak dibutuhkan.
- **Yang tidak boleh di-async-kan (konstitusi):** `append_audit` hash chain (atomik dengan mutasi), eskalasi N menit (lazy-count, bukan timer), webhook **masuk** (HMAC sinkron), CRUD yang UI butuh hasilnya langsung.
- **Demo tetap butuh hasil sinkron** untuk 1 foto (`AGENTS.md` §4) — queue hanya untuk batch/verify, bukan menggantikan jalur demo utama.

## 5. Open question

- Q-ASYNC-1: pilih queue — ARQ (rekomendasi), Celery, atau tetap sync + timeout?
- Q-ASYNC-2: boleh tambah stack baru? `AGENTS.md` §3 melarang kecuali diminta eksplisit.
- Q-ASYNC-3: upload 100 foto paralel worker berapa? Menentukan biaya aivokey per batch.
- Q-ASYNC-4: webhook keluar pakai `WEBHOOK_OUT_URL` saja, atau Valkey sebagai antrean?

## 6. Yang dilewati

- Menulis kode queue (worker ARQ, `202` + `GET /v1/jobs/{job_id}` di `openapi.yaml`) — dokumen ini adalah matriks keputusan, bukan implementasi. Alasan: Q-ASYNC-1/Q-ASYNC-2 belum diputuskan pemilik produk; `AGENTS.md` §3 melarang menambah stack tanpa diminta eksplisit.
- Menjalankan `docker compose up -d valkey` dan mengukur latensi — Docker daemon WSL tidak aktif di sesi ini (dicatat di `TECH-STACK-TERPASANG.md` §4).
- Profil load test per flow (butuh server hidup + beban nyata).

## 7. Next step

- [ ] Putuskan Q-ASYNC-1 dan Q-ASYNC-2 bersama pemilik produk.
- [ ] Bila ARQ dipilih: nyalakan Valkey, tambah satu worker, pindahkan `vision` (#1) dan `stt-extract` (#2) ke queue, kembalikan **202** + `job_id`.
- [ ] Perbarui `docs/api/openapi.yaml` untuk flow async: tambah `202` dan `GET /v1/jobs/{job_id}`; dokumentasikan `Idempotency-Key` wajib untuk semua POST yang masuk queue.

## 8. Dampak per fitur

Tidak menyentuh kode, jadi tidak ada dampak runtime.

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Backend / fitur (dokumen saja) | `kitchen-qc/tests` (baseline 117 test) | Tidak ada jalur runtime berubah; bila matriks salah, flow yang seharusnya sync dipindah ke queue → audit hilang / UI menunggu tanpa hasil |
| F01 QC foto (#1, async-pertama) | `test_api_f01::*` | Queue hilang → upload lambat (30 dtk) memblokir request lain; demo 3 menit gagal |
| F03 Voice note (#2, async) | `test_api_f03_voice`, `test_adapter_stt` | STT 60 dtk + extract memblokir; bila gagal tanpa retry, laporan petugas tidak tercatat |
| 14 Coldchain webhook (#5, webhook keluar) | `test_security::*` | `send_webhook` sync lambat → webhook masuk 202 terlambat; HMAC verify harus tetap sync |
| 13 Audit (#9, tidak boleh async) | `test_store::*` | Hash chain di queue → bukti audit tidak bisa dipercaya (melanggar konstitusi P4/A4) |
