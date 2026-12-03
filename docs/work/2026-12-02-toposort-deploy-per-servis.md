# Toposort deploy per servis (mermaid) — 2026-12-02

Status: **Selesai** · Pemilik: agen (sesi checkout `feat/at01-f05-menu-plans`)
Terkait: `docs/03-ARCHITECTURE-SPEC.md` §12 · `infra/terraform/gcp/README.md` · `docker-compose.yml`

## 1. Tujuan

Checkout branch `feat/at01-f05-menu-plans` lalu susun **urutan deploy topologis per servis**
(GCP/CLOUD dan compose/DOCKER) dalam bentuk diagram mermaid, diturunkan dari dependensi
yang benar-benar ada di repo — bukan urutan karangan.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/03-ARCHITECTURE-SPEC.md` | Baris `Deploy` di §1 diperbarui (Dockerfile + 17 service compose + terraform ada, belum di-apply); tambah **§12 Topologi deploy — toposort per servis** (2 graf mermaid, 1 urutan linear, 1 graf start VM edge, tabel 8 jebakan urutan) |
| `docs/03-ARCHITECTURE-SPEC.md` §13 (lanjutan 2026-12-02) | **Cross-check egress internet** MediaMTX / YOLO / object storage: tabel verdict E1–E5, graf jalur egress, toposort G0–G10, tabel 7 jebakan X1–X7, kesimpulan biaya |
| `docs/diagrams/03-architecture-spec-02..06-flowchart.svg` | Hasil render 5 blok mermaid baru (§12.1, §12.2, §13.1, §13.2) |
| `docs/diagrams/03-architecture-spec-s13-1-egress-jalur.png` | Ekspor PNG jalur egress §13.1 (5168×2510 px, 545 KB) |
| `docs/diagrams/03-architecture-spec-s13-2-egress-toposort.png` | Ekspor PNG toposort langkah egress §13.2 (2768×908 px, 167 KB) |
| `docs/work/2026-12-02-toposort-deploy-per-servis.md` | Work log ini |

Tidak ada perubahan kode.

### 2.1 Ringkas temuan §13 (klaim "mediaMTX/YOLO/S3 keluar internet karena biaya")

| Klaim | Verdict | Inti bukti |
|---|---|---|
| MediaMTX keluar internet | sebagian benar | VM edge IP publik (`vm.tf:13-16`); HLS/WHEP 8888/8889 hanya bila `viewer_source_cidrs` (`network.tf:64-78`); API→MTX **dirancang** privat (`network.tf:36-44`) |
| YOLO keluar internet per frame | **salah** | sumber `rtsp://127.0.0.1:8554/test` (`worker.py:28`, `edge-startup.sh.tftpl:56-57`) = loopback; internet hanya unduh `yolov8n.pt` (`worker.py:65`) + build image |
| S3-like keluar internet | **belum tersambung** | endpoint default `127.0.0.1:9000` (`object_store.py:15`); tidak ada service S3 di compose; tidak ada env `S3_*` di terraform; CLOUD pakai GCS FUSE (`cloudrun.tf:66-73`) |
| (tak diklaim) AI gateway | **benar, terbesar** | `LLM_BASE_URL` default Gemini (`config.py:32`, `variables.tf`); `cloudrun.tf:53` komentar "Gemini API lewat internet" |

Kesimpulan yang dipertahankan: yang sulit dihindari = gateway AI + HLS/WHEP browser→edge;
YOLO dan API→MediaMTX bisa 100% privat tanpa biaya tambahan (perbaiki X1/X2);
object storage hari ini menulis ke disk (fallback), bukan S3.

## 3. Bukti

Checkout branch:

```bash
git fetch origin --prune
git checkout feat/at01-f05-menu-plans
# Switched to a new branch 'feat/at01-f05-menu-plans'
# Branch 'feat/at01-f05-menu-plans' set up to track remote branch 'feat/at01-f05-menu-plans' from 'origin'.
git log --oneline -3
# 93b5b72 Merge pull request #32 from noiz354/feat/audit-api-fr1-fr5
# 6b6f61a fix(api): tegakkan kontrak ID + tutup 5 temuan audit endpoint
# ad0ac77 Merge pull request #30 from noiz354/feat/sekolah-ui-modern
```

Dependensi yang dipakai sebagai tepi graf (sumber eksak):

```bash
grep -n "depends_on" docker-compose.yml
# 47,86,125,198,212,222,232,242,252,262,272 — supabase-auth/coolify/worker/api + 7 frontend
grep -n "depends_on" -A6 infra/terraform/gcp/vm.tf
# 75-79: secret version + secret IAM edge + registry reader
grep -n "vector(1024)\|def connect\|MIGRATIONS_DIR" kitchen-qc/app/store.py
# 324,335 (SCHEMA vector), 483 (default MIGRATIONS_DIR), 504 (connect)
grep -n "COPY kitchen-qc/app" Dockerfile
# 29 — hanya app/, bukan migrations/
grep -n "run valkey\|run mediamtx\|run arq-worker\|run cctv-worker\|set -euo" infra/terraform/gcp/edge-startup.sh.tftpl
# 3 (set -euo pipefail), 45 valkey, 48 mediamtx, 53 arq-worker, 56 cctv-worker
grep -n "valkey_host" infra/terraform/gcp/main.tf
# 32 — prod: Memorystore host; hemat: google_compute_address.edge_internal
grep -c "^  [a-z0-9-]*:$" docker-compose.yml   # 23 (17 service + 6 volume)
```

Render mermaid (hanya 2 file yang berubah):

```bash
# mmdc tidak terpasang di mesin ini; dipakai shim npx (lihat §6)
PATH=/tmp/opencode/bin:$PATH ./render-diagrams.sh \
  docs/03-ARCHITECTURE-SPEC.md docs/work/2026-12-02-toposort-deploy-per-servis.md
```

Hasil: `docs/03-ARCHITECTURE-SPEC.md: 4 blok`, `blok: 4, gagal: 0, svg: 163`
(sebelumnya 160 svg; 3 SVG baru: `03-architecture-spec-02/03/04-flowchart.svg`).

Render lanjutan (setelah §13 ditambahkan):

```bash
PATH=/tmp/opencode/bin:$PATH ./render-diagrams.sh docs/03-ARCHITECTURE-SPEC.md
```

Hasil: `docs/03-ARCHITECTURE-SPEC.md: 6 blok`, `blok: 6, gagal: 0, svg: 165`
(2 SVG baru: `03-architecture-spec-05/06-flowchart.svg`). `03-architecture-spec-01-flowchart.svg`
ikut berubah karena render ulang seluruh file; di-revert (`git checkout --`) agar tidak ada churn
di blok yang isinya tidak berubah.

Cross-check egress — perintah yang dipakai:

```bash
grep -n "MTX_HLS_URL\|MTX_WHIP_URL" kitchen-qc/app/config.py       # 375-376: 127.0.0.1:19888/19889
grep -n "hlsAddress\|webrtcAddress\|rtspAddress" infra/mediamtx/mediamtx.yml  # 8888/8889/8554
grep -n "ports" -A3 infra/terraform/gcp/network.tf                 # 6379,8554,8888,8889 (subnet); 8888/8889 (viewer)
grep -rn "hls" frontend/*/nginx.conf frontend/cloudrun/nginx.conf.template  # kosong: tidak ada proxy /hls
grep -rn "S3_" docker-compose.yml infra/terraform/gcp/*.tf          # kosong: S3 tidak dikonfigurasi
grep -n "YOLO(" infra/cctv-worker/worker.py                         # 65: YOLO("yolov8n.pt")
grep -n "egress" infra/terraform/gcp/cloudrun.tf                    # 53: PRIVATE_RANGES_ONLY
grep -rn "router_nat" infra/terraform/gcp/*.tf                       # kosong: tidak ada Cloud NAT
```

