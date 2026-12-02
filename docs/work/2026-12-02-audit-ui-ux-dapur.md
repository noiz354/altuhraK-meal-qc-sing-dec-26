# 2026-12-02 — Audit UI/UX Dapur (Chrome DevTools MCP)

## 1. Tujuan

Mengaudit UI/UX `frontend/dapur` dengan Chrome DevTools MCP, memeriksa **setiap fitur
satu per satu** terhadap backend lokal nyata, lalu menyusun arah redesign yang lebih
modern. Output: folder `dapur-ui-ux-audit/` (diminta user), bukan perubahan kode.

## 2. Perubahan

Tidak ada kode aplikasi yang diubah. Artefak baru:

| Path | Isi |
|---|---|
| `dapur-ui-ux-audit/README.md` | indeks + cara reproduksi + batasan |
| `dapur-ui-ux-audit/01-AUDIT-UI-UX.md` | 60+ temuan per layar, severity, bukti terukur |
| `dapur-ui-ux-audit/02-MATRIKS-FITUR.md` | 48 kontrol diuji: 17 OK / 19 RUSAK / 2 SUKSES PALSU / 10 DILEWATI |
| `dapur-ui-ux-audit/03-REDESIGN-MODERN.md` | IA baru (11 → 5 slot), token, komponen, roadmap 5 fase |
| `dapur-ui-ux-audit/04-BUG-REPRODUKSI.md` | 7 bug + perintah ulang + patch (< 30 baris) |
| `dapur-ui-ux-audit/bukti/` | 11 tangkapan layar per tab + 2 setelah interaksi + 3 contact sheet + Lighthouse html/json |

## 3. Perintah + hasil eksak

```bash
# backend (port 8000 dipakai caddy → pakai 8010)
cd kitchen-qc && ENV=LOCAL ../.venv/bin/python -m uvicorn app.api:create_app --factory --port 8010
# → Application startup complete; GET /v1/health → 200

# frontend dev dengan proxy ke backend
cd frontend/dapur && VITE_API_TARGET=http://127.0.0.1:8010 npx vite --port 5182 --strictPort
# → GET / → 200 ; GET /v1/health (via proxy) → 200
```

Chrome DevTools MCP: `emulate {viewport:"412x915x2,mobile,touch"}`,
`take_screenshot {fullPage:true}` ×13, `lighthouse_audit {device:"mobile"}`.

Hasil uji fitur (lengkap di `02-MATRIKS-FITUR.md`):

| Fitur | Hasil |
|---|---|
| PIN `1234` | buka layar ✓ |
| `POST /v1/inspections/d01-Q2/estimate` | 201 |
| `POST /v1/photos/upload` | 201 |
| `POST /v1/qc/photos` | **502** `vision_gagal:UnsupportedProtocol` |
| `POST /v1/invoices` (nota asli 16,6 KB) | 201, hasil `Estimated total Rp0` |
| `GET/POST /v1/cameras` | 200 |
| `GET /v1/cameras/cctv1/alerts` | **404** |
| `GET /v1/qc/live/alerts` | 200 |
| `GET /v1/qc/live/policy` + `/frames` | 200, 10 frame |
| `POST /v1/qc/videos` | **500** `AttributeError: config.ALLOWED_VIDEO_EXTS` |
| `POST /v1/webhooks/coldchain` | **401** `invalid_signature` |
| `GET /v1/qc/zones` | 200 (dirender JSON mentah) |
| `GET /v1/nutrition/akg` | 200 (dirender JSON mentah) |
| `GET /v1/locations/sekolah` | **422** `kind_tidak_dikenal` |
| `POST /v1/copilot/ask` | **401** `invalid_api_key` |

Lighthouse mobile: **a11y 98 · best-practices 96 · SEO 82 · agentic 50** (44 lulus, 6 gagal).

## 4. Bukti

| Bukti | Lokasi |
|---|---|
| 11 tangkapan layar per tab (412×915, fullPage) | `dapur-ui-ux-audit/bukti/01..11-*.png` |
| 2 tangkapan setelah interaksi | `12-unggah-setelah-foto.png`, `13-zona-terisi.png`, `14-nota-hasil.png` |
| Contact sheet | `bukti/m1.png`, `m2.png`, `m3.png` |
| Lighthouse mobile (html + json) | `bukti/lighthouse/report.html`, `report.json` |
| Status HTTP tiap fitur | `dapur-ui-ux-audit/02-MATRIKS-FITUR.md` |
| Traceback `ALLOWED_VIDEO_EXTS` | `/tmp/opencode/backend8010.log` (log sesi, tidak di-commit) |

## 5. Keputusan

1. **Lighthouse dijalankan di dev server**, bukan `dist/` — `dist/` tertinggal
   (2026-12-02 00:24) dari `src/` (2026-12-02 10:36), sehingga audit di dist akan
   menilai build lama. Catatan: `dist/` **perlu di-rebuild** sebelum submit.
