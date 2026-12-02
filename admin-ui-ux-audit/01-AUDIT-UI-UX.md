# 01 — Temuan Audit UI/UX (kondisi sebelum rombak)

Basis: `http://127.0.0.1:5178/` (build dev dari worktree `admin-ui-modern`), data uji
`README.md`, Chrome 152 headless. Diukur 2026-12-02.

## Angka dasar (hasil `evaluate_script`, bukan perkiraan)

| Metrik | Desktop 1440×900 | Mobile 412×915 (DPR 2) |
|---|---|---|
| Tinggi halaman | **4.768 px** | 4.620 px |
| Tinggi viewport | 813 px | 940 px |
| Halaman setara layar | **5,9** | **4,9** |
| Seksi `<section>` di `<main>` | **12** | 12 |
| Heading `h2`+`h3` | **16** | 16 |
| Elemen `nav` / `role=navigation` | **0** | **0** |
| Tombol | 29 | 26 |
| Input/select/textarea | 28 | 27 |
| Input **tanpa** `id` atau `name` | **24** | — |
| Input **tanpa** `label[for]` | — | **23** |
| Tabel dirender | 2 | 2 |
| `max-width` main | 1100 px | 1100 px |
| Radius kartu / padding kartu | 12 px / 12 px | 12 px / 12 px |
| Overflow horizontal | tidak | **tidak** (scrollWidth 412) |
| Tombol < 44 px | 0 | 0 |
| Font terkecil | 12 px | 12 px |

Lighthouse (desktop, `lighthouse_audit`): **Accessibility 95**, Best Practices 100,
SEO 82, Agentic Browsing 50. 45 audit lulus, 5 gagal.

## Struktur yang diaudit (bukti visual: `bukti/03-desktop-1440-penuh.png`)

```mermaid
flowchart TD
    H["header: Meal QC — Admin"] --> M["main (max-width 1100px, satu kolom)"]
    M --> P["PageHeader + NotificationPanel"]
    P --> S1["A01 — Sidak"]
    S1 --> S2["A02 — Jejak audit"]
    S2 --> S3["Eval F10"]
    S3 --> S4["Providers + Cache"]
    S4 --> S5["Antrian kerja (jobs)"]
    S5 --> S6["Outbox"]
    S6 --> S7["Platform: metrics/cache/router"]
    S7 --> S8["Triase batch"]
    S8 --> S9["Panel O01"]
    S9 --> S10["Prediksi waste"]
    S10 --> S11["SPPG"]
    S11 --> S12["Lokasi"]
    S12 --> S13["Tanya & ingest RAG"]
    S13 --> S14["Galeri segmen VLM"]
    S14 --> ST["status (satu-satunya umpan balik)"]
    style M fill:#2b1d1d,stroke:#b45353
    style ST fill:#2b1d1d,stroke:#b45353
```

Tidak ada jalur lain menuju fitur mana pun: satu-satunya navigasi adalah **scroll 4.768 px**.

---

## Temuan

Severity: **P0** memblokir tugas · **P1** merusak kepercayaan/menyebabkan salah tindakan ·
**P2** memperlambat · **P3** kosmetik.

### T01 · [P0] Tidak ada navigasi; 12 fitur bertumpuk dalam 5,9 layar

**Bukti:** `document.querySelectorAll('nav,[role=navigation]').length` → **0**;
`main > section` → **12**; `scrollHeight` 4.768 px vs `innerHeight` 813 px → **5,9 layar**;
heading 16 buah dengan bobot tipografi sama (`h2` 16 px, `h3` 14 px).

**Dampak:** untuk mencapai "Galeri segmen" dari atas, admin harus menggulir ±4.600 px
tanpa penanda posisi. Tidak ada orientasi ("saya di mana"), tidak ada jalan pintas, dan
setiap kunjungan ulang mengulang scroll yang sama karena tidak ada state URL.

**Kriteria perbaikan:** setiap kelompok fitur punya entri navigasi persisten; posisi
tersimpan di URL (`#/sidak`) sehingga reload/deep-link kembali ke layar yang sama.

---

### T02 · [P0] Umpan balik aksi muncul 810 px di bawah tombol, berwarna `muted`

**Bukti terukur** (klik "Muat lokasi", respons `422`):

```json
{"statusText":"Gagal: kind_tidak_dikenal","locButtonTop":3767,"statusTop":4577,
 "distancePx":810,"distanceScreens":0.9,
 "statusColor":"oklch(0.63 0.038 172)"}
```

`oklch(0.63 0.038 172)` = `--text-muted`, warna yang sama dengan teks bantuan. Tidak ada
merah, tidak ada ikon, tidak ada `role="alert"` (hanya `role="status"`).

**Dampak:** aksi gagal terlihat seperti tidak terjadi apa-apa. Pada layar 412 px, 810 px
≈ satu layar penuh — pengguna harus menggulir untuk menemukan pesan, dan pesannya tidak
terlihat seperti error. Bukti visual: `bukti/05-error-jauh-dari-aksi.png`.

**Catatan:** tiga fungsi lain (`doTriage`, `doRag`, `doRouter`) menaruh error **inline** di
dekat tombol — jadi pola yang benar sudah ada di kode, hanya tidak konsisten.

