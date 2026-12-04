# Ban CSS primitif + migrasi owner/ ke elemen shadcn — 2026-12-03

Status: **Berjalan (pilot owner/ selesai; dapur/sekolah/public/sopir/admin/medis + shared belum)** · Pemilik: agen
Terkait: `AGENTS.md` §3B · `scripts/verify_docs.py::check_primitive_css` · `frontend/shared/packages/ui/primitive-allowlist.txt`

## 1. Tujuan

Tegakkan aturan owner "hindari CSS primitif, gunakan shadcn dan library UI" sebagai cek otomatis
yang menggagalkan `verify_docs.py` (bukan imbauan), lalu migrasikan pilot `frontend/owner/`
dari `style={{}}`/`<table>` mentah ke elemen `shared/packages/ui/shadcn/*`.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `AGENTS.md` §3B (baru) | Ban `style={{}}` statis + `<style>` di luar token + class ad-hoc; pengecualian dinamis runtime wajib marker `PRIMITIVE-ALLOW`; penegakan via `check_primitive_css()` + pagu allowlist |
| `scripts/verify_docs.py` | Fungsi `check_primitive_css()` baru (jalan di `--fast`): scan `frontend/{owner,dapur,sekolah,public,sopir,admin,medis}/src` + `frontend/shared/packages` (`*.tsx/*.ts`, di luar `adopt/`); baris bermarker tidak dihitung; pagu dari allowlist; file baru berprimitif tanpa allowlist = FAIL |
| `frontend/shared/packages/ui/primitive-allowlist.txt` (baru) | Pagu awal per file (kakek 2026-12-03, hanya boleh turun); owner/ sudah diturunkan ke aktual pasca-migrasi (App 9→1, wastePanel 4→0, OwnerDashboard 4→0, trendSvg 3→1, WasteDecisionPanel 2→0, NlAskPanel 2→0, CctvPage 3→1, WasteSupplyExperiment 1→0) |
| `frontend/owner/src/App.tsx` | `DecisionCard` → `Card`+`Badge`+`Button`; `MenuPlanPanel` (loading→`Skeleton`, gagal→`Alert`, kosong→`EmptyState`); tabel AKG + opsi → `Table` shadcn; `SignalList` → `ul.signals` + `Badge`+`Button`; `SettingsPage` label → `label.field`; plan checkbox `m-0`; QR `tnum text-xl` |
| `frontend/owner/src/wastePanel.tsx` | `WasteCardView`/`WastePredictionCard` → `Card`+`Table`+`Badge`+`Button`+`Skeleton`; `WastePanel` grid → `grid grid-cols-1 gap-3 sm:grid-cols-2`; `WasteTrendChart` → `Table` shadcn + `tnum` |
| `frontend/owner/src/OwnerDashboard.tsx` | 4 `qbar width%` diberi marker `PRIMITIVE-ALLOW` (dinamis runtime, aktual 0) |
| `frontend/owner/src/trendSvg.tsx` | 2 `viewBox`/ukuran SVG + 1 warna array → marker; sisa 1 pagu |
| `frontend/owner/src/WasteDecisionPanel.tsx` | 2 `minHeight:48` → `min-h-12` / `min-h-12 w-full` |
| `frontend/owner/src/NlAskPanel.tsx` | 2 `minHeight:48` → `min-h-12` |
| `frontend/owner/src/CctvPage.tsx` | `<img style>` → `mt-2 w-full`; `<p style>` → `cctv-actions mt-2` (+1 `<style>` kakek tetap di pagu) |
| `frontend/owner/src/WasteSupplyExperiment.tsx` | `textarea style` → `min-h-[72px] w-full` |

## 3. Bukti

```bash
python3 -c "import importlib.util; ..."  # check_primitive_css langsung
# PASS primitif CSS: 254 titik dalam pagu allowlist | FAIL: []

cd frontend/owner && npm run typecheck 2>&1 | grep -E "error TS" | grep -E "^src/"
# (kosong — nol error di src/ yang disentuh; 49 error semuanya di shared/packages: resolusi react, pre-existing)

cd frontend/owner && npm run build 2>&1 | tail -3
# ✓ built in 2.92s (trendLazy 0.60 kB, trendSvg 3.72 kB — lazy tetap terpisah)
```

Hasil: cek primitif PASS (254 titik, turun dari kakek 280); typecheck `src/` bersih; `vite build` hijau.

## 4. Keputusan

- Ban = cek otomatis, bukan imbauan: `verify_docs.py --fast` gagal bila primitif naik di atas pagu atau muncul di file baru tanpa allowlist. Pagu hanya boleh turun (setiap migrasi selesai → turunkan angka file itu).
- `PRIMITIVE-ALLOW` hanya untuk nilai dinamis runtime (lebar `%`, `viewBox`, warna array, video/canvas). Warna/margin/padding/font statis tidak pernah lolos.
- Pola migrasi: `div.card`→`Card`, tabel mentah→`Table` shadcn, `span.badge`→`Badge`, `button.btn`→`Button`, loading→`Skeleton`, kosong→`EmptyState`, `style minHeight`→`min-h-12`.
- Error `Cannot find module 'react'` di `shared/packages` saat `typecheck` owner = pre-existing (resolusi alias `@shared` di luar root Vite, bukan regresi migrasi ini); `vite build` tetap hijau.

## 5. Open question

- `Q-PRIM-1` — Lanjutkan migrasi ke `dapur/sekolah/public/sopir/admin/medis` + `shared/packages` (254 titik tersisa, terbesar: `admin/src/pages/Ai.tsx` 36, `Operasional.tsx` 18, `dapur/src/App.tsx` 17) atau berhenti di pilot owner/? Dampak: tanpa lanjutan, ban hanya menahan file owner/ + file baru.
- `Q-PRIM-2` — Perbaiki resolusi `react` untuk `typecheck` lintas `@shared` (mis. `resolve.dedupe`/hoist) atau biarkan pre-existing? Dampak: `npm run typecheck` per app tetap merah walau `src/` bersih; `vite build` tidak terpengaruh.

## 6. Yang dilewati (wajib bila ada)

- Migrasi `dapur/sekolah/public/sopir/admin/medis` + `shared/packages`: belum dikerjakan (254 titik dalam pagu kakek) — alasan: pilot owner/ dulu sesuai perintah; tindak lanjut: Q-PRIM-1.
- `verify_docs.py --fast` penuh masih FAIL 23 masalah work log lama (ditemukan saat cek, di luar scope tugas ini) — tidak disembunyikan, tidak diperbaiki di sini.
- Test backend (`pytest`, 200 lulus) tidak dijalankan ulang — tidak ada file `kitchen-qc/` yang disentuh.

## 7. Next step

- [ ] Putuskan Q-PRIM-1 (lanjut 6 app + shared atau kunci di owner/)
- [ ] Bila lanjut: migrasikan per app, turunkan pagu tiap file selesai, `typecheck` + `build` hijau per app
- [ ] Putuskan Q-PRIM-2 (resolusi react lintas `@shared`)

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| owner O01–O03 (panel sisa, keputusan, tren, CCTV) | `check_primitive_css` (scripts/verify_docs.py) + `vite build` owner | Panel/keputusan tidak tampil; mitigasi: build hijau + typecheck src/ bersih terverifikasi di §3 |
| Ban primitif repo (AGENTS.md §3B) | `check_primitive_css` | Primitif baru lolos tanpa marker → visual tidak konsisten; mitigasi: fail-closed (file baru tanpa allowlist = FAIL) |
