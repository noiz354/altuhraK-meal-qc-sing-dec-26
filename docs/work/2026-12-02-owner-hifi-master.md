# Owner high-fidelity MASTER terang — 2026-12-02

Status: **Selesai** · Pemilik: agen
Terkait: `docs/inspiration/index.html` `#owner-live` (struktur) · `docs/design-system/00-MASTER.md` §3/§5 (token+komponen) · `docs/design-system/DESIGN.md` (tema gelap = dapur, tidak dipakai Owner)

Gambar referensi inspeksi (foto + overlay bbox) TIDAK dipakai untuk Owner — peran beda: Owner = ruang keputusan multi-sekolah. Yang dipakai dari gambar: bahasa badge AI, checklist jadi statusPill, PASS/FAIL/REVIEW jadi opsi Sheet.

## 1. Yang dikerjakan (sesuai daftar user)

- **Layout dense**: struktur `OwnerDashboard.tsx` dipertahankan (navbar + alert + 4 KPI + grid-main 1.45fr/1fr tren+keputusan + tabel + grid sinyal/rantai-dingin + audit + footnote). Grid bawah diubah `lg:grid-cols-2` menjadi `lg:grid-cols-[1.45fr_1fr]` (mockup `.grid-lower`), tren+keputusan sudah 1.45fr/1fr.
- **Token MASTER terang**: `index.css` `:root` ditulis ulang ke hex MASTER — bg `#F6FAF8`, card `#FFFFFF`, border `#DCE6E1`, primary `#0B5D45`, status PASS `#DCFCE7/#15803D` WARN `#FEF3C7/#B45309` FAIL `#FEE2E2/#B91C1C` INFO `#E0F2FE/#1E293B`, hint `#4B635B`, font Fira Sans + Fira Code. Kartu radius 12, kontrol 44px + focus ring, thead 12/600, tanpa shadow kompleks, motion 150-200ms + `prefers-reduced-motion`. Token gelap DESIGN.md (emerald-charcoal, Plus Jakarta) tetap untuk dapur, tidak dipakai Owner.
- **Keputusan**: chip `AI` + `Sparkles` di tiap evidence (pinjaman gambar, tetap advisory P4); conf-ring + angka `0.72` + Tinjau + Sheet terima/tolak/tunda/medis tetap.
- **Tabel**: kolom `Aksi` (`sr-only` header) + tombol `Tinjau` per baris (buka Sheet keputusan terkait via `meta.includes(school_id)`); sort Kritis dulu + `qbar` + Badge tetap.
- **Sinyal + rantai dingin + audit**: kartu `Rantai dingin` baru dari `GET /v1/coldchain/panel` (`useColdchainPanel` di `api.ts` sudah ada) — suhu terakhir unit normal + badge `ambang_status` + catatan "Ambang final belum diputuskan. Aplikasi mencatat, tidak menyimpulkan." (OPEN-QUESTION D12). Audit: hash `row_hash` 12 char mono + tombol `Verifikasi ulang` (refresh audit). Feed sinyal + timeline audit tetap.
- **States**: Skeleton `aria-busy`, empty `Belum ada batch/agregat/sinyal`, error + `Coba lagi` — tetap. Delta KPI `−1 poin vs kemarin` dari 2 titik tren terakhir non-null (null bila data < 2 titik, P4).
- **Kamus EN**: 7 entri + 4 RULES baru (poin vs kemarin, Rantai utuh/terputus, tanpa en-dash di teks).

## 2. Bukti

```bash
cd frontend/owner && npx tsc --noEmit --skipLibCheck --declaration false
```
Hasil: exit 0, 0 error. (Perjalanan: splice edit salah menaruh `</div>` berlebih → esbuild menunjuk `Sheet open` baris 395 → hapus 1 baris → hijau. Pelajaran: untuk edit JSX besar, esbuild kasih lokasi lebih jelas daripada tsc.)

```bash
cd frontend/owner && npm run build
```
Hasil: `dist/sw.js` generated, exit 0.