---

### T03 · [P0] Enam fitur menampilkan JSON mentah ke layar

**Bukti** (`JSON.stringify(...)` di `App.tsx`): metrics (`:296`), router (`:299`),
triase (`:306`), panel O01 (`:309`), prediksi (`:313`), RAG/ingest (`:346`), job detail
(`:69` via `status`).

Contoh nyata yang tampil di UI (potongan, `uid=155_0`):

```
{"batch_id":"9d3421cce4bd494eb0ae55b0b80411ba","cards":[{"kuadran":"Q1","sisa_pct":null,
"status":"belum_dicatat","label":"belum dicatat","bukti":[],"confidence":null,
"alasan_confidence_null":"input_manual","needs_review":false,...}]}
```

**Dampak:** data yang sebenarnya **terstruktur** (Q1–Q4 dengan `sisa_pct`, `label`,
`confidence`, `needs_review`) dibuang menjadi string tak terbaca. Panel O01 justru inti
hero flow (sisa ompreng per kuadran) — di sini ia tidak bisa dipakai sama sekali.

---

### T04 · [P1] 24 dari 28 input tidak punya `id`/`name`; label tidak terasosiasi

**Bukti:** konsol Chrome — `[issue] A form field element should have an id or name attribute
(count: 24)`; `evaluate_script` → `inputsWithoutIdOrName: 24`, `inputCount: 28`.
Di mobile: `inputsWithoutLabelFor: 23`, `inputCount: 27`.

Penyebab di kode: pola `<label className="field"><span>Kind</span><input …/></label>`
tanpa `htmlFor`/`id` (`App.tsx:273, 276, 297, 311, 320-322, 328-335, 341-344`).
`Field`/`TextField` dari `@shared/ui` **sudah** menerima `htmlFor`/`id` — hanya tidak dipakai.

**Dampak:** pembaca layar membacakan "edit teks" tanpa nama; klik label tidak memfokuskan
input; autofill browser mati.

---

### T05 · [P1] Kontras gagal 1,8:1 pada tombol "Aktifkan"

**Bukti Lighthouse** (`color-contrast`, skor 0):

```
selector="main > section > p > button" label="Aktifkan"
foreground #ffffff, background #3fd99c, font 13px/400
contrast 1.8 — expected 4.5:1
```

Sumber: `shared/packages/ui/NotificationPanel.tsx:147` memakai `background: var(--primary)`
dengan teks putih hardcode; `--primary` adalah hijau terang `oklch(0.79 0.155 162)`.
Token yang benar (`--on-primary`, dipetakan `--color-on-primary` di `design-tokens.css:18`)
**tidak pernah didefinisikan** — jadi teks jatuh ke putih.

---

### T06 · [P1] Tiga fitur rusak total, dua terbatas konfigurasi

Ringkas (detail di `02-MATRIKS-FITUR.md`):

| Fitur | Hasil terukur | Sebab |
|---|---|---|
| Triase batch | **HTTP 500** | query `qc_records WHERE batch_id` — kolom `batch_id` tidak ada di tabel |
| Prediksi waste | **HTTP 404** | `config.F22_WASTE_PREDICTOR_ENABLED` false (`api.py:4844`) |
| Lokasi (list & simpan) | **HTTP 422 `kind_tidak_dikenal`** | frontend kirim `sekolah`/`supplier`, backend hanya terima `sppg`/`school` (`api.py:2869, 2876`) |
| RAG ask | **HTTP 503 `corpus_unavailable`** | korpus SOP belum ada (D3, diketahui) |
| Ingest korpus | **HTTP 503 `provider_unavailable`** | tidak ada provider `embed` terdaftar |

UI menampilkan semuanya sebagai teks mentah: `Gagal: HTTP 500`, `Gagal: not_found`,
`Gagal: kind_tidak_dikenal`, `Gagal ingest: provider_unavailable`.

---

### T07 · [P1] Kontrol duplikat dan modul ganda

- **"Bersihkan cache" muncul dua kali** dengan perilaku sama:
  `App.tsx:295` dan `Providers.tsx:133` — keduanya memanggil `invalidateCache()`.
  Terverifikasi di snapshot: dua tombol, dua seksi berbeda.
- **Dua modul API paralel**: `src/api.js` (45 baris, dipakai `App.tsx:2`) dan
  `src/api.ts` (57 baris, dipakai `Providers.tsx:5`). Isi fungsi identik; hanya `api.ts`
  yang bertipe dan dijaga Zod. Perbaikan bug harus dikerjakan dua kali.
- **Dua komponen Providers**: `Providers.tsx` (dipakai) dan `Providers.jsx` (164 baris,
  **tidak diimpor siapa pun**).

---

### T08 · [P1] Aksi destruktif tanpa konfirmasi

**Bukti:** `App.tsx:295` → `<button onClick={() => void doInvalidate()}>Bersihkan cache</button>`.
Satu klik langsung menghapus cache semantik; tidak ada dialog, tidak ada undo, tidak ada
penjelasan cakupan.

---

