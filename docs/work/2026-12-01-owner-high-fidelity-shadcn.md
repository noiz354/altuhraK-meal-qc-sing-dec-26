# Owner high-fidelity shadcn — 2026-12-01

Status: **Selesai** · Pemilik: agen
Terkait: `docs/inspiration/index.html` (pola visual) · `frontend/design-tokens.css` · skills `shadcn`, `frontend-ui-engineering`, `web-design-guidelines`

## 1. Tujuan

Halaman Keputusan Owner naik ke high fidelity memakai komposisi shadcn (Card/Badge/Alert/Skeleton/Table/Sheet) mengikuti struktur mockup (alert → 4 KPI cards → tren + keputusan → tabel sisa per sekolah → sinyal + audit). Data tetap dari backend; mockup hanya pola visual (bukan angka).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/shared/packages/ui/shadcn/card.tsx` | Baru: Card/Header/Title/Description/Content/Footer + Badge (4 varian) |
| `frontend/shared/packages/ui/shadcn/feedback.tsx` | Baru: Alert/Title/Description/Action + Skeleton (ganti teks "Memuat…") |
| `frontend/shared/packages/ui/shadcn/data.tsx` | Baru: Table/Header/Body/Row/Head/Cell/Caption + Sheet/Title/Description |
| `frontend/owner/src/api.js` + `api.ts` | Twin: `useBatchAudit` (`GET /v1/batches/{id}/audit`) + `useWasteAggregation` (`GET /v1/stats/waste-aggregation`) |
| `frontend/owner/src/trendLazy.tsx` + `trendSvg.tsx` | Baru: grafik tren SVG murni Q1–Q4 lazy (gap untuk null, P4); tabel sr-only aksesibilitas |
| `frontend/owner/src/OwnerDashboard.tsx` | Baru: alert + 4 KPI + tren + keputusan (conf-ring) + tabel agregasi + sinyal + audit + sheet Tinjau |
| `frontend/owner/src/App.tsx` | Halaman Keputusan render `OwnerDashboard`; sheet Tinjau lama dihapus; `onAgg` pakai agregasi yang sudah dimuat |

## 3. Bukti

```bash
cd frontend/owner && npx tsc --noEmit --skipLibCheck --declaration false
```
Hasil: exit 0 (1 error `getWasteAggregation` diperbaiki → 0).

```bash
cd frontend/owner && npm run build
```
Hasil: `dist/sw.js` generated, exit 0.

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_nl_ui.py \
  kitchen-qc/tests/test_live_fe_react.py kitchen-qc/tests/test_o01_panel.py -q
```
Hasil: **65 passed**.

```bash
curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:4941/
```
Hasil: `200` (preview build). Port 4940/4941 dimatikan setelah cek (`4940-4941 down`).

## 4. Keputusan

- **SVG murni, bukan recharts/Chart.js**: shadcn Chart membungkus recharts (±denda bundle + dep baru); Aturan AGENTS.md §3A menuntut heavy module lazy 0-byte. SVG + `trendLazy.tsx` memenuhi tanpa dep baru. Bila owner minta interaksi chart penuh, pasang recharts lazy di sesi terpisah.
- **`onReview` tetap lewat App**: `OwnerDashboard` presentasional; konfirmasi/follow-up/redistribute tetap di `App.tsx` (guardrail `guardedSubmit` + idempotency tidak diduplikasi).
- **Agregasi = read-model SQL nyata** (`GET /v1/stats/waste-aggregation`, shape `items[].avg_q1..avg_q4/batches/total_porsi`); tabel mockup 4 sekolah hardcode diganti data backend; kosong → empty state jujur.
- **Audit = hash-chain nyata** (`GET /v1/batches/{id}/audit` + `chain_ok`); mockup 3 baris hardcode diganti rows backend.

## 5. Open question

- `Q-OWNER-HIFI-1` — Delta KPI ("−6 poin vs kemarin") mockup belum bisa: backend tanpa pembanding kemarin. Dampak: KPI tanpa konteks tren; penentu: owner (tambah endpoint vs tanpa delta).
- `Q-OWNER-HIFI-2` — Grafik tren di halaman Kelola vs Keputusan: sekarang di Keputusan; penentu: owner.

## 6. Yang dilewati (wajib bila ada)

- Screenshot browser before/after belum diambil (tidak ada harness screenshot di sesi ini) — verifikasi visual baru via build + preview 200 + code review pola mockup.
- Halaman Kelola/Settings/CCTV tidak disentuh — di luar skala tugas ini; pola shadcn siap dipakai ulang.
- `DecisionCard`/`SignalList`/`MenuBar` lama di `App.tsx` belum dihapus (masih dipakai panel O01/prediksi di bawah dashboard); hapus total setelah panel bawah ikut migrasi.

## 7. Next step

- [x] Primitif shadcn + dashboard + audit/agregasi + build + 65 tes
- [ ] Screenshot visual + uji `tsc` persona lain bila pakai primitif shared baru
- [ ] Migrasi panel bawah (O01/prediksi/tabel) ke shadcn + hapus komponen lama
- [ ] Persona berikutnya bila diminta (dapur/sekolah/medis/admin/sopir/public)

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Dashboard: alert/KPI/tren/keputusan/tabel/sinyal/audit/sheet (`OwnerDashboard.tsx`) | `frontend/owner :: npm run build` + preview 200 | Halaman Keputusan blank; owner tidak bisa meninjau |
| Grafik tren lazy SVG (`trendLazy.tsx`, `trendSvg.tsx`) | build (chunk terpisah) | Grafik tidak muncul; tabel sr-only tetap ada |
| Audit + agregasi (`useBatchAudit`, `useWasteAggregation` di `api.js`/`api.ts`) | `test_nl_ui.py`, `test_live_fe_react.py`, `test_o01_panel.py` (65 passed) | Jejak audit/agregat kosong; keputusan tanpa konteks |
| Primitif shared (`shadcn/card|feedback|data.tsx`) | `tsc --noEmit` owner exit 0 | Semua konsumen primitif gagal compile |
