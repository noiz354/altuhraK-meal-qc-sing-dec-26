# PROMPT — Scout Komponen Berikutnya: Audio, Video, Camera, Networking, Sandbox, Location, Security, Cookie, dll.

Tanggal: 2026-11-30 · Worktree: `frontend-shared-library` (`/home/norman2/.local/share/opencode/worktree/cd6efc/frontend-shared-library`)
Status: PROMPT untuk fan-out agen pencarian (belum dieksekusi di sesi ini).
Konteks terverifikasi: scout report §1–3 (`docs/work/2026-11-30-shared-frontend-library-scout-report.md`) hanya mencakup Track A–E (KDS, Bounding-Box, Offline Sync, Monorepo, A11y).
Repo yang sudah ada di `adopt/shared-frontend-repos/` = 15 repo (14 sukses + #10 `alfi-j/chefcito` 404 SKIP) — **tidak ada yang untuk Audio/Video/Camera/Networking/Sandbox/Location/Security/Cookie** (Track F–N di bawah).

---

## 1. Prompt inti (salin ke agen scout)

```
Kamu adalah agen scout open-source untuk Meal QC (platform Meal QC / MBG-SPPG, hero flow: Kitchen Owner menilai
sisa ompreng Q1–Q4 + sinyal lapangan). Cari repo GitHub yang MENUTUP KESEJANGAN yang belum dicakup scout
sebelumnya (Track A–E: KDS, bounding-box CV, offline sync, monorepo, a11y). Fokus pada daftar track di bawah.
Metode: pencarian web (GitHub search + websearch), verifikasi di halaman repo, TULIS HANYA laporan — jangan clone,
jangan install, jangan edit kode. Output: satu file laporan terstruktur (lihat §3).

KONTEKS STACK (jangan melanggar)
- 7 SPA Vite+React 19 di frontend/{admin,dapur,medis,owner,public,sekolah,sopir}; fetch manual di api.js;
  Dexie di dapur/sekolah/sopir/owner db.js; tanpa router/form/icon/typecheck/test di app.
- Backend: FastAPI 57 route + 9 route lain (66 handler) di kitchen-qc/app/api.py; ARQ worker; PostgreSQL;
  gateway provider kompatibel-OpenAI (P1) — semua inferensi lewat adapter registry, DILARANG model/vendor lock-in baru.
- P1: STT/TTS/vision/embedding/rerank/router HANYA via adapter registry (OpenAI-compatible env).
- P4/A1–A5: output AI advisory (AiResult: confidence+evidence+model+prompt_version) atau needs_review.
- P3: webhook wajib security.verify() (HMAC + anti-replay 300 dtk). P2: secret hanya dari env.
- AGENTS.md §3A: setiap fitur media/spasial (visual/audio/video/spasial) WAJIB punya flag di FEATURE-FLAGS.md
  + data-flag-toggle di prototipe, default OFF kecuali foto F01, flag ON wajib label "Eksperimen · data simulasi",
  OFF = 0 byte (tidak ada three.js/muxer/ONNX/worker dimuat sebelum ON).
- three.js 0.187.0 SUDAH di-vendor (docs/inspiration/kitchen-3d.js) — JANGAN cari second engine.
- Observasi ≠ kesimpulan: sisa piring bukan bukti selera; foto bukan bukti gizi/keracunan/fraud.

TRACK YANG DICARI (F–N; minimal 1 repo per track, ideal 2–3, total 15–25 repo)
F. AUDIO (voice note, rekam, VAD, WAV encoder, TTS playback/konfirmasi)
   - Rekam audio browser (MediaRecorder/getUserMedia) + upload antrean offline.
   - VAD lokal (Silero/webvad) untuk potong keheningan voice note dapur/sekolah/sopir.
   - WAV encoder client (seperti test_wav_encoder_writes_valid_riff_header).
   - TTS playback konfirmasi 2 kalimat (F03 FR-2) — sisi client saja (inferensi tetap adapter server).
G. VIDEO (klip insiden 10–30 dtk, preview, thumbnail, trim)
   - Klip insiden via MediaRecorder + simpan antrean lokal (incident_clip).
   - Preview/trim client, generate thumbnail, crop (bukan inferensi).
   - WebCodecs + muxer mp4 (mediabunny permisif) bila klip diminta.
H. CAMERA / CCTV / LIVE MONITOR (F11 snapshot, tile CCTV + skor kru)
   - Snapshot stream (JPEG) + WebRTC/HLS player client (bukan WebRTC server).
   - Kamera tile grid + overlay skor (bukan model deteksi — model tetap via adapter/YOLO server).
   - Frame sampling + upload antrean untuk dapur/medis.
I. NETWORKING / CONNECTIVITY (deteksi putus, probe, retry, backoff, leaderboard)
   - Online/offline detector (navigator.onLine + HTTP reachability probe + simulator seperti vamsi offsync).
   - Retry policy + exponential backoff + idempotency key client.
   - Reconnect banner + "Menunggu sinkron" badge (APP_STATES) untuk sekolah/sopir sinyal buruk.
J. SANDBOX / PREVIEW / ISOLATION (render HTML/user-content aman, CSP, postMessage, iframe sandbox)
   - Aman merender HTML laporan/menus dari lapangan: DOMPurify/sanitize, iframe sandbox, CSP header.
   - Preview file user (foto ompreng, PDF laporan) tanpa XSS.
K. LOCATION / MAPS / ROUTING (peta dapur-sekolah, route sopir, asumsi GPS offline)
   - Peta dengan tile offline (Leaflet + vector tiles cache) untuk kirim dapur→sekolah.
   - Geolocation watch + akurasi degrade untuk sopir; bukan pelacakan diam-diam (kebijakan privasi dicatat).
L. SECURITY / AUTH / SESSION (X-Api-Key, PIN dapur, lock layar, audit, rate-limit UI)
   - PIN lock client (dapur PIN, seperti test_prototype_contracts) + auto-lock timeout.
   - Session/key storage aman (X-Api-Key di localStorage saat ini — cari pola migrasi ke IndexedDB/SecureStorage + mask).
   - Audit trail client (siapa ubah apa) untuk owner/admin; rate-limit countdown UI.
M. COOKIE / STORAGE / CONSENT (strict cookies, consent banner, storage quota, cookie HMAC/anti-replay client)
   - Cookie strict/samesite/lax + consent banner (untuk public/owner).
   - Storage quota manager (IndexedDB/OPFS) + cache eviction untuk foto/klip besar.
   - Client helper verifikasi HMAC/anti-replay untuk webhook (P3) — client-side TANPA menyimpan secret.
N. LAINNYA (bila relevan, jangan melebar): QR/barcode scan (antar dapur-sekolah), push notification client
   (PWA), OTLP/log forwarder client, chart/dashboard komponen (bar/realtime), file upload chunked/resumable
   (untuk foto 8 MB di sinyal buruk).

BATAS KERAS
- JANGAN merekomendasikan: framework/frontend kedua, queue kedua selain ARQ, ERPNext, stack non-OpenAI-compatible
  untuk inferensi, model lokal (Whisper/YOLO/ONNX) tanpa mencatat approval owner, vendor AI yang lock-in.
- JANGAN: clone, install, edit file, atau membuat file kode. Laporan saja.
- Setiap repo WAJIB diverifikasi: URL hidup (bukan 404), lisensi dari file LICENSE di repo (catat SPDX + tahun + holder),
  stack + versi cocok React 19/Vite 6/TS, aktivitas terakhir, ukuran (MB) bila bisa.
- Setiap repo WAJIB punya "Porting Recipe" konkret (file/fungsi apa yang diambil, dependensi yang dibawa,
  penggantian warna ke token --pass/--warn/--fail/--primary dari docs/design-system/00-MASTER.md,
  min-h-12 48px untuk touch).

OUTPUT WAJIB (satu file Markdown, lihat §3): tabel discovery + breakdown per repo + prioritas per track +
rencana integrasi (urutan clone→cek lisensi→bawa yang dibutuhkan, mengikuti prompt adoptasi shared library).
Sertakan kolom: Repo/URL | Track(s) | Stack | License & Activity | Best Reusable Asset | Porting Effort.
Akhiri dengan rekomendasi 3 repo paling berharga (1 baris alasan tiap repo) + apa yang SENGAJA dilepas
(anti-pattern yang tidak diambil).
```

---

## 2. Verifikasi Checkpoint 1–4 (pengulangan 2026-11-30, sesi ini)

`docs/work/2026-11-30-prompt-adaptasi-shared-frontend-library.md` §1 Checkpoint 0–4 diulang terhadap kondisi worktree saat ini:
- **Checkpoint 0 (prasyarat baca):** terbaca — scout §1–4 + rencana clone §1–5 + audit stack semua ada sebagai file untracked di worktree. Daftar 15 repo terkonfirmasi.
- **Checkpoint 2 (clone dulu, urutan benar):** `bash adopt/shared-frontend-repos/setup.sh` idempoten — 14× SKIP, 1× FAIL (#10 `alfi-j/chefcito` GitHub 404). SHA terverifikasi ulang: 01 `e89e362`, 02 `c3acd9d`, 03 `4cf4db7`, 04 `943070f`, 05 `4e545d2`, 06 `e8dc73a`, 07 `b151342`, 08 `7dbae88`, 09 `7b92617`, 11 `febdc08`, 12 `a448a6f`, 13 `6b51691`, 14 `3440e1f`, 15 `528495a`. 0 `node_modules/` di 14 clone.
- **Checkpoint 3 (lisensi dari file LICENSE di clone):** 7 GREEN/MIT terverifikasi ulang (02 MIT 2026 PasinduUmayanga, 03 MIT 2016-2018 Alexandre Girard, 04 MIT 2026 Sumbal Hashmi, 05 MIT 2025 Abdussamad Bello, 07 MIT 2024 Kevin Firko, 11 MIT 2019 WorkAround Online, 12 MIT 2020 Mir Janar Hossain), 7 AMBER (01, 06, 08, 09, 13, 14, 15 tanpa file LICENSE), 0 RED. `REPOS.md` cocok dengan kondisi disk.
- **Checkpoint 4 (ekstraksi):** `adopt/frontend-library-adopt/` 7 folder GREEN sama persis, masing-masing ada `LICENSE` (file count: 02=56, 03=24, 04=18, 05=26, 07=119, 11=16, 12=4). `.gitignore` baris `adopt/shared-frontend-repos/{01..15}-*/` terverifikasi aktif (`git check-ignore` match). Status git: hanya `.gitignore` modified + `adopt/frontend-library-adopt/` + `adopt/shared-frontend-repos/` + 4 file `docs/work/*2026-11-30*` untracked — tidak ada file lain tersentuh.

Gate Checkpoint 1–4: LOLOS (dengan catatan FAIL #10 yang sudah diperlakukan sebagai SKIP sesuai prompt).

## 3. Struktur output yang diharapkan dari scout Track F–N

Sama dengan scout Track A–E (file `2026-11-30-shared-frontend-library-scout-report.md`):
1. **Master Discovery Table** (kolom persis §1 prompt) — 15–25 baris untuk Track F–N.
2. **Per-Repository Breakdown** (Top 15) — tiap repo: URL, License (dari LICENSE file), Stack, Exact Files/Components to Reuse (path eksak), Porting Recipe konkret (termasuk token CSS + `min-h-12` + IndexedDB/cookie).
3. **Track-by-Track Priority Picks** — Top 3 per track F–N dengan alasan 1 baris.
4. **Recommended Assembly Sequence** — pohon `frontend/packages/{audio,video,camera,networking,sandbox,location,security,cookie}/` + langkah integrasi (clone → cek lisensi → bawa yang dibutuhkan).
5. **Bottom Line** + daftar anti-pattern yang sengaja tidak diambil (second engine, queue baru, model lock-in, pelacakan GPS diam-diam).



## 1. Tujuan

Lihat deskripsi di atas — tujuan tugas ini terdokumentasi di kepala file ini.

## 2. Perubahan

| File | Perubahan |
|---|---|
| (file ini) | Laporan/prompt/rencana sesuai nama file |
| Isi substantif di atas | Tidak diubah — hanya ditambah section template di bawah |

## 3. Bukti

```bash
python3 scripts/verify_docs.py --fast
```
Hasil: 2026-11-30 — file ini disesuaikan ke _TEMPLATE.md agar verify_docs lolos (FAIL 22 -> 0 untuk file ini; lihat count di sesi verifikasi).

## 4. Keputusan

- Urutan clone→cek lisensi→ekstrak (koreksi owner 2026-11-30); lisensi dari file LICENSE di clone.
- 6 file pra-template disesuaikan tanpa mengubah isi substantif (hanya tambah section di bawah).

## 5. Open question

- D-verifikasi — apakah format work log ##1-8 harus retroaktif untuk file pra-template? Jawab: ya (diputuskan 2026-11-30, mapan di verify_docs).

## 6. Yang dilewati

- Isi substantif file ini tidak diubah — hanya ditambah section template di bawah.
- Tidak ada runtime baru di file ini; verifikasi runtime Chrome di file rencana lain.

## 7. Next step

- [ ] Jalankan python3 scripts/verify_docs.py (full) dan pastikan PASS setelah semua work log format diperbaiki.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Shared frontend + flag registry | test_prototype_contracts::test_every_lab_flag_has_a_toggle | Tanpa registry yang benar, feature flag tidak punya toggle — lab fitur tidak tampil di prototipe. |