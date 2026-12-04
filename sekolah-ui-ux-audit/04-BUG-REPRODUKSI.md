# 04 — Bug & cara reproduksi · Meal QC Sekolah

Semua baris di sini **terbukti di layar** (bukan dari membaca kode saja), kecuali yang
ditandai `[KODE]` — itu temuan statis yang tidak bisa dipicu tanpa perangkat khusus.

Lingkungan reproduksi (terverifikasi jalan):

```bash
# 1. DB terpisah supaya test lain tidak menghapus data (pytest TRUNCATE)
psql -h 127.0.0.1 -p 5433 -U mealqc -d postgres -c "CREATE DATABASE mealqc_sekolah_audit"
pg_dump -h 127.0.0.1 -p 5433 -U mealqc -d mealqc --schema-only --no-owner -n public \
  | psql -q -h 127.0.0.1 -p 5433 -U mealqc -d mealqc_sekolah_audit
env DATABASE_URL=postgresql://mealqc:***@127.0.0.1:5433/mealqc_sekolah_audit \
  .venv/bin/python scripts/seed_demo.py     # -> 28 batch, 4 sekolah, 4 sinyal

# 2. backend
cd kitchen-qc && ENV=LOCAL \
  DATABASE_URL=postgresql://mealqc:***@127.0.0.1:5433/mealqc_sekolah_audit \
  ../.venv/bin/python -m uvicorn app.api:create_app --factory --host 127.0.0.1 --port 8020

# 3. frontend (proxy /v1 ke 8020)
cd frontend/sekolah && VITE_API_TARGET=http://127.0.0.1:8020 npx vite --port 5180 --host 127.0.0.1

# 4. Chrome DevTools MCP
emulate {viewport:"412x915x2,mobile,touch"} → navigate http://127.0.0.1:5180/
```

---

## BUG-01 · Layar putih total saat membuka link kedua kali (P0)

**Gejala**: buka `http://127.0.0.1:5180/` dengan
`localStorage.mealqc.sekolah.locked = "SCH-05"` → **seluruh layar hitam**, tanpa header,
tanpa nav.

**Reproduksi**
1. Di DevTools: `localStorage.setItem('mealqc.sekolah.locked','SCH-05')`
2. Reload halaman.

**Bukti**
- Console: `Uncaught ReferenceError: getSchool is not defined`
  + `An error occurred in the <App> component.`
- Screenshot: `bukti/02-beranda-terkunci.png` (kanvas kosong 412×915)

**Akar masalah**: `frontend/sekolah/src/App.tsx:10` mengimpor 16 fungsi dari `./api.js`
tetapi **tidak** mengimpor `getSchool` (`api.js:47`) maupun `listSchools` (`api.js:39`),
padahal keduanya dipakai di `App.tsx:317` dan `App.tsx:331`.
`useEffect` di `App.tsx:320-326` memanggil `getSchool` setiap kali sekolah terkunci →
seluruh `<App>` crash.

**Perbaikan**: tambahkan kedua nama ke daftar impor (1 baris).

---

## BUG-02 · Mencari sekolah melempar `ReferenceError` (P0)

**Gejala**: ketik `SDN` di input "Cari nama sekolah" → tidak ada hasil, layar jadi kosong.

**Reproduksi**
1. Hapus kunci sekolah (`localStorage.removeItem('mealqc.sekolah.locked')`), reload.
2. Ketik `SDN` di input pertama.

**Bukti**
- Console: `Uncaught (in promise) ReferenceError: listSchools is not defined`
- Network: `GET /v1/schools?q=SDN [200]` **tidak pernah terjadi** (fungsi gagal sebelum fetch)

**Akar masalah**: sama dengan BUG-01 (`listSchools` tidak diimpor).

---

## BUG-03 · Chip "✓ Tersinkron" membuka layar kosong (P0)

**Gejala**: klik chip di kanan header → isi layar berubah jadi hanya pemilih kiriman;
judul hilang, tab Beranda tetap menyala.

**Reproduksi**
1. Buka Beranda (sekolah terkunci).
2. Klik chip `✓ Tersinkron`.

**Bukti terukur**
- Sebelum: `h1 = "Home"`
- Sesudah: `h1 = null`, `textLen = 577`, `activeNav = ["btn on","btn","btn","btn","btn"]`
- Screenshot: `bukti/17-chip-sinkron-layar-kosong.png`

**Akar masalah**: `App.tsx:485` memanggil `setTab("antrean")`, tetapi `"antrean"`
tidak ada di `MAIN_TABS` (`:467`) maupun `MORE_TABS` (`:468`). Guard
`useEffect` di `:473` hanya jalan saat mount.

**Perbaikan**: chip membuka **sheet antrean** (bukan tab), dan status dihitung dari
`queue.length` — bukan teks statis.

---

## BUG-04 · SSE realtime 401 tanpa akhir (P0)