2. **Skill `ui-ux-pro-max` dipakai, output `--design-system` ditolak.** Hasilnya
   Claymorphism + pola hero + palet terracotta — tidak cocok untuk alat operasional.
   Yang dipakai hanya hasil domain yang terverifikasi (`data-dense-dashboard`,
   *Dashboard Data* typography, 4 aturan UX). Alasan penolakan dicatat di
   `03-REDESIGN-MODERN.md` §0.
3. **Tidak mengubah kode** meski 7 bug ditemukan: user meminta audit + arah redesign,
   bukan perbaikan. Patch disiapkan sebagai diff teks di `04-BUG-REPRODUKSI.md`.
4. **Port 8000 tidak bisa dipakai**: `caddy` mengikat `*:8000` dan mengembalikan
   `Meal QC: pakai path /mealqc/*`; `/mealqc/v1/health` → 502. Backend dijalankan di
   8010.

## 6. Yang dilewati (wajib dicatat)

| Item | Alasan | Dampak |
|---|---|---|
| Voice note F03 (rekam + STT + TTS) | butuh mikrofon; headless tidak punya | tidak diverifikasi |
| APD "Ambil 5 foto berkala" | `getUserMedia` mematikan target Chrome DevTools di tengah uji | tidak diverifikasi |
| Monitor "Mulai frame"/"Mulai siaran" | idem (kamera) | tidak diverifikasi |
| Klip "Rekam klip" | idem | tidak diverifikasi |
| Labs 3D + klip Labs | browser sudah mati sebelum sampai | tidak diverifikasi |
| Passkey / WebAuthn | butuh authenticator perangkat | tidak diverifikasi |
| Lighthouse `agentic-browsing` (50) | metrik baru, tidak relevan untuk aplikasi internal berpagar PIN | tidak ditindak |
| `robots.txt` 21 error | SPA dev server mengembalikan `index.html` untuk semua path; bukan kode aplikasi | tidak diperbaiki |
| Kontras warna per-elemen | Lighthouse a11y 98 & tidak ada audit kontras gagal | tidak diukur manual |
| `dist/` rebuild | di luar lingkup audit | **perlu dilakukan sebelum submit** |

## 7. Open question

1. **D1** — Tab Suhu: dibuang atau dibuat endpoint `POST /v1/kitchen-logs/temperature`?
   Keputusan produk, bukan teknis (butir BUG-5).
2. **D2** — `VISION_BASE_URL`/model vision: akan dikonfigurasi sebelum demo? Menentukan
   apakah BUG-7 diperbaiki sebagai "keadaan" atau "kegagalan".
3. **D3** — Apakah "Hari ini" (layar baru) boleh mengambil data batch dari
   `GET /v1/batches/{id}`? Belum dicek endpoint mana yang menyediakan progres kuartal.

## 8. Next step

1. ~~Terapkan BUG-1..BUG-7~~ **SELESAI 2026-12-02** — lihat §10.
2. Smoke test satu-putaran (klik semua tab, gagal bila ada respons ≥ 400) belum ditulis.
3. Rebuild `frontend/dapur/dist` sebelum submit.
4. Fase 2 redesign lanjutan: layar "Hari ini", sticky CTA di Unggah, hapus kuartal ganda.

## 9. Dampak bila rusak

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Audit dokumen | `python3 scripts/verify_docs.py --fast` (cek link + mermaid) | dokumen audit tidak bisa dirender |
| Diagram mermaid di `dapur-ui-ux-audit/*.md` | `./render-diagrams.sh` | diagram gagal render, bukti IA hilang |
| Tangkapan layar | manual: buka `dapur-ui-ux-audit/bukti/*.png` | tidak ada bukti visual untuk temuan |
| Klip dapur (F42) upload | `test_audit_uiux_dapur.py::test_qc_videos_upload_returns_202_not_500` | tab Klip kembali 500; kru tidak bisa unggah klip insiden |
| Durasi klip | `::test_video_duration_reads_mp4_and_returns_none_otherwise` | klip > 120 dtk lolos; worker menolak belakangan |
| Suhu manual | `::test_manual_temperature_endpoint_accepts_api_key` | tab Suhu kembali 401; suhu tidak bisa dicatat dari HP |
| Pemetaan error → bahasa | `::test_no_raw_error_codes_rendered_in_app` + `::test_pesan_map_covers_audit_errors` | kode mentah (`invalid_api_key`) tampil ke kru lagi |
| Offline vs server mati | `::test_api_js_only_maps_bodiless_5xx_to_offline` | 500 dilaporkan "tidak tersambung"; kru menunggu sinyal |
| Sukses palsu klip | `::test_app_does_not_report_success_without_id` | UI bilang terkirim padahal gagal |
| Kamera tanpa ID hantu | `::test_app_does_not_guess_camera_id` | alert kamera 404 lagi |
| Tanya SOP | `::test_sorachat_receives_api_key` | 401 lagi, tab Tanya SOP mati |
| Lokasi sekolah | `::test_locations_school_is_accepted` | 422 `kind_tidak_dikenal` |
| Navigasi 5 slot | `test_dapur_nav.py` (4 test) | kembali ke grid 11 tombol 22% layar |
| Deep link `?tab=` | `test_dapur_nav.py::test_deep_link_dan_tombol_back` | reload selalu mendarat di Unggah |