Hasil: semua baris di tabel §13/§13.3 dapat ditunjuk ke `file:line` tersebut.

Ekspor PNG (2 diagram §13):

```bash
# ambil blok mermaid ke-5 dan ke-6 dari dokumen, lalu render PNG
python3 - <<'PY'
import re, pathlib
blocks = re.findall(r'```mermaid\n(.*?)```',
                    pathlib.Path("docs/03-ARCHITECTURE-SPEC.md").read_text(), re.S)
out = pathlib.Path("/tmp/opencode/egress"); out.mkdir(parents=True, exist_ok=True)
(out/"jalur.mmd").write_text(blocks[4]); (out/"toposort.mmd").write_text(blocks[5])
PY
PATH=/tmp/opencode/bin:$PATH npx -y @mermaid-js/mermaid-cli@11.4.2 -p puppeteer.json \
  -i /tmp/opencode/egress/jalur.mmd -o /tmp/opencode/egress/jalur.png -w 2600 -H 1400 -b white -s 2
PATH=/tmp/opencode/bin:$PATH npx -y @mermaid-js/mermaid-cli@11.4.2 -p puppeteer.json \
  -i /tmp/opencode/egress/toposort.mmd -o /tmp/opencode/egress/toposort.png -w 1400 -b white -s 2
cp /tmp/opencode/egress/jalur.png    docs/diagrams/03-architecture-spec-s13-1-egress-jalur.png
cp /tmp/opencode/egress/toposort.png docs/diagrams/03-architecture-spec-s13-2-egress-toposort.png
```

Hasil: `jalur (5168, 2510) RGB` 545 KB · `toposort (2768, 908) RGB` 167 KB
(dibaca ulang dengan Pillow untuk memastikan ukuran & mode; kedua gambar diperiksa visual —
teks label tidak terpotong).

Verifikasi dokumen:

```bash
python3 scripts/verify_docs.py --fast
```

Hasil: `FAIL: 23 masalah` — **semuanya work log lama** (mis.
`2026-12-01-ticket-f01-f15.md` kurang bagian §1–§8). Tidak ada satu pun yang menunjuk
file tugas ini; tidak ada kegagalan link/mermaid/spec. Kegagalan ini sudah ada di branch
sebelum tugas ini (bukan akibat perubahan di sini).

## 4. Keputusan

- **Sumber tepi = manifest, bukan niat.** `depends_on` compose, `depends_on` + referensi implisit
  terraform (`local.valkey_host` → `edge_internal`/`redis_instance`), `COPY` di Dockerfile, dan
  `connect()` di `store.py`. Diagram tanpa tepi yang tidak bisa ditunjuk barisnya tidak dipakai.
- **Dua graf, bukan satu.** CLOUD dan DOCKER punya dependensi berbeda (Memorystore vs container
  Valkey, VM edge vs worker compose, migrasi otomatis vs tidak). Menggabungkannya menyembunyikan
  justru jebakan yang mahal.
- **Urutan linear ikut ditulis**, karena "toposort" berarti satu *linear extension*; diagram saja
  tidak membuktikan tidak ada siklus.
- **Skema DB dipisah jadi T15/T16** meski terraform tidak memodelkannya: `CREATE EXTENSION` dan
  migrasi SQL adalah prasyarat runtime API yang nyata (O1/O2 di §12.3), dan di CLOUD keduanya
  manual.
- **Verdict egress mengikuti kode, bukan asumsi biaya.** Klaim "YOLO round-trip internet"
  gugur karena worker dan MediaMTX berada di VM yang sama dengan sumber `127.0.0.1:8554`
  (`worker.py:28`). Klaim "S3 di luar VPC" juga gugur: S3 tidak dikonfigurasi di compose
  maupun terraform, sehingga yang berjalan adalah fallback disk. Yang benar-benar keluar
  internet justru gateway AI — itu dicatat sebagai E4 walau tidak disebut di pertanyaan.