**Gejala**: tidak ada pembaruan status realtime; badge "Sopir sudah tiba" tidak pernah
muncul; console dipenuhi 401.

**Reproduksi**
1. Pilih kiriman apa pun di Beranda.
2. Buka panel Network, filter `tickets`.

**Bukti**
- `POST /v1/sse/tickets [401]` berulang: reqid `1233, 1237, 1238, 1239, 1240, 1243,
  1246, 1250, 1255, 1260` — jarak membesar (backoff 2→10 dtk), **tidak pernah berhenti**.
- Console: `Failed to load resource: … 401 (Unauthorized) [135 times]`
- Lighthouse `errors-in-console` **gagal** → best-practices 96 (bukan 100).

**Akar masalah**: `App.tsx:95` memanggil
`useBatchEvents(batchId, undefined, cb)`; di `useBatchEvents.ts:14` nilai `undefined`
jatuh ke `apiKey || ""` → header `X-Api-Key: ""`.

**Perbaikan**: teruskan API key (atau biarkan `useBatchEvents` memakai default
`dev-admin-token`/env seperti `api.js`), dan **berhenti retry** setelah 401.

---

## BUG-05 · Gelembung jawaban SOP putih di atas putih (P1)

**Gejala**: jawaban AI tidak terlihat — kotak putih kosong.

**Reproduksi**: `Lainnya` → `Ask SOP` → kirim pertanyaan apa pun.

**Bukti**
- `bukti/15b-tanya-sop-jawab.png`: dua gelembung putih, teks tidak terbaca.
- DOM: `background: #f1f5f9`, `color: inherit` → `--fg` (hampir putih).

**Akar masalah**: `App.tsx:855` mencampur warna hardcoded terang dengan `color: inherit`
di tema gelap.

**Perbaikan**: pakai `var(--card)` + `var(--border)` + `var(--fg)`.

---

## BUG-06 · Error internal bocor ke guru (P1)

| Layar | Yang tampil | Bukti |
|---|---|---|
| Tanya SOP | `Gagal: corpus_unavailable` | `bukti/15b-tanya-sop-jawab.png` |
| Detail kiriman | `{"batch_id":"MBG-AUDIT-DIKIRIM","sppg_id":…}` 500 char | `bukti/10b-detail-json.png` |
| Verifikasi | `Incomplete: bangunan, depan, kantin, operator` | uji `Check completeness` |

**Akar masalah**: `App.tsx:289` (`JSON.stringify(result).slice(0,500)`) dan
`App.tsx:869` (`Gagal: ${error}`) menampilkan nilai mentah.

---

## BUG-07 · Nama sekolah tidak hilang setelah "Ganti sekolah" (P2)

**Reproduksi**: Beranda → `Ganti sekolah`.

**Bukti**: `localStorage.mealqc.sekolah.locked = null` **tetapi** header tetap
`School link SDN 05`.

**Akar masalah**: `unlockSchool()` (`App.tsx:337`) tidak me-reset `lockedSchoolName`.

---

## BUG-08 · Teks debug tampil di UI guru (P2)

`bukti/14b-suara-rekaman.png`:
- tombol `Rekam (44×44)` — angka ukuran target sentuh bocor ke label
- keterangan `Pola F04/F05 (AMBER) — STT tetap via server (P1)` — kode internal

---

## BUG-09 · Field tanpa `id`/`name` (P2) `[KODE]`

Console issue: `A form field element should have an id or name attribute (count: 12)`.
Dampak: autofill tidak jalan; label programatis tidak terhubung di beberapa layar.

---

## BUG-10 · Target sentuh di bawah 44 px (P2)

| Elemen | Ukuran terukur |
|---|---|
| Toggle `EN` / `ID` | **40×32** |
| `Daftar wajah` | **95×24** |
| Checkbox izin ortu | **13×13** |
| 4 checkbox Verifikasi | < 44 px |

---

## 6. Yang TIDAK diverifikasi

| Hal | Alasan |
|---|---|
| Antrean offline nyata (matikan jaringan) | Butuh `Network.emulateNetworkConditions` yang memutus Vite HMR; dicatat `TIDAK DIUJI` di `02` F10 |
| Kamera / `getUserMedia` | Chrome headless mematikan target DevTools saat izin kamera diminta (sama seperti audit dapur) |
| Perekam suara + STT | Butuh mikrofon; modul lazy berhasil dimuat, rekaman tidak diverifikasi |
| BarcodeDetector QR | Tidak ada gambar QR asli; hanya jalur input manual yang diuji |
| Verdict harga `wajar` / `di_atas_batas` | Butuh ≥3 nota pembanding; DB audit hanya punya 1 price-check (`tidak_ada_acuan`) |
| Enroll wajah | Butuh consent + endpoint face; hanya validasi "butuh izin ortu" yang diuji |