### T09 · [P2] Tabel kosong tanpa empty state, tanpa skeleton

**Bukti:** `GET /v1/jobs` → `{"items":[],"next":null}`; `GET /v1/outbox` → `{"items":[]}`.
Yang dirender: header tabel + `<tbody></tbody>`. Tidak ada "Belum ada job", tidak ada
`Skeleton` (padahal `@shared/ui` mengekspor `Skeleton`/`SkeletonState`).

---

### T10 · [P2] Tabel audit menyisipkan tabel kedua yang kosong

**Bukti:** `App.tsx:248`

```tsx
<SafeHtmlRenderer html={`<table><thead><tr><th>Seq</th></tr></thead></table>`} />
<AdminTable>…</AdminTable>
```

Snapshot membuktikan header "Seq" muncul **dua kali** (`uid=157_5 "Seq"`, `uid=157_6 "Seq"`).
Selain duplikat, ini jalur `dangerouslySetInnerHTML` yang tidak diperlukan sama sekali.

---

### T11 · [P2] Kolom "Record" pada jejak audit selalu kosong

**Bukti:** API mengembalikan `rows[].{seq,event,prev_hash,row_hash,created_at}` — **tanpa
`record_id`**. `App.tsx:253` merender `record_id` → string kosong.
Snapshot: `28084 | (kosong) | batch_created | bc280ea980f5… | 2026-12-02T15:08:34+07:00`.

**Dampak ganda:** `prev_hash` — justru inti pembuktian rantai — **tidak pernah ditampilkan**,
sementara satu kolom dibuang untuk data yang tidak ada.

---

### T12 · [P2] Token desain diduplikasi dan sebagian besar tidak terpakai

`design-tokens.css` (169 baris) mendefinisikan `--bg-canvas`, `--bg-surface`, `--text-primary`,
`--status-ok/warn/alert`, `--radius-*`, `--shadow-hud`, `--gradient-spectral`, plus utilitas
`.tag`, `.kpi-strip`, `.bento-grid`, `.skeleton-bar`, `.tnum`, `.hud-overlay`, `.toast-qc`.

`index.css` lalu **mendefinisikan ulang** `--primary/--fg/--bg/--card/--muted-fg/--border`
dengan nama berbeda untuk nilai yang sama. Akibatnya:

- utilitas `.tag`, `.kpi-strip`, `.bento-grid`, `.tnum`, `.hud-overlay` → **0 pemakaian** di admin;
- `--on-primary` tidak pernah didefinisikan → T05;
- `@theme` di `design-tokens.css` memetakan `--color-surface` ke `--bg-surface`, tetapi
  `body` diberi `background: var(--bg)` (dari `index.css`) — dua jalur token berdampingan.

---

### T13 · [P2] Hierarki tipografi rata

**Bukti:** `h1` 24 px, `h2` 16 px, label 12 px, semua bobot normal/kecuali label 600.
Tidak ada ikon, tidak ada badge status, tidak ada pemisah kelompok. 16 heading bersaing
dengan bobot hampir sama sehingga mata tidak punya titik masuk.

---

### T14 · [P3] Header menduplikasi PageHeader

`App.tsx:203` → `<header><strong>Meal QC — Admin</strong><span className="hint">A01 Sidak · A02 Jejak audit</span></header>`
lalu `App.tsx:206` → `<PageHeader title="Verifikasi & sidak" subtitle="A01 Sidak · A02 Jejak audit hash-chain" />`.
Subtitle muncul dua kali dalam 100 px; nama aplikasi dua kali.

---

### T15 · [P3] Tidak ada indikator kesehatan sistem

Metrics (`GET /v1/platform/metrics` → `{"cache_hit_ratio":0.0,"inference_calls":0,...}`)
hanya muncul setelah tombol "Muat metrics" ditekan. Admin tidak bisa tahu apakah backend,
DB, cache, atau worker hidup tanpa mengklik.

---

### T16 · [P3] SEO/metadata tidak lengkap

Lighthouse SEO 82: tanpa `<meta name="description">`, `robots.txt` tidak valid
(keduanya diwarisi dari dev server, bukan prioritas aplikasi internal berpagar API key).

---

## Yang sudah benar (jangan dirusak saat rombak)

- **Kontras teks utama** lolos: `--fg` `oklch(0.98 0.012 172)` di atas `--bg` `oklch(0.16 0.032 172)`.
- **Tap target**: 0 tombol di bawah 44 px; input `min-height: 48px`.
- **Tanpa overflow horizontal** di 412 px (`scrollWidth` 412 = viewport 412).
- **`prefers-reduced-motion`** sudah dihormati (`design-tokens.css:162-169`).
- **Guard pola submit**: `guardedSubmit` + `stableIdem` + draft restore sudah dipakai di A01.
- **Zod di batas data**: `BatchListSchema`, `InspectFormSchema`, `BatchIdSchema` memvalidasi
  respons/input sebelum dipakai (`api.ts`, `App.tsx:149, 166, 181`).
- **AI advisory**: panel O01 dan triase membawa `needs_review`/`gate` — jangan diubah
  menjadi verdict (P4/A1–A5).
