# REVIEW — 5 Kandidat YOLO Kitchen/PPE/CCTV

Hasil clone `git clone --depth 1` (timeout 60 dtk per repo). Status clone:

| Repo | Hasil |
|---|---|
| BigSmokeweb/KitchenGuard-AI | **GAGAL — repo kosong**: clone sukses, tetapi branch `master` tidak punya commit apa pun (`.git` saja, 0 file). Deskripsi GitHub (YOLOv11s/FastAPI/Telegram) tidak ada kodenya. |
| oloyedev/VisionTrack | sukses |
| Utkarshsomvanshi45/SafeVision-AI | sukses |
| leosanjit10/YOLOv8-CCTV-Analytics-System | sukses |
| hoanghapham/kitchen-monitoring | sukses |

Catatan: repo #24 `zeynbabid246-beep/realtime-site-safety-monitoring` tidak
di-clone (sesuai instruksi, hanya top-5); GitHub API mengembalikan 404 untuknya.

## Inspeksi per repo

### 1. oloyedev/VisionTrack (B)
- Dockerfile/compose: tidak ada.
- Entrypoint: Streamlit (`app.py` dashboard); deteksi/tracking offline di
  `detect.py`/`detector.py`/`processor.py`; sumber RTSP via `camera.py` +
  MediaMTX (`mediamtx/`, termasuk `mediamtx.exe` Windows — tak terpakai di Linux).
- Model: `yolov8n.pt` disertakan (lokal, Ultralytics).
- DB: **PostgreSQL via psycopg** (`database.py`, `app.py`) — satu-satunya
  dari 5 kandidat ini yang dipakai.
- Lisensi: `?` (tidak ada file lisensi di repo).
- Kelas: deteksi + tracking (ByteTrack) + sesi PostgreSQL + dashboard Streamlit.

### 2. Utkarshsomvanshi45/SafeVision-AI (C)
- Dockerfile/compose: `docker-compose.yml` **kosong (0 byte)**; `backend/dockerfile`
  (lowercase, non-standar) ada.
- Entrypoint: FastAPI backend (`fastapi==0.136.1`, `fastapi-mail`) + frontend
  Vite/React+TS (`frontend/`, `package.json`, `vercel.json`). Bukan vision-first:
  platform safety generik (login/email/webcam test).
- Model `.pt`/`.onnx`: **tidak ada** di repo.
- DB: tidak ditemukan `postgres`/`sqlite`/`mongo` di requirements; tampaknya
  tidak ada schema DB nyata.
- Lisensi: `?` (tidak ada file lisensi).

### 3. leosanjit10/YOLOv8-CCTV-Analytics-System (B)
- Dockerfile/compose: tidak ada.
- Entrypoint: Streamlit dashboard (`dashboard.py`) + pipeline CLI/async
  (`video_detection.py`, `app.py`); ada `tests/test_analytics.py`.
- Model: **tidak disertakan** (harus unduh `yolov8n.pt` Ultralytics sendiri).
- DB: **SQLite** (`database.py` — "SQLite event persistence and CSV export"),
  bukan PostgreSQL.
- Lisensi: `?` (tidak ada file lisensi).
- Fitur: ByteTrack, line-crossing, zone analytics, heatmap, event log, PDF
  report, CSV export — pola event log paling lengkap dari 5 kandidat.

### 4. hoanghapham/kitchen-monitoring (A)
- Docker: `docker/Dockerfile` + `docker/compose.yaml` (service `server`,
  port 8000) — **satu-satunya kandidat dengan Docker yang valid**.
- Entrypoint: FastAPI (`src/app/main.py`, `fastapi[standard]`) + Gradio UI
  (`src/gradio_ui/`); pipeline training scripts (`scripts/train_*.sh`,
  `train_yolo.py`) + tracker `configs/trackers/botsort.yaml` (BoT-SORT).
- Model: **tidak disertakan** (harus training sendiri).
- DB: tidak ada `postgres`/`sqlite`/`mongo` di `pyproject.toml`/compose.
- Lisensi: `?` (tidak ada file lisensi).
- Kelas: **dish & tray** → sub-kategori `empty`/`not_empty`/`kakigori`
  (dessert Jepang) — domain dapur nyata, tetapi bukan PPE/higiene.

### 5. BigSmokeweb/KitchenGuard-AI (A) — KOSONG
Lihat tabel di atas: tidak ada kode untuk diinspeksi. Pola yang diklaim di
deskripsi GitHub (YOLOv11s, FastAPI, Telegram alert, kitchen hygiene) tidak
dapat diverifikasi. **Jangan jadikan dasar adopsi** sampai repo-nya terisi.

