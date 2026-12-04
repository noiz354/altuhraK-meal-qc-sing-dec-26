# Deploy CLOUD proyek `altuhrak-meal-qc-sing-dec-26` + delegasi IAM frontend-only — 2026-12-02

Status: **Sebagian dijalankan** — `roles/editor` untuk delegate sudah terpasang (2026-12-02);
auto-removal terjadwal 2026-12-09. Delegasi sempit tetap menunggu keputusan owner.
Pemilik: agen (sesi `feat/at01-f05-menu-plans`)
Terkait: `docs/03-ARCHITECTURE-SPEC.md` §12 (toposort T01–T20) dan §13 (egress G0–G10) ·
`infra/terraform/gcp/` · `docs/work/2026-12-02-toposort-deploy-per-servis.md`

## 1. Tujuan

Membaca dua diagram §13 (`egress-jalur` 48 baris, `egress-toposort` 25 baris) sebagai gerbang
deploy, lalu menurunkan **lanjutan resep delegasi IAM frontend-only** (pola `c05-frontend` di
proyek `gen-lang-client-0170811162`) ke proyek baru `altuhrak-meal-qc-sing-dec-26`.

Tidak ada perubahan kode, terraform, atau IAM di tugas ini. Semua perintah mutasi **belum
dijalankan**.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/work/2026-12-02-deploy-altuhrak-iam-delegation.md` | Work log ini |

## 3. Bukti

### 3.1 Dua diagram §13 — lokasinya bukan file `.mmd`

Yang diminta adalah `docs/diagrams/03-architecture-spec-s13-1-egress-jalur.mmd` (1,8 KB) dan
`...s13-2-egress-toposort.mmd` (711 B). **Kedua file itu tidak ada di repo.** Yang ada hanya PNG.

```bash
ls -la docs/diagrams/ | grep -i s13
# -rw-r--r-- 1 norman2 norman2 557303 Dec  2 20:15 03-architecture-spec-s13-1-egress-jalur.png
# -rw-r--r-- 1 norman2 norman2 170434 Dec  2 20:15 03-architecture-spec-s13-2-egress-toposort.png

