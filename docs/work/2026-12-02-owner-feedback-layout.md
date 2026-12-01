# Owner feedback layout — flat canvas, string mentah, semantik, bilingual — 2026-12-02

Status: **Selesai** · Pemilik: agen
Terkait: `docs/inspiration/index.html` (pola) · `docs/02-DOMAIN-SPEC.md` §1/I1 · skills `shadcn`, `frontend-ui-engineering`, `vercel-react-best-practices`, `web-design-guidelines`

## 1. Tujuan

Perbaiki 4 kritik layout Owner: (1) flat canvas tanpa batas surface, (2) string backend mentah + kontradiksi Sisa vs Habis + KPI 0, (3) bilingual leakage, (4) grafik pasif + tabel tak terurut.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/api.py` | `evidence_ui[]` terstruktur (`{kind,label}` ID) di `menu-plan`; nama menu Title Case (`Ayam Kecap`); `qm None` → `ditolak` baik-baik (fix 500 NL) |
| `frontend/owner/src/App.tsx` | `Decision.evidenceUi` + `MenuPlan.evidence_ui`; KPI "Kiriman tercatat" hitung `diterima+dihitung` (dulu `diterima` saja → selalu 0 di seed) |
| `frontend/owner/src/OwnerDashboard.tsx` | Pills dari `evidenceUi` + label "Keyakinan AI 0.xx"; KPI label ID; tren judul "Tren sisa Q1-Q4" + deskripsi semantik; tabel `Sisa per sekolah [n]` + sort Kritis dulu + `statusPill` Badge; sheet tunjuk `evidenceUi` |
| `frontend/owner/src/trendSvg.tsx` | Label sumbu-X tanggal ("26 Nov"-"2 Des", `shortDate`); garis ambang 30% dashed + label; aria diperbarui |
| `frontend/owner/src/lang.js` | 20+ entri ID→EN baru untuk semua string dashboard; hapus en-dash (kontrak tes) |

Semantik yang diputuskan: **nilai Q = persentase SISA** (`docs/02-DOMAIN-SPEC.md` §1: "Sisa diukur per kuadran"; I1: "Sisa Q4 bukan bukti selera"). Merah = sisa tinggi = perhatian. Konsisten dengan bar tabel, ambang alert ≥30, dan verdict WARN backend (`avg Q4 ≥ 30`). Subjudul "habis" dihapus.

## 3. Bukti

```bash
cd frontend/owner && npx tsc --noEmit --skipLibCheck --declaration false
```
Hasil: exit 0.

```bash
cd frontend/owner && npm run build
```
Hasil: `dist/sw.js` generated, exit 0.

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  OTEL_SDK_DISABLED=true .venv/bin/python -m pytest \
  kitchen-qc/tests/test_nl_ui.py kitchen-qc/tests/test_live_fe_react.py \
  kitchen-qc/tests/test_o01_panel.py kitchen-qc/tests/test_nl_sql.py -q -p no:cacheprovider
```
Hasil: **79 passed** (sebelumnya 65 — tambah `test_nl_sql.py` 14).

```bash
env ENV=LOCAL DATABASE_URL=... OTEL_SDK_DISABLED=true .venv/bin/python -m pytest \
  kitchen-qc/tests/test_ui_i18n_contracts.py -q -p no:cacheprovider
```
Hasil: **55 passed, 1 failed pra-eksis** (`dapur/src/App.tsx` `onRetake` = nama prop, bukan teks tampil; ada sejak `c65daad`, di luar sesi ini).

```bash
curl -X POST /v1/batches/MBG-2026-12-SCH-05-0/menu-plan -d '{"horizon_days":10}'
```
Hasil: `nama: "Menu 10 hari: Ayam Kecap"`; `evidence_ui` 4 pills ID (agregat/batch/2 sinyal). `evidence` mentah tetap ada untuk audit.

## 4. Keputusan

- **Evidence ganda**: `evidence` mentah dipertahankan (kontrak audit/test), `evidence_ui` ditambah untuk render. FE pakai `evidenceUi` bila ada, fallback ke `evidence`. Alasan: tidak merusak kontrak lama.
- **Sort di FE, bukan backend**: agregasi tetap `ORDER BY school_id` (stabil untuk semua konsumen); Owner sort Kritis-dulu lokal via `severityRank`. Alasan: kebutuhan urgensitas khusus layar keputusan.
- **Threshold 30% digambar sebagai garis, bukan angka di kode FE**: ambang WARN backend (`avg Q4 ≥ 30`) divisualkan dashed. Bila ambang berubah, garis ikut (TODO: baca dari settings).
- **EN via kamus, bukan rewrite**: semua string baru ID-first di `lang.js` + RULES regex. Bilingual leakage selesai tanpa ubah arsitektur i18n.
- **Flat canvas**: TIDAK menambah token warna baru — `Card` shadcn sudah punya `border + bg-card` (permintaan `#0B1F1A/rgba(52,211,153,.14)` ≈ token `--card/--border` existing). Yang diperbaiki: kepadatan + label, bukan cat ulang.

## 5. Open question

- `Q-FEED-1` — Kata "Sisa" vs "Habis": diputuskan SISA di seluruh layar (domain §1). Bila owner mau istilah "Habis", butuh ubah domain + backend serentak.
- `Q-FEED-2` — Threshold garis grafik hardcode 30 di `trendSvg.tsx`; idealnya dari `settings.triage`/`eskalasi`. Penentu: owner.
- `Q-FEED-3` — `test_ui_text_has_no_developer_terms[dapur]` (`onRetake` prop) gagal pra-eksis sejak `c65daad`. Perlu pengecualian tes untuk identifier kode vs teks tampil.

## 6. Yang dilewati (wajib bila ada)

- Screenshot before/after belum diambil (tidak ada harness screenshot di sesi ini).
- Seed demo hilang sekali (volume pgdata di-recreate 00:57, data 00:57–01:06 lenyap) lalu di-seed ulang OK. Penyebab pasti recreate tidak dikejar; mitigasi: `scripts/seed_demo.py` idempoten, jalankan ulang bila DB kosong.
- Halaman Kelola/Settings/CCTV tidak disentuh; tooltip grafik interaktif belum ada (SVG statis + tabel sr-only).

## 7. Next step

- [x] Backend evidence_ui + Title Case + fix NL 500
- [x] Dashboard full-ID + tabel sort + grafik tanggal/ambang + kamus
- [x] tsc + build + 79 tes + curl verifikasi + seed ulang
- [ ] Commit + push (berikutnya)
- [ ] Screenshot visual + tooltip grafik (sesi terpisah)
- [ ] Persona berikutnya bila diminta

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Dashboard pills/label/sort/grafik (`OwnerDashboard.tsx`, `trendSvg.tsx`) | `frontend/owner :: npm run build` + `test_ui_i18n_contracts` 55/56 | Keputusan tanpa konteks; label EN bocor |
| Evidence terstruktur + Title Case (`api.py` menu-plan) | `test_o01_panel.py` + curl menu-plan | Pills kosong; nama snake_case tampil lagi |
| KPI tercatat (`App.tsx`) | `tsc` + build | KPI 0 menyesatkan lagi |
| Kamus EN (`lang.js`) | `test_ui_i18n_contracts` | Bilingual leakage kembali |
