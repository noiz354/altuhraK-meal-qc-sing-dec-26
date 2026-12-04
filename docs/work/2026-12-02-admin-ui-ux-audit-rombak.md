# 2026-12-02 — Audit UI/UX + rombak admin (frontend/admin)

Worktree: `feat/admin-ui-modern` (`~/.local/share/opencode/worktree/cd6efc/admin-ui-modern`).
Artefak audit: `admin-ui-ux-audit/` di root repo utama.

## 1. Tujuan

Audit UI/UX `frontend/admin` dengan Chrome DevTools MCP, uji **setiap** fitur satu per satu
terhadap backend nyata, lalu rombak tampilan menjadi modern. Cakupan rombak **hanya frontend
admin**; backend tidak diubah.

## 2. Perubahan

| Area | Perubahan |
|---|---|
| Shell | `src/components/Shell.tsx` — sidebar 6 tujuan + bar tab di mobile, topbar dengan pemilih batch global, `aria-current` |
| Routing | `src/App.tsx` — routing hash (`#/ringkasan`, `#/sidak`, `#/ai`, `#/galeri`, `#/operasional`, `#/master`), batch terbaru dipilih otomatis |
| Umpan balik | `src/lib/action.tsx` — `useAction()` + `<Feedback>` (`role=status`/`alert`, warna status, sebab + langkah berikutnya), `Empty`, `Tag`, `Kpi` |
| Pesan | `src/lib/pesan.ts` — kamus kode backend → kalimat (pola sama dengan `dapur/src/lib/pesan.ts`) |
| Halaman | `src/pages/{Ringkasan,Sidak,Ai,Galeri,Operasional,Master}.tsx` |
| Providers | `src/Providers.tsx` — tabel + form berlabel, "Cache" dihapus (dipindah ke Operasional dengan konfirmasi) |
| CSS | `src/index.css` — shell/sidebar/topbar/feedback/empty/tag, nilai hanya dari `design-tokens.css` |
| Hapus | `src/api.js` (duplikat), `src/Providers.jsx` (kode mati) |
| Vite | `vite.config.js` — `VITE_PORT`/`VITE_API_TARGET` bisa diatur (dipakai untuk menunjuk backend 8011) |
| Shared | `frontend/shared/packages/ui/NotificationPanel.tsx:147` — `color: var(--on-primary, #041411)` (perbaikan kontras 1,8:1) |

## 3. Bukti — perintah + hasil eksak

```bash
# typecheck — 2 error lama di shared/ui (bukan file yang disentuh)
cd frontend/admin && npx tsc --noEmit
# ../shared/packages/ui/LabsClip.tsx(54,15): error TS2304: Cannot find name 'setErr'.
# ../shared/packages/ui/TriageBulk.tsx(36,18): error TS2345: Argument of type 'Blob' is not assignable to parameter of type 'string'.

# build
npx vite build
# ✓ 2342 modules transformed. dist/assets/index-BnWoexoq.js 373.57 kB │ gzip: 111.70 kB
# (sebelum rombak: index-CU033xkA.js 383.73 kB │ gzip: 118.86 kB)

# backend terisolasi
psql ... -c "CREATE DATABASE mealqc_admin_audit OWNER mealqc"          # CREATE DATABASE
pg_dump ... mealqc --schema-only | psql ... mealqc_admin_audit          # 61 tabel
ENV=LOCAL DATABASE_URL=...5433/mealqc_admin_audit uvicorn ... --port 8011
curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8011/v1/health # 200

# frontend
VITE_API_TARGET=http://127.0.0.1:8011 npx vite --port 5178 --host 127.0.0.1
curl -s -o /dev/null -w '%{http_code}' -H 'X-Api-Key: dev-admin-token' http://127.0.0.1:5178/v1/batches # 200

# lighthouse (Chrome DevTools MCP, desktop)
# sebelum: Accessibility 95 · Best Practices 100 · SEO 82 · Agentic 50 · 45 lulus / 5 gagal
# sesudah: Accessibility 100 · Best Practices 100 · SEO 82 · Agentic 50 · 49 lulus / 4 gagal

# render diagram
./render-diagrams.sh admin-ui-ux-audit/01-AUDIT-UI-UX.md admin-ui-ux-audit/04-REDESIGN-MODERN.md
# blok: 2, gagal: 0
```

