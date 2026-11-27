# Dapur 3D skematik (Labs `kitchen3d`) — 2026-11-27

Status: **Berjalan** · Pemilik: agen
Terkait: `docs/FEATURE-FLAGS.md` · `docs/design-system/01-FITUR-DAN-LAYAR.md` §7 · `docs/research/KITCHEN-3D-REUSE.md` · `docs/inspiration/kitchen-3d.js`

## 1. Tujuan

Menambah satu layar opsional di Labs: denah 3D skematik enam zona dapur, dirender `three.js`,
dengan klik zona → sheet 2D yang sudah ada. Default OFF, tidak menyentuh jalur demo utama,
tidak menambah stack baru (tanpa bundler, tanpa React), dan tidak mengarang data.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/inspiration/assets/vendor/three.module.js` | Vendor three.js 0.187.0 (644 KB) |
| `docs/inspiration/assets/vendor/three.core.js` | Vendor inti three.js (1,5 MB) — `three.module.js` mengimpornya |
| `docs/inspiration/assets/vendor/OrbitControls.js` | Vendor `examples/jsm/controls/OrbitControls.js` (41 KB); baris impor `'three'` diubah jadi `'./three.module.js'` |
| `docs/inspiration/kitchen-3d.js` | Modul ESM baru: 6 zona, kamera orbit, raycast klik, label HTML, panel tombol zona (akses keyboard), `close()` yang mematikan render loop dan melepas konteks WebGL |
| `docs/inspiration/app.js` | `FLAG_DEFAULTS.kitchen3d=false`; handler buka/tutup dengan dynamic `import()`; sheet zona; Esc menutup sheet → 3D; fokus kembali ke tombol |
| `docs/inspiration/index.html` | Kartu Labs `kitchen3d` + tombol `Buka dapur 3D`; div overlay `#k3d`; chip "9 flag lab" |
| `docs/inspiration/styles.css` | Gaya overlay 3D + kunci scroll body saat overlay terbuka |
| `docs/inspiration/screenshots/dapur-3d.png` | Bukti tangkapan layar (Chrome, 1440×1000) |
| `docs/FEATURE-FLAGS.md` | Baris registry `kitchen3d` (Lab, default OFF) |
| `docs/design-system/01-FITUR-DAN-LAYAR.md` | Baris `Dapur 3D (Labs)` di tabel cakupan §7 |
| `docs/research/KITCHEN-3D-REUSE.md` | Riset build-vs-reuse: tabel kandidat, prompt yang dipakai, verifikasi lokal, prompt GitHub reusable, §7 verifikasi GitHub API + hipotesis penggunaan per repo |
| `docs/research/source/kitchen-3d-reuse-model-{a,b}.md` | Teks asli jawaban dua model frontier (bukan bukti), dengan klaim yang terbukti salah ditandai |
| `docs/research/source/kitchen-3d-reuse-model-c.md` + §7.6 | Ronde 4: 12 kandidat spasial tambahan (panzoom, easy-floorplan, svg-pan-zoom) + verifikasi API; dua repo ternyata tanpa lisensi |
| `docs/research/MEDIA-CAPTURE-REUSE.md` + `source/media-capture-model-{a,b}.md` | Riset terpisah: WebCodecs/mediabunny untuk klip insiden dan Web Audio/WAV untuk F03; tidak ada kode diubah, VAD lokal ditandai melanggar P1 |
| `AGENTS.md` §3A | Kebijakan: setiap permukaan visual/audio/video/spasial wajib punya baris registry + toggle, default OFF, 0 byte saat OFF, P1 berlaku, status hanya naik lewat `05-TRACEABILITY` dengan bukti |
| `docs/FEATURE-FLAGS.md` | Baris `voice_note` dan `incident_clip` (status Rencana, demo “—”, belum ada kode) |

Alur yang dipasang:

```mermaid
flowchart LR
  A["Labs: toggle kitchen3d"] --> B["Buka dapur 3D"]
  B --> C["import() kitchen-3d.js"]
  C --> D["render 6 zona + label"]
  D --> E["klik zona / tombol zona"]
  E --> F["sheet 2D (zona)"]
  F -->|"Pengiriman"| G["catatan rantai dingin"]
  C -.->|"WebGL gagal"| H["pesan: pakai layar Dapur 2D"]
  B -.->|"flag OFF"| I["0 byte three.js dimuat"]
```

## 3. Bukti

```bash
node -e "fetch('https://registry.npmjs.org/three/latest').then(r=>r.json()).then(j=>console.log(j.version,j.license))"
```
Hasil: `0.187.0 MIT`. Build `three.module.min.js` **tidak ada** di 0.187.0 (hanya
`three.module.js` + `three.core.js`), jadi vendor memakai file non-minified: 2,2 MB total.

```bash
node --check docs/inspiration/app.js                              # exit 0
node --input-type=module --check < docs/inspiration/kitchen-3d.js # exit 0
python3 scripts/verify_docs.py --fast                             # PASS
```

Bukti browser (Chrome DevTools MCP, `http://localhost:8765/docs/inspiration/`):

| Uji | Hasil |
|---|---|
| Flag OFF, muat halaman | request script: `chart.umd.min.js`, `app.js`; **tidak ada** `three*.js`/`kitchen-3d.js` |
| Buka 3D | `canvas: 1`, `labels: 6`, tombol zona: 6, ukuran canvas 1395×890 |
| Klik zona Pengiriman | sheet `Pengiriman`, meta = teks `DECISIONS.coldchain.meta`; tombol membuka sheet `Rantai dingin` |
| Esc | Esc pertama menutup sheet, Esc kedua menutup 3D; `#k3d.innerHTML` = 0, fokus ke `#k3d-open` |
| Tombol Tutup overlay | overlay hidden, kanvas dilepas, fokus kembali |
| WebGL dipaksa gagal (`getContext` → null) | teks `.k3d-fail` tampil + toast; Esc tetap menutup overlay |
| Preferensi | auto-rotate mengikuti `prefers-reduced-motion` (belum diuji dengan emulasi) |
| Prompt v2 (§7.5 riset) | `enableDamping` + pixel ratio ≤1,5: overlay tetap jalan, tanpa error konsol; rasio canvas 1,00 di layar dpr=1, jadi batas 1,5 belum terpicu |

Tangkapan layar: [`../inspiration/screenshots/dapur-3d.png`](../inspiration/screenshots/dapur-3d.png)

Catatan: `node --check <file>.js` pada Node 22 **lolos** untuk file ESM yang rusak; yang
valid adalah `node --input-type=module --check < file`.

## 4. Keputusan

- **Tidak reinvent:** riset kandidat (Blueprint3D, react-planner, xeokit, IFC.js, model-viewer,
  A-Frame, Babylon, Speckle) tidak ada yang cocok statis-tanpa-build + lisensi permisif.
  Yang dipakai hanya `three.js` + `OrbitControls`; 6 kotak + status = ±150 baris.
  Tabel kandidat + verifikasi ada di `docs/research/KITCHEN-3D-REUSE.md`.
- **Vendor, bukan CDN:** demo harus jalan offline. Tanpa bundler; `three.module.js` mengimpor
  `./three.core.js` apa adanya, satu baris impor OrbitControls ditulis ulang.
- **Lazy import saat tombol diklik:** perangkat yang tidak membuka 3D tidak membayar parse/memori;
  kegagalan WebGL tertangkap satu `try/catch`.
- **Hanya satu zona berstatus:** tidak ada data lokasi per batch/insiden di domain. Zona
  Pengiriman memakai `DECISIONS.coldchain.meta` (suhu 48 °C saat serah terima, ambang D12 belum final).
  Zona lain sengaja netral dan sheet-nya menyatakan tidak ada data. Tidak ada animasi aliran ompreng.
- **Aksesibilitas:** label 3D bukan satu-satunya jalan; daftar tombol zona di bawah kanvas
  membuka sheet yang sama, dan semua fakta tetap ada di layar 2D.