- **Jebakan dicatat sebagai X1–X7, bukan diperbaiki.** Memperbaiki port `19888/19889` dan
  proxy `/hls` berarti mengubah perilaku runtime (butuh test + keputusan owner); tugas ini
  hanya cross-check + diagram.

## 5. Open question

- `OQ-DEPLOY-1` — Apakah `kitchen-qc/migrations/*.sql` harus ikut image (`COPY kitchen-qc/migrations`)
  atau dijalankan sebagai job terpisah? Dampak: di CLOUD sekarang migrasi **tidak pernah** jalan
  (O2). Pemilik: owner/arsitek. Sementara: dokumentasi menyuruh menerapkan manual (T16).
- `OQ-DEPLOY-2` — Urutan `T18 → T17` (VM edge sebelum API) dipilih agar Valkey profil hemat sudah
  hidup saat API start; terraform tidak memaksa urutan ini. Perlu keputusan apakah Cloud Run API
  harus menunggu VM (menambah waktu deploy) atau boleh start dengan cache error.
- `OQ-EGRESS-1` — Port MediaMTX di kode (`19888/19889`) ≠ binary (`8888/8889`) ≠ firewall
  (`8888/8889`). Pilih satu: ubah default `config.py:375-376` + `api.py:1908-1910` +
  `store.py:1318-1320` ke 8888/8889, atau tambah port 19888/19889 ke firewall. Dampak: selama
  belum diputuskan, jalur API→MediaMTX selalu gagal di CLOUD dan "privat" tidak terbukti.
- `OQ-EGRESS-2` — Object storage: matikan `S3_ENABLED` di CLOUD (agar tidak menunggu 2 dtk per
  upload), atau arahkan `S3_ENDPOINT_URL` ke S3 eksternal, atau pakai GCS SDK langsung?
  Dampak: bytes foto/frame hari ini hanya di disk VM/container, hilang saat redeploy.
  Penentu: owner (biaya egress vs kehilangan data).
- `OQ-EGRESS-3` — Bobot `yolov8n.pt` di-bake ke image `cctv-worker` atau diunduh saat run
  pertama? Dampak: bila egress VM ditutup, worker gagal start (`set -euo pipefail`).

## 6. Yang dilewati

- Tidak menjalankan `terraform plan/apply` — tidak ada kredensial GCP di sesi ini; graf CLOUD
  diverifikasi lewat pembacaan `.tf`, bukan eksekusi. Dampak: tepi implisit terraform bisa meleset
  bila provider menambah dependensi; mitigasi: `terraform graph` saat apply pertama.
- Tidak menjalankan `docker compose up` — Docker daemon mati di mesin ini (`docker-compose.yml:3-5`).
  Graf DOCKER belum dibuktikan dengan container nyata.
- **Cross-check egress tidak diuji dengan lalu lintas nyata.** Tidak ada `tcpdump`/VPC Flow Logs
  atau `gcloud` di sesi ini; verdict E1–E5 berasal dari pembacaan kode + konfigurasi, bukan
  pengukuran. Dampak: klaim "privat" belum terbukti secara jaringan. Tindak lanjut: nyalakan
  VPC Flow Logs di subnet, buktikan `API→MTX` tidak keluar internet setelah X1 diperbaiki.
- Tidak mengukur volume egress (byte/bulan) untuk gateway AI maupun HLS; angka biaya di
  `docs/research/LIVE-STREAMING.md` tidak diperbarui di tugas ini.
- PNG **tidak** dihasilkan oleh `./render-diagrams.sh` (skrip itu hanya SVG). Ekspor PNG memakai
  perintah manual di §3, jadi PNG bisa basi bila blok mermaid diubah tanpa ekspor ulang.
  Dampak: gambar PNG di dokumen tidak ikut dijaga `verify_docs.py`; sumber kebenaran tetap blok
  mermaid + SVG. Tindak lanjut: tambahkan mode `--png` ke `render-diagrams.sh` bila PNG dipakai
  di slide/laporan.