Ukuran terukur di browser (`evaluate_script`):

| Metrik | Sebelum | Sesudah |
|---|---|---|
| `scrollHeight/innerHeight` desktop 1440×900 | 4768/813 = **5,9** | 900/900 = **1,0** |
| idem mobile 412×915 | 4620/940 = **4,9** | 1583/915 = **1,73** |
| `nav,[role=navigation]` | 0 | 1 (+6 `.nav-link`) |
| input tanpa `label[for]` (mobile, layar AI) | 23/27 | 0/5 |
| blok JSON mentah di layar | 6 fitur | 0 |
| jarak umpan balik dari tombol | 810 px | 0 px (inline) |

## 4. Keputusan

1. **Routing hash, bukan React Router.** 6 tujuan, tidak butuh nested route/loader; menambah
   dependensi hanya untuk itu melanggar batas "jangan tambah dependency untuk beberapa baris".
2. **`useAction()` + `<Feedback>` sebagai satu-satunya jalur umpan balik.** Akar temuan T02
   adalah status global di akhir `<main>`; memperbaikinya per tombol akan mengulang pola 20×.
3. **Batch dipilih di topbar** dan dipakai A02/AI, menggantikan instruksi teks
   "pakai batch yang dipilih di A02 di atas".
4. **Bug backend tidak diperbaiki** (Triase 500, Prediksi 404): di luar cakupan permintaan.
   UI menampilkan pesan jujur, bukan `HTTP 500`.
5. **`kind` lokasi memakai nilai kanonik backend** (`school`/`sppg`); label Indonesia hanya
   di tampilan. Opsi `supplier` dihapus karena tidak pernah valid.
6. **Strata dirender dari `StrataSchema.options`** agar UI dan Zod tidak bisa menyimpang lagi.
7. **DB audit terpisah** (`mealqc_admin_audit`) setelah data uji di `mealqc` hilang di tengah
   audit karena sesi lain menjalankan `scripts/seed_demo.py` pada DB yang sama.

## 5. Yang dilewati / belum diverifikasi

| # | Item | Alasan |
|---|---|---|
| L1 | Voice note / mikrofon | tidak ada di admin |
| L2 | Web Push "Aktifkan" sampai notifikasi terkirim | butuh service worker + izin browser; hanya kontras/posisi yang diukur |
| L3 | SSE lewat `EventSource` di browser | diverifikasi di level HTTP (`event: status` 200); tiket `POST /v1/sse/tickets` tidak diuji end-to-end |
| L4 | Galeri segmen sampai ada video | `GET /v1/qc/videos/xyz` → 404 `video_not_found` (kontrak benar, data tidak ada) |
| L5 | 7 fitur GAP (F12/F13/F15/F20/F21/F33/F34) | tidak ada UI-nya di kode; pekerjaan fitur, bukan rombak |
| L6 | Test otomatis frontend admin | repo tidak punya harness UI; verifikasi lewat Chrome DevTools MCP (dapat diulang) |
| L7 | Typecheck bersih | 2 error lama di `shared/ui` (`LabsClip.tsx:54`, `TriageBulk.tsx:36`) tidak disentuh agar diff tetap fokus |
| L8 | `scripts/verify_docs.py` penuh | menjalankan pytest + render seluruh `docs/`; dijalankan hanya render untuk 2 dokumen audit (lihat §3) |

## 6. Open question

- **Q1 (backend):** Triase 500 — perlu kolom `batch_id` di `qc_records` atau join lain.
  Dampak: satu fitur AI tidak bisa dipakai dari UI mana pun.
- **Q2 (backend):** Prediksi waste 404 — `F22_WASTE_PREDICTOR_ENABLED` mati. Dampak: fitur
  tampil tapi selalu gagal; perlu keputusan: sembunyikan atau hidupkan.
- **Q3 (produk):** 7 fitur GAP di `docs/PROMPT-UI-UX-45-FITUR.md` — apakah tetap ditugaskan
  ke admin? Dampak: traceability `05-TRACEABILITY.md` menyebut BUILD untuk fitur yang tidak ada.