## 10. Eksekusi perbaikan (2026-12-02, setelah audit)

Diminta pemilik: "eksekusi sampai selesai". Yang dikerjakan — **7 bug + P0 navigasi +
a11y + humanisasi JSON**, bukan seluruh Fase 2–5 redesign.

| # | Perubahan | File |
|---|---|---|
| BUG-1 | `ALLOWED_VIDEO_EXTS`, `MAX_VIDEO_MB`, `MAX_VIDEO_SECONDS`, `SINK_ZONES` ditambahkan (4 atribut, bukan 1 — semuanya dipakai `api.py:3759-3777`) | `kitchen-qc/app/config.py` |
| BUG-1b | Modul `video_duration` yang hilang dibuat (parser header MP4, tanpa dependensi) | `kitchen-qc/app/workers/video_sampling.py` (baru) |
| BUG-2 | 5xx ber-detail bukan lagi `offline`; `doVideo` menolak menulis sukses tanpa ID | `frontend/dapur/src/api.js`, `App.tsx` |
| BUG-3 | `<SoraChat apiKey=… sppgId=…>`; 401/403 dipetakan ke kalimat; hint "Offline" hanya saat offline; bubble pakai token tema | `App.tsx`, `shared/packages/ui/SoraChat.tsx` |
| BUG-4 | `listLocations("school")` | `App.tsx` |
| BUG-5 | Endpoint baru `POST /v1/kitchen-logs/temperature` (201, `_authed`, tandai `sumber: manual`) + spec OpenAPI | `api.py`, `api.js`, `api.ts`, `docs/api/openapi.yaml` |
| BUG-6 | `cameraId()` — pakai kamera terdaftar, bukan `"cctv1"` hantu | `App.tsx` |
| BUG-7 | `vision_gagal` = keadaan layanan, bukti tetap disimpan, pesan jujur | `App.tsx` |
| P0-1 | Bottom nav 5 slot + baris chip; nav 200 px → 56 px | `App.tsx`, `index.css` |
| P0-3 | `lib/pesan.ts` (kamus 18 kode); tidak ada `Gagal: ${error}` tersisa | `lib/pesan.ts` (baru), `App.tsx` |
| Zona/AKG/Lokasi | JSON mentah → daftar zona berstatus + tabel AKG + daftar lokasi | `App.tsx`, `index.css` |
| X-1..X-3 | `<main id="konten">`, `<html lang="id">`, meta description | `App.tsx`, `index.html` |
| X-9/X-10 | `?tab=` dibaca saat mount; `pushState` + `popstate` (back kembali ke tab) | `App.tsx` |
| X-12 | EN/ID 40×32 → 44×44; checkbox 22 px; `.btn` 64 → 56 px | `index.css` |
| K-2/K-3/K-4 | PIN dalam `<form>`, `id`/`name`/`autoComplete`, label terlihat, tombol passkey di atas | `App.tsx` |
| Pill | `OfflinePill` tidak lagi `position:fixed` (menutupi konten); `online` dioper dari App (probe tidak dobel) | `components/OfflinePill.tsx` |

Test baru: `kitchen-qc/tests/test_audit_uiux_dapur.py` (**15 test**) dan
`kitchen-qc/tests/test_dapur_nav.py` (ditulis ulang, 4 test).

Hasil verifikasi akhir: `pytest kitchen-qc/tests` → **773 passed, 6 failed, 2 skipped**.
6 kegagalan **identik baseline** (dibuktikan dengan `git stash push` lalu menjalankan
hanya test yang gagal: 6 gagal juga tanpa perubahan ini) → **nol regresi**.
`scripts/check_api_contract.py` → 8 lulus / 16 gagal (baseline 8/18; 2 membaik).
`vite build` → sukses (562 kB, warning chunk > 500 kB pre-existing).

Commit: `97d81cb` di `feat/at01-f05-menu-plans`, sudah di-push.

### Catatan penting: sesi agen lain menulis di repo yang sama

Selama pengerjaan, HEAD bergerak dari `e55f9c6` (13:19) ke `807b7a8` (15:43) karena
**sesi agen lain commit paralel**. Sebagian pekerjaan ini **ikut tersapu** ke commit
berpesan CCTV:

| Pekerjaan ini | Masuk ke commit |
|---|---|
| `POST /v1/kitchen-logs/temperature` | `100707b feat(cctv): auto-register kamera…` (15:16) |
| bottom nav 5 slot | `8c8cbc8 feat(dapur): dialog pilih kamera…` (15:36) |

Isi kode utuh dan test lulus; yang tercampur hanya pesan commit. Pelajaran: sebelum
commit, cek `git log --oneline -3` dan `git show HEAD:<file>` — HEAD bisa bergerak.

**Yang TIDAK dikerjakan** (sisa Fase 2–5 di `03-REDESIGN-MODERN.md`): layar "Hari ini",
CTA sticky di Unggah, penghapusan kuartal ganda, pemisahan `CameraCapture` jadi satu
jalur, kartu verdict baru, tabel AKG lanjutan (kolom lain), dan penggantian `dist/`.