- **Z-index:** overlay 55 (di bawah scrim 60/sheet 70) agar sheet 2D tetap di atas; `setAnimationLoop(null)`
  saat ditutup supaya GPU tablet tidak merender di latar.

## 5. Open question

- `Q-K3D-1` — Data per zona belum ada (sensor/suhu/lokasi batch). Tanpa itu 3D tetap demonstrasi
  visual, bukan alat triase. Dampak: nilai fitur di penilaian. Pemutus: pemilik produk.
- `Q-K3D-2` — Ukuran vendor 2,2 MB (non-minified) karena 0.187.0 tidak mengirim build min ESM.
  Perlu minify manual atau pin versi lain bila ini keluar dari Labs. Dampak: waktu muat.
- `Q-K3D-3` — Perilaku `prefers-reduced-motion` dan tablet Android lama belum diukur di perangkat nyata.

## 6. Yang dilewati

- `Q-K3D-1`–`Q-K3D-3` belum terjawab (data zona, vendor 2,2 MB, perangkat nyata).
- Review baris-per-baris `media-capture.js` bukan bagian tugas ini.
- Rincian akumulasi: `docs/work/2026-11-27-yang-dilewati.md` §6.6.

## 7. Next step

- [ ] Uji di tablet/HP target (WebGL2, frame time, suhu) sebelum demo.
- [ ] Putuskan sebelum submit: dipertahankan sebagai Labs atau dimatikan (`FEATURE-FLAGS.md` §1.5).
- [ ] Bila dipertahankan, tambahkan satu kalimat skrip demo 3 menit yang menjelaskan batas data zona.

## 7. Lanjutan 2026-11-27 — audio & video dibangun

Permintaan: AGENTS.md harus memuat fitur audio dan video, dan keduanya harus benar-benar ada
dengan feature flag — bukan baris "Rencana".

### 7.1 Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/adapters/vultr_stt.py` | Baru: STT id-ID (`/audio/transcriptions`) + ekstraksi log via chat. `STTError` agar kegagalan tidak jadi transcript kosong |
| `kitchen-qc/app/api.py` | `POST /v1/kitchen-logs/voice` (201): validasi ekstensi/ukuran/durasi WAV, STT, ekstraksi, gate, simpan, audit |
| `kitchen-qc/app/store.py` | Tabel `kitchen_logs` + `save_kitchen_log()` (audit chain sama) |
| `kitchen-qc/app/config.py` | `MAX_AUDIO_SECONDS=120`, `LOG_PROMPT_VERSION=f03-v0` |
| `kitchen-qc/tests/test_api_f03_voice.py` | 9 test: 401, 415, 413 ukuran, 413 durasi 121 dtk, 422 tanpa `sppg_id`, angka bukan kata, ogg lewati cek durasi, 502 saat STT gagal, audit chain |
| `kitchen-qc/tests/test_adapter_stt.py` | 4 test `httpx.MockTransport`: multipart + auth, retry 3× lalu raise, ekstraksi, JSON rusak → needs_review |
| `docs/inspiration/media-capture.js` | Baru: perekam WAV 16 kHz (`AudioContext` + `ScriptProcessor`) dan perekam klip WebM 30 dtk, simpan ke IndexedDB, lazy-load |
| `docs/inspiration/app.js` | Flag `voice_note`/`incident_clip`, `openMedia()`, Esc menutup perekam |
| `docs/inspiration/index.html` + `styles.css` | 2 kartu Labs + overlay `#media`, chip "13 flag lab" |
| `docs/specs/F03-*.md`, `docs/05-TRACEABILITY.md`, `docs/FEATURE-FLAGS.md`, `AGENTS.md` §3A | Status dan endpoint diperbarui |

### 7.2 Bukti

```bash
.venv/bin/python -m pytest kitchen-qc/tests -q
```
Hasil: **87 passed** (74 sebelumnya + 13 baru).

Uji browser (Chrome DevTools, `localhost:8765`):
- flag OFF → hanya 2 request script (`chart.umd.min.js`, `app.js`); `media-capture.js` tidak dimuat.
- `voice_note` ON → tombol "Buka perekam suara" membuka overlay; klik "Mulai rekam" tanpa mikrofon →
  pesan `Izin mikrofon ditolak. Rekaman tidak bisa dibuat di perangkat ini.`, tombol simpan tetap disabled.