- **Q4 (konfigurasi):** provider `embed` belum ada → RAG/ingest 503. Dampak: dua fitur AI
  tidak bisa diuji sampai provider didaftarkan.

## 7. File yang disentuh

```
frontend/admin/vite.config.js                    (ubah: VITE_PORT/VITE_API_TARGET)
frontend/admin/src/index.css                     (tulis ulang: shell + primitif)
frontend/admin/src/App.tsx                       (tulis ulang: routing hash)
frontend/admin/src/Providers.tsx                 (tulis ulang: tabel + form berlabel)
frontend/admin/src/api.ts                        (tambah: createSchool)
frontend/admin/src/components/Shell.tsx          (baru)
frontend/admin/src/lib/action.tsx                (baru)
frontend/admin/src/lib/pesan.ts                  (baru)
frontend/admin/src/pages/Ringkasan.tsx           (baru)
frontend/admin/src/pages/Sidak.tsx               (baru)
frontend/admin/src/pages/Ai.tsx                  (baru)
frontend/admin/src/pages/Galeri.tsx              (baru)
frontend/admin/src/pages/Operasional.tsx         (baru)
frontend/admin/src/pages/Master.tsx              (baru)
frontend/admin/src/api.js                        (hapus: duplikat tanpa tipe)
frontend/admin/src/Providers.jsx                 (hapus: kode mati)
frontend/shared/packages/ui/NotificationPanel.tsx (1 baris: --on-primary)
admin-ui-ux-audit/                               (baru: 5 dokumen + bukti)
```

## 8. Dampak bila rusak

| Fitur | Test / bukti | Dampak bila rusak |
|---|---|---|
| Navigasi 6 tujuan | snapshot: `nav` + 6 `.nav-link` + `aria-current` | admin kembali ke scroll 5,9 layar; fitur tidak ditemukan |
| Routing hash | buka `#/ai` langsung → layar AI (snapshot) | reload/deep-link jatuh ke Ringkasan; kehilangan konteks |
| Batch global | `#/sidak` → Verifikasi rantai → `RANTAI UTUH 1 baris` | A02/AI tidak bisa dipakai (dulu: instruksi teks tanpa kontrol) |
| Umpan balik inline | Triase gagal → `role=alert` "Server tidak menyelesaikan permintaan…" 0 px dari tombol | admin mengira aksi berhasil; salah tindakan |
| Pesan manusiawi | `pesan.ts` kamus 13 kode | kode mentah (`kind_tidak_dikenal`) tampil ke operator |
| A01 sidak | pilih `rendah` → "Sidak tercatat dan masuk rantai audit." | sidak gagal total (bug B13 lama) |
| A02 audit | tabel Prev hash/Row hash terisi | bukti rantai tidak bisa diperiksa |
| Panel Q1–Q4 | 4 kartu `BELUM DICATAT` + `—` | data hero flow dibaca sebagai JSON mentah (lama) |
| Lokasi | simpan `-6.2/106.8` → baris muncul di tabel | fitur lokasi 100% gagal (bug B01 lama) |
| Konfirmasi cache | tombol → `yakin? / Ya / Batal` | cache terhapus tanpa sengaja |
| Providers | tabel + form berlabel; simpan → daftar diperbarui | registry provider tidak bisa dikelola |
| Mobile ≤900 px | sidebar jadi bar tab, `overflow-x` 0 | navigasi hilang di HP |
| Kontras | Lighthouse Accessibility 100 | tombol "Aktifkan" tidak terbaca (1,8:1) |
| Lazy galeri | `SegmentGallery` hanya lewat `lazy()` | modul berat masuk bundle awal (aturan §3A) |

## 9. Next step

1. Putuskan Q1/Q2 (backend) — tanpa itu Triase & Prediksi tetap mati.
2. Daftarkan provider `embed` (Q4) agar RAG/ingest bisa diuji.
3. Bila disetujui, buka PR dari `feat/admin-ui-modern`; diff hanya `frontend/admin/` +
   1 baris `NotificationPanel.tsx`.
4. Pertimbangkan memindahkan `admin-ui-ux-audit/` ke `docs/` bila ingin ikut
   `verify_docs.py` (saat ini sengaja di root, mengikuti pola `dapur-ui-ux-audit/`).