- Verifikasi penuh (`python3 scripts/verify_docs.py` tanpa `--fast`) belum dijalankan pada sesi ini;
  yang dijalankan hanya `--fast` + render 2 file. Dampak: pytest 200 test tidak ikut diverifikasi
  ulang untuk perubahan dokumentasi ini (tidak ada kode yang berubah).
- `mmdc` (mermaid-cli) tidak terpasang global di mesin ini, sehingga `./render-diagrams.sh` gagal
  dengan `mmdc: command not found` pada percobaan pertama. Render berhasil setelah memakai shim
  `npx @mermaid-js/mermaid-cli@11.4.2` di `/tmp/opencode/bin/mmdc` (di luar repo, tidak di-commit).
  Dampak: `scripts/verify_docs.py` penuh (yang memanggil `./render-diagrams.sh` tanpa PATH shim)
  akan tetap gagal di mesin ini sampai `npm i -g @mermaid-js/mermaid-cli` dijalankan.
- `docs/03-ARCHITECTURE-SPEC.md` §1 selain baris `Deploy` masih angka lama (74 test, SQLite,
  1 endpoint). Tidak diperbarui di tugas ini; angka otoritatif ada di `AGENTS.md` §1 dan
  `docs/05-TRACEABILITY.md`. Dampak: pembaca bisa salah kutip §1; tindak lanjut: sapu bersih §1
  di tugas terpisah.

## 7. Next step

- [ ] Putuskan `OQ-DEPLOY-1` (migrasi ikut image vs job) lalu perbarui §12.3 O2.
- [ ] Jalankan `terraform graph` saat apply pertama dan bandingkan dengan §12.1.
- [ ] Hidupkan Docker daemon, jalankan `docker compose up -d valkey postgres meal-qc-api`, catat
  waktu healthy nyata di §12.2.
- [ ] Sapu §1 `03-ARCHITECTURE-SPEC.md` agar tidak bertentangan dengan AGENTS.md §1.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Diagram egress §13 (PNG + SVG) | `scripts/verify_docs.py --fast` (cek link `diagrams/*.png` ada + render mermaid) | Link PNG putus → gambar hilang di dokumen; blok mermaid rusak → render `gagal > 0` |
| Deploy CLOUD (semua fitur) | `scripts/verify_docs.py` (render mermaid §12) | Urutan salah → API crash tanpa `vector` (O1), tabel migrasi hilang (O2), worker edge tidak naik (O4) |
| Deploy DOCKER/compose (semua fitur) | `scripts/verify_docs.py` (render mermaid §12) | Volume lama tanpa extension → API tidak start; PWA 502 sampai API siap (O3/O5) |
| F01 foto ompreng / F03 voice | `kitchen-qc/tests/test_api_f01.py`, `kitchen-qc/tests/test_api_f03_voice.py` (tidak dijalankan sesi ini) | Bila API tidak pernah hidup karena urutan deploy, dua jalur hero tidak bisa didemokan |
| F11 live monitor / CCTV (egress §13) | `kitchen-qc/tests/test_prototype_contracts.py` (tidak dijalankan sesi ini) | X1/X2 (port 19888/19889) → publish HLS/WHEP 502 di CLOUD; X3 (tanpa `/hls`) → tile jatuh ke snapshot, "live" bukan live |
| Upload foto/frame/nota → object storage (§13 E3) | `kitchen-qc/tests/test_object_store.py` (skip bila S3 tak terjangkau) | X4 (`S3_ENABLED` default true + localhost) → tiap upload menunggu ±2 dtk lalu fallback disk; bytes hilang saat redeploy |
| Verdict AI F01/F02/F07 (egress §13 E4) | `kitchen-qc/tests/test_adapter_*` (tidak dijalankan sesi ini) | Egress gateway AI tidak bisa dihindari; bila ditutup demi biaya, seluruh verdict `needs_review` |