```bash
env ENV=LOCAL DATABASE_URL=... OTEL_SDK_DISABLED=true .venv/bin/python -m pytest \
  kitchen-qc/tests/test_ui_i18n_contracts.py kitchen-qc/tests/test_nl_ui.py \
  kitchen-qc/tests/test_live_fe_react.py kitchen-qc/tests/test_o01_panel.py -q -p no:cacheprovider
```
Hasil: **120 passed, 1 failed pra-eksis** (`test_ui_text_has_no_developer_terms[frontend/dapur/src/App.tsx]` — `onRetake` nama prop, ada sejak `c65daad`, di luar sesi).

```bash
curl /v1/stats/waste-trend?window=7 → 7 titik, q4 series [..., 45.0, 44.5, 44.0]
curl /v1/coldchain/panel → ringkasan pemantauan_nonaktif, 0 unit
vite dev :4940 → 200; OwnerDashboard.tsx tersaji (5 hits string baru)
```

Coldchain 0 unit = kartu tampil empty state jujur ("Belum ada pembacaan suhu"), bukan angka palsu. Delta Q4 seed = −1 poin (44.5 → 44.0).

## 3. Keputusan

- **Terang MASTER, bukan gelap DESIGN.md**: Owner ruang keputusan siang; tema gelap glare-resistant = dapur/inspeksi. Satu file `index.css` Owner diganti; `design-tokens.css` (gelap) tetap ada tapi `:root` terang menang untuk var `--bg/--card` yang dipakai komponen. Bila nanti mau satu sumber, pindahkan terang ke `design-tokens.css`.
- **Tombol Tinjau per baris cari keputusan via `meta.includes(school_id)`**: longgar tapi cukup untuk seed (meta menu-plan tidak selalu berisi school_id → tombol diam bila tak cocok). Alternatif: prop callback per baris dari agregat — ditunda (butuh kontrak keputusan per sekolah di backend).
- **`onVerifyAudit` = reselect batch** (trigger `useBatchAudit` refetch), bukan endpoint baru. Backend belum punya `POST /verify`; GET ulang = verifikasi ulang yang tersedia.
- **Pass `decisions` ke kolom Tinjau**: tabel butuh daftar keputusan; sudah ada di props dashboard. Tanpa prop drilling baru.

## 4. Open question

- `Q-HIFI-1` — Token terang vs gelap per persona: diputuskan Owner terang, dapur gelap. Perlu ADR bila bertahan (DESIGN.md §2 vs MASTER §3).
- `Q-HIFI-2` — Kolom Tinjau per baris butuh kontrak keputusan-per-sekolah (backend) bila meta tak berisi school_id.
- `Q-FEED-3` (lama) — `onRetake` dapur gagal tes developer-terms, pra-eksis `c65daad`.

## 5. Yang dilewati

- Screenshot visual before/after belum ada (tidak ada harness screenshot).
- DB kosong 2x (volume di-recreate); seed ulang OK. Penyebab recreate tidak dikejar.
- Kartu rantai dingin belum ada data real (0 unit) — empty state jujur, bukan simulasi.
- Narasi delta KPI "vs kemarin" memakai 2 titik tren terakhir (bukan kalender kemarin bila ada gap).

## 6. Next step

- [x] Token terang + grid + chip AI + kolom Tinjau + rantai dingin + hash audit + delta KPI + kamus
- [x] tsc hijau + build + 120 tes + seed + dev 200
- [ ] Commit + push (berikutnya)
- [ ] Screenshot visual bila diminta
- [ ] Persona berikutnya bila diminta

## 7. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Dashboard terang + kartu cold + delta + kolom Tinjau (`OwnerDashboard.tsx`, `App.tsx`, `index.css`) | `tsc` + `npm run build` + `test_ui_i18n_contracts` | Layar gelap kembali / kartu hilang / Tinjau diam |
| Kartu rantai dingin (`useColdchainPanel` existing) | `test_o01_panel` + curl panel | Suhu tak terlihat; eskalasi buta |
| Kamus EN (`lang.js`) | `test_ui_i18n_contracts` | Bilingual leakage kembali |
