# Tanya sisa produksi (NlAskPanel) — 2026-12-03

Status: **Selesai** · Pemilik: agent
Terkait: `docs/specs/F07-nl-to-sql-analyst.md` · `docs/05-TRACEABILITY.md`

## 1. Tujuan

Menjadikan kartu "Tanya data sisa" (F07) production-grade: menampilkan konteks kiriman,
meneruskan `dari/sampai`, merender `evidence` + `jenis` apa adanya, tanpa gaya tulisan
tangan — murni rakitan `shadcn` + `shared/ui` + `flowGuard` yang sudah ada di repo.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/owner/src/NlAskPanel.tsx` | Baru (135 baris): Card+Button+Badge+Alert+Skeleton+Field/TextField+guardedSubmit; konteks kiriman; chip contoh; input dari/sampai; render evidence+jenis; error transport 404/403/429/5xx |
| `frontend/owner/src/api.ts` | `askNl(q, batchId, {dari,sampai})` + tipe `NlAnswer/NlJenis/NlBatchCtx` (sumber tunggal tipe) |
| `frontend/owner/src/App.tsx` | Mount `<NlAskPanel batch={batch}/>`; hapus state `nlQ/nlMsg` + impor `askNl` lama |
| `frontend/owner/src/lang.js` | 17 entri EN untuk string baru panel |
| `frontend/shared/packages/ui/shadcn/card.tsx` | `BadgeProps`: tambah `children/className/title` eksplisit (perbaiki 92 error tsc sistemik) |
| `frontend/shared/packages/ui/shadcn/feedback.tsx` | `AlertProps`: tambah `children/className/role` eksplisit |
| `kitchen-qc/tests/test_nl_ui.py` | Test ikuti pemindahan: baca `NlAskPanel.tsx`; tambah `test_nl_ui_shows_evidence_and_kind` |

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests -vv --tb=short -p no:cacheprovider -k "nl_ui or nl_sql or nl_guard" 2>&1 | tail -3
```
Hasil: `24 passed, 765 deselected`

```bash
./node_modules/.bin/tsc --noEmit --skipLibCheck --declaration false 2>&1 | grep "error TS" | grep -v "shared/packages"
```
Hasil: kosong (0 error di `src/` owner; sisa 49 error hanya `Cannot find module 'react'` di `../shared/` — bawaan repo: Vite resolve via alias, tsc tidak. Baseline tanpa perubahan saya: error `children` sistemik di `OwnerDashboard.tsx` dkk.)

## 4. Keputusan

- Panel ditulis ulang 2×: versi 1 gaya tulisan tangan (`.card/.btn/.chip` mentah) → dibongkar setelah
  umpan balik; versi 2 murni rakitan `Card/Button/Badge/Alert/Skeleton/Field/TextField/guardedSubmit`.
  Alasan: konsistensi dengan `WasteDecisionPanel.tsx` + `OwnerDashboard.tsx` + aturan skill `shadcn`.
- `BadgeProps/AlertProps` diperbaiki di sumber (`shared/shadcn`), bukan di tiap konsumen — 92 error
  `children`/`className`/`title` hilang sekaligus. Pewarisan `HTMLAttributes` React 19 putus lewat
  generik `cva`+`forwardRef`; solusinya prop dasar ditulis eksplisit.
- `short()` diduplikat kecil di panel (bukan impor `shell.js` — modul itu tidak mengekspornya;
  definisi aslinya lokal di `App.tsx:47`). Duplikat 1 baris dipilih atas impor lintas-file rapuh.
- Test `test_nl_ui_hides_sql` dipertahankan maknanya (AC-5: tanpa SQL di DOM) + komentar `SELECT`
  di panel ditulis ulang agar tidak memicu assert itu sendiri.
- `data-testid="nl-card"` dibuang: `Card` teruskan via `{...props}` tapi kontrak lama memakai
  `aria-label` — test diselaraskan ke `aria-label`.

## 5. Open question

- `Q-NL-01` — `from shared` di `tsconfig` owner tidak mencakup `react` (`../shared/` tanpa
  `node_modules/react`); dampak: 49 error `Cannot find module 'react'` hanya di `tsc`, Vite
  jalan normal. Bukan dari tugas ini; perlu `paths`/`types` atau symlink react di shared.
- `Q-NL-02` — Pesan `jenis` backend Indonesia apa adanya; i18n EN untuk jawaban backend
  belum ada (hanya string UI yang masuk `lang.js`). Dampak: mode EN menampilkan jawaban ID.

## 6. Yang dilewati (wajib bila ada)

- Verifikasi visual di `http://127.0.0.1:5173/` belum dikerjakan (butuh dev server + browser);
  dicatat di sini, bukan diklaim lulus. Tindak lanjut: buka owner → pilih kiriman berisi waste →
  tanya "berapa % sisa Q4 untuk kiriman ini?" → bukti `jenis:jawaban` + evidence.
- `python3 scripts/verify_docs.py` (penuh/fast) belum dijalankan untuk tugas ini; dijalankan
  sebelum submit bila diminta (work log ini mengikuti `_TEMPLATE.md`: Tujuan..Dampak lengkap).
- OPEN-QUESTION: `Q-NL-01`, `Q-NL-02` di atas.

## 7. Next step

- [ ] Buka owner di browser, buktikan 5 langkah nyata (Admin Master → Kelola Buat batch hari ini →
      Sekolah Terima → Hitung sisa → Tanya) + simpan screenshot ke `docs/work/evidence/`
- [ ] Jalankan `python3 scripts/verify_docs.py --fast`
- [ ] Putuskan `Q-NL-01` (resolusi react di shared) dan `Q-NL-02` (i18n jawaban backend)

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F07 Tanya data sisa (kartu owner) | `kitchen-qc/tests/test_nl_ui.py::test_nl_ui_hides_sql`, `::test_nl_ui_shows_evidence_and_kind`, `::test_nl_card_behind_flag` | Kartu tidak tampil / SQL bocor ke DOM / evidence hilang → owner buta konteks kiriman |
| F07 NL-to-SQL backend (tidak diubah, hanya dikonsumsi) | `kitchen-qc/tests/test_nl_sql.py::test_nl_guard_rejects_non_avg` + 13 test lain | Guard jebol → query tulis/list mentah lolos → data produksi rusak |
| shadcn Badge/Alert shared (diperbaiki tipenya) | `tsc --noEmit` (0 error di `src/` owner) | 92 error tsc kembali → typecheck owner merah untuk semua konsumen Badge/Alert |