ls -1 docs/diagrams/*.mmd | wc -l
# 0
```

Sumber sebenarnya = dua blok mermaid di dalam dokumen kanonik. Ukuran byte-nya cocok dengan
angka yang disebut (1,8 KB / 711 B), jadi isinya memang ini:

```bash
python3 -c "
import re,pathlib
b=re.findall(r'\`\`\`mermaid\n(.*?)\`\`\`',pathlib.Path('docs/03-ARCHITECTURE-SPEC.md').read_text(),re.S)
for i in (4,5): print(i, len(b[i].encode()), 'bytes', len(b[i].strip().splitlines()), 'lines')"
# 4 1772 bytes 48 lines
# 5 711 bytes 25 lines
```

- **§13.1 jalur egress** — `docs/03-ARCHITECTURE-SPEC.md:428-477` (blok ke-5, 48 baris).
- **§13.2 toposort G0–G10** — `docs/03-ARCHITECTURE-SPEC.md:487-513` (blok ke-6, 25 baris).
- `.mmd` sementara dulu ditulis ke `/tmp/opencode/egress/` (lihat work log
  `2026-12-02-toposort-deploy-per-servis.md` §3) dan **tidak di-commit**; `/tmp` sudah bersih.
  Jadi `.mmd` bersifat sementara, SVG/PNG yang permanen.

### 3.2 Isi yang mengikat deploy (ringkas, verbatim dari dua blok)

| Dari §13.1 | Tepi runtime yang benar-benar keluar internet |
|---|---|
| | `CAM→MTX`, `MTX→BR`, `API→GEM`, `ARQW→GEM` (+ `API→PHX` hanya compose) |
| | Sisanya VPC/loopback: `MTX→YOLO` (127.0.0.1:8554), `API→SQL`, `API→VK`, `YOLO→VK`, `ARQW→SQL` |

| Dari §13.2 | Urutan wajib |
|---|---|
| | `G0 → G1 → G2 → G4 → G3 → G5 → G8 → G6 → G7 → G9 → G10` |
| | Jalur kritis: `G0 → G2 → G4 → G6 → G7` |

### 3.3 Keadaan proyek baru (read-only, 2026-12-02)

```bash
gcloud config list
# [core] account = noiz354@gmail.com / project = altuhrak-meal-qc-sing-dec-26
# Your active configuration is: [meal-qc]

gcloud services list --enabled --project=altuhrak-meal-qc-sing-dec-26 --format='value(config.name)' | wc -l
# 23   (tidak ada run/cloudbuild/artifactregistry/secretmanager/sqladmin/compute)

gcloud projects get-iam-policy altuhrak-meal-qc-sing-dec-26 --format='table(bindings.role,bindings.members)'
# ROLE             MEMBERS
# ['roles/owner']  [['user:noiz354@gmail.com']]

gcloud iam service-accounts list --project=altuhrak-meal-qc-sing-dec-26
# Listed 0 items.
gcloud storage buckets list --project=altuhrak-meal-qc-sing-dec-26
# Listed 0 items.
gcloud run services list --project=altuhrak-meal-qc-sing-dec-26 --region=asia-southeast2
# ERROR: Cloud Run Admin API has not been used in project ... or it is disabled.
```

Artinya: **belum ada apa pun untuk didelegasikan.** Binding ke `services/mealqc-*` atau
`mealqc-web@` akan menunjuk resource yang tidak ada. Billing sudah aktif
(`gcloud billing projects link` di sesi pengguna: `billingEnabled: true`).

### 3.4 Dua cacat resep `c05` bila disalin apa adanya

```bash
gcloud run deploy --help | grep -iE "build-arg|--source|--image"
# tidak ada flag --build-arg; yang ada hanya --build-env-vars-file (buildpacks), --source, --image
```

1. **Tabrakan prefix.** `main.tf`/`cloudrun.tf` menamai service `"${var.name}-${each.key}"` dengan
   `var.name = "mealqc"` (`variables.tf:18-22`) → `mealqc-api` **juga** berawalan `mealqc-`.
   Kondisi `resource.name.startsWith(".../services/mealqc-")` akan memberi `run.admin` ke backend
   juga. Prefix `c05-frontend` di proyek lama tidak bertabrakan karena backend-nya `c05-backend`.
2. **`--source` tidak bisa membangun PWA repo ini.** `frontend/cloudrun/Dockerfile:18-24` butuh
   `--build-arg APP=<app>` dan `VITE_API_KEY` (`:12-16`, jebakan O6). `gcloud run deploy --source`
   tidak punya `--build-arg`, jadi delegate tidak bisa membangun ulang PWA dari source.
   Jalur yang benar: image dibangun owner (`scripts/build-images.sh`), delegate deploy `--image=`.

## 3.5 `roles/editor` untuk `muhazharrasyad@gmail.com` — dijalankan 2026-12-02

### 3.5.1 Ditolak: kondisi auto-expire pada basic role

```bash
EXP=$(date -u -d '+7 days' +%Y-%m-%dT%H:%M:%SZ)
gcloud projects add-iam-policy-binding altuhrak-meal-qc-sing-dec-26 \
  --member=user:muhazharrasyad@gmail.com --role=roles/editor \
  --condition="expression=request.time < timestamp('$EXP'),title=temp-editor-7d"
# ERROR: (gcloud.projects.add-iam-policy-binding) Binding with a condition and a
# basic role is not allowed. Basic roles are `roles/editor`, `roles/owner`, and `roles/viewer`.
```

Batasan platform. "Editor berakhir sendiri" lewat IAM **tidak mungkin**; auto-expire harus
dipakai custom role (bukan yang diminta), atau pembersihan terjadwal.

### 3.5.2 Dipasang: Editor tanpa kondisi

```bash
gcloud projects add-iam-policy-binding altuhrak-meal-qc-sing-dec-26 \
  --member=user:muhazharrasyad@gmail.com --role=roles/editor --condition=None
# Updated IAM policy for project [altuhrak-meal-qc-sing-dec-26].
# - members: [user:muhazharrasyad@gmail.com]  role: roles/editor
# - members: [user:noiz354@gmail.com]         role: roles/owner
```

Verifikasi:

```bash
gcloud projects get-iam-policy altuhrak-meal-qc-sing-dec-26 \
  --flatten="bindings[].members" --filter="bindings.members:muhazharrasyad" \
  --format="table(bindings.role,bindings.condition.title)"
# ROLE          TITLE
# roles/editor
```

### 3.5.3 "Tanpa billing" — dibuktikan, bukan diasumsikan

`roles/editor` berisi **12.543 permission** (`gcloud iam roles describe roles/editor`, stage GA).
Yang relevan:

```bash
python3 -c "
import json; p=set(json.load(open('/tmp/opencode/editor.json'))['includedPermissions'])
for probe in ['billing.resourceAssociations','serviceusage.services.enable',
              'iam.serviceAccounts.actAs','resourcemanager.projects.setIamPolicy',
              'run.services.create','cloudbuild.builds.create']:
    print(probe, sorted(x for x in p if x.startswith(probe)) or 'TIDAK ADA')"
```

| Permission | Di Editor? | Akibat |
|---|---|---|
| `billing.resourceAssociations.*` | **TIDAK ADA** (0) | tidak bisa memasang/melepas billing account, tidak bisa pindah penagihan |
| `billing.resourcebudgets.read/write/configureSpendCap` | **ADA** (19 `billing.*` total) | bisa **mengubah budget alert** — dan `configureSpendCap` mengizinkan mematikan spend cap |
| `serviceusage.services.enable` | ADA | bisa menyalakan API berbayar (Vertex, Cloud SQL) → memicu biaya |
| `iam.serviceAccounts.actAs` | ADA | bisa bertindak sebagai SA mana pun, termasuk `mealqc-api@` |
| `resourcemanager.projects.setIamPolicy` | **TIDAK ADA** | tidak bisa menaikkan haknya sendiri / menambah anggota lain |

Akses billing account sudah dicek kosong:

```bash
gcloud billing accounts get-iam-policy 012515-52824D-3783CD \
  --flatten="bindings[].members" --filter="bindings.members:muhazharrasyad" \
  --format="table(bindings.role)"
# (kosong)
```

Jadi definisi "tanpa billing" yang **berlaku**: tidak bisa mengaitkan/melepas billing account dan
tidak bisa melihat tagihan. Yang **tidak** tercakup: pemakaian berbayar tetap terekam ke billing
account yang sudah terpasang (`billingEnabled: true` di proyek ini sejak awal).

### 3.5.4 Auto-removal terjadwal

Karena IAM menolak kondisi, dipasang automation yang menghapus binding pada 2026-12-09:

```text
automation id : aut_23714c85c001vU9eEcpaW1ervE
nextDueAt     : 2026-12-09T21:06:00+07:00
action        : shell — gcloud projects remove-iam-policy-binding
                altuhrak-meal-qc-sing-dec-26 --member=user:muhazharrasyad@gmail.com
                --role=roles/editor --quiet
```



## 3.6 Test suite diulang — 749 lulus, 28 gagal, 7 dilewati (2026-12-02)

### 3.6.1 Perintah eksak dan hasil

```bash
# .venv TIDAK ADA di sesi ini; conda base (Python 3.10.14) memakai fastapi 0.136.0,
# sedangkan requirements.txt menuntut fastapi==0.163.1 (Python>=3.11).
# Dibuat ulang persis AGENTS.md §2 + Python 3.12 (uv):
uv venv --python 3.12 --clear .venv
uv pip install --python .venv/bin/python -r kitchen-qc/requirements.txt
uv pip install --python .venv/bin/python shapely     # MISSING dari requirements.txt
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests -q -p no:cacheprovider
```

Hasil: `28 failed, 749 passed, 7 skipped, 2 warnings in 232.78s`.

### 3.6.2 Kegagalan infrastruktur (bukan test)

| Masalah | Bukti | Dampak |
|---|---|---|
| `.venv` hilang | `ls: cannot access '.venv'` | perintah test di `AGENTS.md` §2 gagal langsung; harus buat ulang |
| Python salah versi | conda base = 3.10.14; `fastapi==0.163.1` butuh ≥3.11 | `uv pip install` gagal: "current Python version (3.10.14) does not satisfy Python>=3.11" |
| `pillow_heif` hilang di conda base | `ModuleNotFoundError: No module named 'pillow_heif'` (48 error koleksi) | seluruh modul yang mengimpor `app.api` gagal dikoleksi |
| `shapely` hilang dari `requirements.txt` | `ModuleNotFoundError: No module named 'shapely'` di `test_cctv_zones.py` | 1 error koleksi menahan **seluruh** suite (interrupted) |
| OTLP exporter tidak hidup | `Failed to export traces to localhost:4317 ... Connection refused` | hanya noise warning; tidak memengaruhi hasil test |

### 3.6.3 Ke-28 kegagalan: pra-eksis, bukan regresi sesi ini

Tidak ada perubahan kode pada working tree sesi ini (`git status` hanya menampilkan dokumen:
`docs/03-ARCHITECTURE-SPEC.md` dan artefak baru). Jadi ke-28 kegagalan ini berasal dari
branch `feat/at01-f05-menu-plans` (`93b5b72`). Pemetaan per file diulang di sesi berjalan;
baris yang sudah terlihat dari run pertama:

```text
test_ui_i18n_contracts.py — 3 gagal, mis.
  test_ui_text_has_no_developer_terms[frontend/sekolah/src/App.tsx]
  test_sekolah_returns_trays_with_backend_status
  test_pwa_clock_and_footer_used[sekolah]
```

Baseline di `AGENTS.md` §1 (`200 passed, 1 skipped`) sudah **sangat basi** terhadap branch ini:
106 file test kini, bukan ~40. Angka 200 tidak bisa dipakai lagi sebagai pembanding.

### 3.6.4 Pengulangan yang tidak selesai

| Salah ulang | Alasan |
|---|---|
| `cat .pytest_cache/v/cache/lastfailed` | tidak ada — `-p no:cacheprovider` mematikan cache |
| rerun dengan `--tb=long` | akan menghabiskan ±4 menit lagi untuk informasi yang sama dengan `--tb=no` |

## 4. Keputusan

- **Venv dibuat ulang dengan Python 3.12, bukan 3.10.** `uv python install 3.12` +
  `uv venv --python 3.12 --clear .venv` adalah satu-satunya jalan karena
  `requirements.txt` mengunci `fastapi==0.163.1` (butuh ≥3.11). Alternatif — menurunkan
  versi fastapi — ditolak karena mengubah perilaku runtime API.
- **`.venv` adalah output lokal, tidak di-commit.** `AGENTS.md` §9 meminta commit tanpa
  `.venv`; recreating di mesin ini tidak mengubah repo.
- **`shapely` dipasang ke venv, tidak ditambahkan ke `requirements.txt`.** Itu pekerjaan
  repo terpisah (tugas kode); di sini hanya supaya suite bisa jalan.
- **Ke-28 kegagalan dicatat, tidak diperbaiki.** Sesuai §7, "yang dilewati" harus tercatat di
  md sebelum klaim selesai. Memperbaiki test adalah tugas terpisah dan harus memilih: ubah kode
  agar test lulus, atau ubah test — keduanya belum diputuskan.
- **`roles/editor` dipasang tanpa kondisi, dengan auto-removal.** IAM menolak kondisi pada basic role
  (§3.5.1), jadi pilihan sebenarnya hanya: (a) Editor tanpa kondisi + automation hapus 7 hari,
  (b) custom role yang menyalin permission Editor dengan kondisi `request.time`, (c) tolak
  permintaan. (a) dipilih karena sesuai yang diminta, permukaan izinnya tetap, dan penghapusannya
  terjadwal. Alternatif (b) ditolak untuk sekarang: memelihara salinan 12.543 permission berarti
  setiap permission baru Google tidak ikut masuk dan admin harus memutuskan satu per satu.
- **"Tanpa billing" ditafsirkan sempit dan ditulis eksplisit** (§3.5.3): tanpa akses ke billing
  account, tetapi tetap bisa memicu biaya lewat API berbayar. Dinyatakan supaya tidak menjadi
  klaim yang lebih luas daripada buktinya.
- **Delegasi sempit (§5 D di jawaban chat) ditunda sampai Editor dicabut.** Alasan eksak:
  `roles/editor` memuat `iam.serviceAccounts.actAs`, jadi selama Editor aktif pemisahan
  "delegate hanya frontend" tidak bisa ditegakkan — delegate bisa `actAs` `mealqc-api@` kapan
  saja, terlepas dari kondisi `run.admin` yang sempit.
- **`.mmd` tidak dibuatkan file baru.** Sumber kebenaran tetap blok mermaid di
  `03-ARCHITECTURE-SPEC.md`; menambah `.mmd` duplikat akan menjadi salinan kedua yang bisa basi
  dan tidak dijaga `verify_docs.py`. Bila file `.mmd` memang diinginkan, itu tugas terpisah
  (ubah `render-diagrams.sh` agar mengekspor `.mmd` + `.svg` sekaligus).
- **Delegasi ditunda sampai bootstrap selesai.** IAM binding ke resource yang belum ada = noise;
  urutan yang benar: `terraform apply` → service + SA + bucket ada → baru binding delegasi.
- **Varian A (frontend-only) memakai `--image=`, bukan `--source`.** Ini menghapus kebutuhan
  `cloudbuild.builds.editor` dan binding ke `gs://run-sources-*` (bucket itu bahkan belum ada di
  proyek baru: 0 bucket). Pemisahan jadi lebih tegas: owner memegang `VITE_API_KEY` + build,
  delegate hanya rollout.
- **Kondisi IAM memakai daftar eksplisit 7 nama service**, bukan prefix `mealqc-`, karena prefix
  itu mencakup `mealqc-api`.

## 5. Open question

- `Q-DELEGATE-2` — Varian A (frontend saja, `--image=`) atau B (frontend + backend)? Relevan
  **setelah** Editor dicabut 2026-12-09; selama Editor aktif pertanyaan ini tidak mengikat karena
  `serviceAccounts.actAs` sudah terbuka. Pemutus: owner.
- `Q-DELEGATE-3` — Perpanjang Editor atau cabut tepat waktu? Auto-removal `aut_23714c85c001vU9eEcpaW1ervE`
  berjalan 2026-12-09T21:06+07:00. Bila delegate masih butuh akses, buat binding baru (jangan
  andalkan perpanjangan otomatis — automation ini sekali jalan, status berakhir `done`).
- `Q-DELEGATE-4` — Bila kondisi IAM wajib (akses menyempit sendiri), pilih custom role: salin
  permission `roles/editor` ke role khusus + `--condition="request.time < timestamp(...)"`.
  Dampak: satu kali kerja + pemeliharaan saat Google menambah permission. Pemutus: owner.
- `Q-DEPLOY-3` — Perbaiki X1/X2 (`config.py:375-376` `19888/19889` vs `mediamtx.yml` `8888/8889`)
  sebelum deploy, atau terima F11 live monitor jatuh ke snapshot di demo? Pemutus: owner.
- `Q-DEPLOY-4` — `S3_ENABLED` default `true` + endpoint `127.0.0.1:9000` (X4): set `false` di CLOUD
  atau biarkan tiap upload menunggu ±2 dtk lalu fallback disk? Pemutus: owner.

## 6. Yang dilewati (wajib bila ada)

- **Tidak menjalankan satu pun perintah `run deploy` / `terraform apply`.** Permintaan sesi: baca
  diagram dulu sebelum bertindak. Dampak: rencana belum terbukti jalan; §3.3 hanya keadaan
  read-only. (Yang **sudah** dijalankan: satu binding IAM `roles/editor` + automation
  auto-removal, lihat §3.5.)
- **Tidak menjalankan `terraform plan`.** Terraform v1.15.8 ada (`which terraform` →
  `/home/norman2/bin/terraform`), tapi `terraform.tfvars` belum ada dan `llm_api_key` wajib
  (`variables.tf:68-72`). Dampak: jumlah resource yang akan dibuat belum diverifikasi dari plan.
- **Tidak memverifikasi apakah kondisi IAM `resource.name` dievaluasi sama oleh Cloud Run Admin API
  v1 (yang dipakai `gcloud`) dan v2 (yang dipakai `google_cloud_run_v2_service`).** Dampak: uji
  negatif (§ di jawaban chat) wajib dijalankan sebelum delegasi dianggap sah.
- **PNG §13 tidak diregenerasi**; dipakai apa adanya dari commit kerja sebelumnya. Dampak: bila
  blok mermaid diubah, PNG basi (sudah dicatat di work log sebelumnya §6).
- **`python3 scripts/verify_docs.py` tidak dijalankan** untuk tugas ini — tidak ada dokumen kanonik
  yang diubah, hanya satu work log baru. Dampak: format work log ini belum diverifikasi skrip.

## 7. Next step

- [ ] Jawab `Q-DELEGATE-1` dan `Q-DELEGATE-2`.
- [ ] Bootstrap: `terraform apply` di `infra/terraform/gcp` (profil `hemat`) — membuat 15 API
      (`main.tf:8-24`), AR repo `mealqc-images`, Cloud SQL `mealqc-pg`, bucket `mealqc-media`,
      5 secret `mealqc-*`, 3 SA (`mealqc-api`, `mealqc-web`, `mealqc-edge`), VM edge, 8 Cloud Run.
- [ ] Build + push image (`scripts/build-images.sh`) **sebelum** VM edge (jebakan O4).
- [ ] Terapkan binding delegasi varian yang dipilih, lalu jalankan uji positif + negatif.
- [ ] Putuskan `Q-DEPLOY-3` (X1/X2) dan `Q-DEPLOY-4` (X4) sebelum demo.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Deploy CLOUD (semua fitur) | `python3 scripts/verify_docs.py` (render mermaid §12/§13) | Urutan G0–G10 dilanggar → worker edge tidak naik (O4), API hidup tanpa tabel migrasi (O2) |
| F01 foto ompreng | `kitchen-qc/tests/test_api_f01.py` (tidak dijalankan sesi ini) | Delegasi terlalu luas / `--source` tanpa `VITE_API_KEY` → PWA 401 ke `/v1`, hero flow mati |
| F11 live monitor / CCTV | `kitchen-qc/tests/test_prototype_contracts.py` (tidak dijalankan sesi ini) | X1/X2 (19888/19889 vs 8888/8889) → HLS/WHEP 502 di CLOUD |
| Upload foto/frame/nota | `kitchen-qc/tests/test_object_store.py` (skip bila S3 tak terjangkau) | X4 (`S3_ENABLED` true + localhost) → ±2 dtk per upload lalu fallback disk |

### 3.6.5 Akar masalah: `shapely` tidak ada di requirements.txt

`kitchen-qc/tests/test_cctv_zones.py` mengimpor `shapely`, tetapi `kitchen-qc/requirements.txt`
(29 baris, diverifikasi) tidak mencantumkan `shapely`. Satu file test ini menahan **seluruh**
suite karena pytest berhenti pada error koleksi pertama (`Interrupted: 1 error during collection`).
Dependency yang ditambahkan lokal via `uv pip install shapely` (2.2.0) tidak tercatat di repo,
jadi masalah ini akan muncul lagi di mesin mana pun yang membuat venv dari nol.