- `wavBlob()` diuji langsung: 4 sampel → 52 byte, header `RIFF/WAVE/fmt /data`, 1 kanal, 16000 Hz, 16-bit.
- `incident_clip` ON → overlay klip; tanpa kamera → `Kamera tidak tersedia di perangkat ini.`
- Esc menutup overlay dan mengosongkan `#media` (innerHTML 0). `putClip()` → IndexedDB id 1, `countClips()` 1.
- Tangkapan layar: [`../inspiration/screenshots/voice-recorder.png`](../inspiration/screenshots/voice-recorder.png)

### 7.3 Keputusan

- **Batas 120 dtk hanya ditegakkan untuk WAV.** Durasi ogg/m4a butuh decoder; respons membawa
  `duration_checked:false` alih-alih mengaku sudah diperiksa. Ditandai `shortcut:` di `api.py`.
- **STT gagal → 502**, bukan transcript kosong. Petugas harus tahu laporannya tidak tercatat.
- **`confidence=0.0` untuk ekstraksi.** Model tidak mengirim skor keyakinan; memalsukan angka akan
  melanggar A1. Konsekuensi: semua log F03 berstatus `needs_review`.
- **Perekam di klien tidak melakukan inferensi** (P1). Audio hanya diubah ke WAV 16 kHz; video
  tidak dianalisis sama sekali.
- `ScriptProcessor` dipakai (deprecated) karena tidak butuh berkas worklet terpisah — aman di
  `file://`. Ditandai `shortcut:` di `media-capture.js`.
- TTS (FR-2), triase severity (FR-3), webhook eskalasi (P3) **belum** dibangun.

### 7.4 Bug yang ditemukan saat uji

`audioRecorder`/`videoRecorder` dideklarasikan `async` sehingga `mount()` mengembalikan Promise,
bukan fungsi cleanup → `TypeError: cleanup is not a function` saat Esc, overlay tidak pernah tertutup.
Diperbaiki dengan menghapus `async` dari kedua fungsi; Esc diuji ulang: `#media` hidden, innerHTML 0.

### 7.5 Open question

- `Q-MED-1` — VAD lokal dianggap model lokal (P1)? Belum dipakai; perlu keputusan sebelum dipakai.
- `Q-MED-2` — Apakah F03 wajib menerima `ogg`? WAV 120 dtk = 3,8 MB, jadi `wav` cukup.
- `Q-MED-4` (baru) — Klip insiden belum punya endpoint/layar; sekarang hanya antrean lokal.
  Dampak: fitur video belum punya jalur kirim. Pemutus: pemilik produk.
- `Q-MED-5` (baru) — IndexedDB antrean (`mealqc.media.v1`) tidak dibersihkan oleh "Reset demo".
  Dampak: klip uji menumpuk di perangkat demo.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| kitchen3d (3D 6 zona) | `test_prototype_contracts.py::test_3d_module_contract`, `::test_feature_modules_are_lazy_loaded` | three.js 2,2 MB termuat di setiap perangkat walau flag OFF; label zona tidak terbaca; GPU merender terus setelah overlay ditutup |
| F03 voice (FR-1) | `test_api_f03_voice.py::test_voice_returns_numbers_not_words`, `::test_voice_stt_failure_is_502_not_fake_success` | Laporan petugas hilang tanpa pesan, atau angka suhu/porsi tersimpan sebagai kata sehingga tidak bisa dihitung |
| voice_note (perekam) | `test_prototype_contracts.py::test_wav_encoder_writes_valid_riff_header` | WAV ditolak server (header salah) atau audio tidak bisa diputar saat review |
| incident_clip (perekam) | `test_prototype_contracts.py::test_media_module_contract` | Klip melebihi 30 dtk / format tidak bisa diputar; memori perangkat penuh |
| Semua flag Lab | `test_prototype_contracts.py::test_every_lab_flag_has_a_toggle`, `::test_every_toggle_is_registered_and_in_defaults` | Flag di registry tanpa saklar (demo mati) atau saklar tak terdaftar (fitur tak bisa dimatikan saat submit) |