## Rekomendasi akhir (kriteria Meal QC §3 P1 + §3A)

```mermaid
flowchart LR
    subgraph P1["P1 — larangan keras"]
        L1["model lokal: Ollama / ONNX / whisper.cpp / LoRA"]
        L2["semua inferensi wajib lewat gateway OpenAI-compatible via app/adapters/ + env"]
        L3["output AI advisory: AiResult (confidence + evidence), tanpa evidence = needs_review"]
    end
    L1 -.->|"dilanggar oleh 4 kandidat sehat"| R["Semua repo YOLO = runtime lokal Ultralytics (.pt)"]
    R -. "hanya boleh: referensi pola / kelas deteksi" .-> K["Meal QC tetap: FastAPI + PostgreSQL + Valkey + ARQ + gateway"]
```

**Putusan prinsip (berlaku untuk semua 5 kandidat):** semua repo di atas
menjalankan inferensi YOLO lokal (Ultralytics, file `.pt`, OpenCV) — itu
**PELANGGARAN P1** bila dipakai sebagai runtime produksi. P1 melarang model
lokal dan mewajibkan setiap inferensi lewat provider terdaftar di
`/v1/providers` dengan API kompatibel-OpenAI via `app/adapters/` + env.
Kelima repo ini **hanya boleh dipakai sebagai referensi pola** (kelas deteksi,
skema event/tracking, pola storage), bukan diintegrasikan langsung sebagai
engine inferensi. Tanpa `.pt` lokal, mereka tidak bisa jalan; dengan `.pt`
lokal, mereka melanggar P1. Jalur §3A Meal QC (flag media default OFF,
"Eksperimen · data simulasi") juga tidak dipenuhi satupun — tidak ada yang
punya flag OFF + label simulasi.

### Pilihan 1 (layak diuji sebagai pola): oloyedev/VisionTrack
- Alasan: satu-satunya kandidat dengan **PostgreSQL (psycopg)** — stack DB
  sama dengan Meal QC. Pola RTSP + ByteTrack + sesi PostgreSQL + dashboard
  Streamlit bisa ditiru untuk live ladder F11 (snapshot, bukan WebRTC) dan
  tabel event, tanpa menyentuh gateway.
- Yang dibuang bila diadopsi: runtime `yolov8n.pt` lokal + kode deteksi
  Ultralytics (P1), `mediamtx.exe` (Windows), Streamlit dashboard diganti
  React peran Meal QC, semua string/SQL mentah diganti `store.py` +
  `AiResult`.
- Risiko: lisensi `?` — belum aman untuk copy-paste kode; gunakan sebagai
  inspirasi pola saja sampai ada lisensi eksplisit.

### Pilihan 2 (layak diuji sebagai pola): hoanghapham/kitchen-monitoring
- Alasan: satu-satunya dengan **Docker valid** (`Dockerfile` + `compose.yaml`)
  dan **domain dapur nyata** (dish→empty/not_empty + BoT-SORT tracking).
  Pola dish-state (empty vs sisa) paling dekat ke sinyal Q1–Q4 ompreng
  `m1.precheck` Meal QC — berguna sebagai referensi bagaimana
  mengkuantifikasi "sisa di piring".
- Yang dibuang: Gradio UI (diganti per-peran React), training scripts
  lokal + tracker lokal (P1), adapter FastAPI lokal bila berlawanan dengan
  `kitchen-qc/app/api.py`; `kakigori` tidak relevan untuk MBG.
- Risiko: lisensi `?`; tidak ada DB — pola storage harus ditulis ulang ke
  PostgreSQL.

### Yang TIDAK dipilih
- **SafeVision-AI**: compose kosong, tidak ada model, tidak ada DB, platform
  generik di luar domain dapur — nilai adopsi ~0, risiko bloat (frontend
  React kedua, melanggar "jangan tambah framework frontend kedua").
- **YOLOv8-CCTV-Analytics-System**: pola event log/heatmap/PDF bagus, tetapi
  SQLite bertentangan dengan PostgreSQL wajib Meal QC dan tidak ada Docker.
  Polanya bisa ditiru dari VisionTrack + store sendiri tanpa repo ini.
- **KitchenGuard-AI**: repo kosong — tidak ada yang bisa diuji. Klaimnya
  (kitchen hygiene + FastAPI + Telegram) tetap dicatat sebagai referensi
  konsep, bukan bukti kode.