## 9. Lanjutan — setiap fitur wajib punya test + dampak

Permintaan: semua fitur yang dibahas (visual, audio, video, spasial) harus selalu diuji dan
dampaknya disebut di setiap task.

### 9.1 Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/tests/test_prototype_contracts.py` | Baru, 10 test kontrak JS statis: flag↔toggle↔`FLAG_DEFAULTS`, lazy-load 3 modul, kontrak `kitchen-3d.js` (dispose/`setAnimationLoop(null)`/reduced-motion/ambang drag 6 px), kontrak `media-capture.js` (bukan `async`, batas 120 dtk/30 dtk, `video/webm`), header WAV via `node` (52 byte, RIFF, 16 kHz, mono, 16-bit), kontrak kunci passkey, dan aturan "setiap baris registry menyebut test" |
| `scripts/verify_docs.py` | `check_worklogs()` kini menuntut bagian `## N. Dampak` |
| `docs/work/_TEMPLATE.md` | §8 baru: tabel `Fitur | Test | Dampak bila rusak` |
| `docs/work/2026-11-27-*.md` (7 file) | §8 diisi per tugas |
| `docs/FEATURE-FLAGS.md` | Kolom `Test (nama eksak)` untuk 15 flag; baris tanpa test hanya boleh LOCKED |
| `docs/work/2026-11-27-yang-dilewati.md` | M1 diperbaiki (bukan "tidak direview" — yang benar: rekam sukses belum diuji), M5–M8 baru, P5 diperjelas |
| `AGENTS.md` §3A | Aturan 6 (tiap fitur punya test bernama) dan 7 (tiap tugas menyebut dampak) |

### 9.2 Bukti

```bash
.venv/bin/python -m pytest kitchen-qc/tests -q      # 98 passed
python3 scripts/verify_docs.py                      # PASS penuh
```

### 9.3 Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F01 foto → verdict | `test_api_f01`, `test_golden_f01` | Foto tanpa verdict valid; kontrak klien melenceng |
| F03 voice FR-1 | `test_api_f03_voice` (9), `test_adapter_stt` (4) | Laporan petugas hilang diam-diam atau angka tersimpan sebagai kata |
| kitchen3d | `test_3d_module_contract`, `test_feature_modules_are_lazy_loaded` | three.js 2,2 MB dimuat walau flag OFF; GPU merender setelah overlay ditutup |
| voice_note | `test_wav_encoder_writes_valid_riff_header` | WAV ditolak server karena header salah |
| incident_clip | `test_media_module_contract` | Klip >30 dtk / format tak bisa diputar |
| passkey_login | `test_passkey_lock_contract` | Layar Dapur terkunci tanpa jalan keluar |
| Semua flag Lab | `test_every_lab_flag_has_a_toggle`, `test_every_toggle_is_registered_and_in_defaults`, `test_every_registry_row_names_its_test` | Fitur tak bisa dimatikan saat submit, atau registry mengklaim fitur yang tak ada |

### 9.4 Yang dilewati

| # | Yang dilewati | Alasan | Dampak | Tindak lanjut |
|---|---|---|---|---|
| T1 | Alur klik perekam (rekam sukses → simpan → IndexedDB) tidak otomatis | Butuh mikrofon/kamera nyata + Playwright | Hanya jalur izin-ditolak dan encoder yang terbukti | Uji manual di perangkat + Playwright bila ada | 
| T2 | Test kontrak membaca berkas, bukan menjalankan halaman | Tanpa harness UI | Regresi urutan state (bukan markup) bisa lolos | Playwright untuk 3 alur Lab |
| T3 | `check_worklogs` hanya memeriksa ada/tidaknya heading `Dampak` | Isi tabel tidak divalidasi | Tabel bisa diisi asal | Validasi jumlah baris = jumlah fitur yang disentuh |
