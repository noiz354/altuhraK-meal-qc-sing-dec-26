# 12 pola gerak UI (Fase A: 1,3,4,11,12 · Fase B: 3 snap,8,9,10) — 2026-12-03

Status: **Berjalan (Fase A+B selesai; Fase C belum)** · Pemilik: agen
Terkait: `AGENTS.md` §3B (ban primitif) · `frontend/shared/packages/ui/motion.ts` (baru)

Skill dipakai (maks 2 sesuai AGENTS.md §4): `frontend-design` (arah rasa: satu momen berani,
hormat reduced-motion, tulis dari sudut pengguna) + `design-auditor` (verifikasi 19 rules).

## 1. Tujuan

Pasang 12 pola gerak/layout tanpa library animasi baru (framer-motion dilarang: bundle +
lazy-load), murni shadcn + Tailwind, tanpa CSS primitif baru. Fase A dulu (murah + aman data).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/shared/packages/ui/motion.ts` (baru) | `usePrefersReducedMotion`, `useCountUp` (pola 11), `useScrolled` (pola 4), `useSwipeTabs` (pola 7, dipakai Fase C) |
| `frontend/shared/packages/ui/index.tsx` | re-export 4 hook motion |
| `frontend/shared/packages/ui/shadcn/data.tsx` | `Sheet`: transisi Tailwind `animate-[sheet-up]` + `animate-[sheet-fade]` + drag handle (pola 1+3), `motion-reduce:` |
| `frontend/owner/src/Topbar.tsx` | `useScrolled(8)` → shadow saat scroll (pola 4); garis progres 2px `key={page}` (pola 12) |
| `frontend/owner/src/OwnerDashboard.tsx` | 4 KPI → `useCountUp` (pola 11); import `t` (perbaikan error TS2304) |
| `frontend/owner/src/index.css` | `@keyframes sheet-up/sheet-fade` + matikan saat `prefers-reduced-motion` |
| `frontend/owner/src/App.tsx` | Sheet invoice `snap="full"` (`App.tsx:1188`); `Dialog` purge live + state `purgeOpen/purging` (`App.tsx:1387-1394`) — 1 ketuk langsung hapus jadi konfirmasi interupsi |
| `frontend/owner/src/OwnerDashboard.tsx` | Sheet tinjau `snap="full"` (`OwnerDashboard.tsx:463`) |
| `frontend/shared/packages/ui/shadcn/data.tsx` (Fase B) | `Sheet` + `snap` half/full + handle jadi tombol (pola 3); `Dialog`+`DialogTitle/Description/Actions` tengah `role=alertdialog` + Esc (pola 9); `Collapsible` grid-rows animasi + `aria-expanded/controls` (pola 8) |
| `frontend/shared/packages/ui/Toast.tsx` (Fase B) | antre 1 per 1 + `+N antre` (pola 10); `style` → Tailwind `fixed bottom-4 right-4 z-[60]`; masuk slide-up; alert `role=alert` (2→0 primitif) |
| `frontend/owner/src/WasteSupplyExperiment.tsx` (Fase B) | `<details>` → `Collapsible` pola 8 (bukti nyata) |

Pola 5 (skeleton): tidak tambah — standarkan `Skeleton` + `.skeleton-bar` yang sudah ada.

## 3. Bukti

```bash
python3 -c "...check_primitive_css..."
# Fase B+: PASS primitif CSS: 215 titik dalam pagu allowlist | FAIL: [] (snap/Dialog/Collapsible 0 baru)

cd frontend/owner && npm run typecheck 2>&1 | grep -E "error TS" | grep -E "^src/"
# (kosong — nol error src; sempat duplikat import Button, sudah diperbaiki)

cd frontend/owner && npm run build 2>&1 | grep -E "built|error"
# ✓ built in 2.68s
```

Hasil: cek primitif PASS (215, turun dari 217 — Toast 2→0); typecheck src/ bersih;
build hijau. Sheet/Dialog/Collapsible/Toast 0 primitif; pola 8 dipakai nyata di
`WasteSupplyExperiment` (ganti `<details>`).

## 4. Keputusan

- Tanpa framer-motion/gsap: semua 12 pola cukup CSS transition/keyframes + hook kecil.
  Alasan: bundle initial + lazy-load PWA lapangan + `motion.ts` 0 primitif.
- `frontend-design` dipakai untuk arah: satu momen berani (count-up KPI), sisanya disiplin;
  gerak hanya menjawab aksi user (buka sheet, scroll, pindah tab) — bukan hiasan tersebar.
- `design-auditor` dipakai sebagai verifikasi pasca-Fase A (19 rules), bukan eksekusi.
- `useCountUp`: nilai akhir = props backend; null tetap null (P4: tanpa data = tanpa angka).
- Reduced-motion: `motion-reduce:transition-none/animate-none` + hook mematikan count-up
  (langsung nilai akhir) — diverifikasi di kode, belum uji browser (Q-POLA-1).
- Pola 12 progres: `key={page}` me-restart transisi tiap pindah tab; `aria-hidden` (murni presentasi).

## 5. Open question

- `Q-POLA-1` — Uji browser sungguhan (screenshot + Tab keyboard + reduced-motion OS) belum
  dilakukan — lingkungan ini tanpa browser. Dampak: klaim a11y gerak = parsial; wajib uji
  di HP target sebelum submit.
- `Q-POLA-2` — Fase C (2 parallax public, 6 pull-to-refresh, 7 swipe dapur) belum dikerjakan.
  Dampak: 3 pola tersisa; swipe/pull/parallax butuh uji HP (risiko scroll terkunci).

## 6. Yang dilewati (wajib bila ada)

- Uji browser/screenshot/axe: tidak bisa di lingkungan ini — dicatat Q-POLA-1, bukan diklaim lulus.
- Fase B/C: belum dikerjakan (sesuai rencana bertahap) — bukan diklaim selesai.
- `verify_docs.py --fast` penuh masih merah work log lama (ditemukan kemarin, di luar scope).

## 7. Next step

- [ ] Fase C: parallax public, pull-to-refresh, swipe dapur + uji HP target
- [ ] Uji Q-POLA-1 (screenshot + keyboard + reduced-motion) sebelum submit

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| owner Topbar/KPI/Sheet (pola 1,3,4,11,12) | `check_primitive_css` + `vite build` owner | Gerak patah/tooltip macet; data tidak berubah (presentasi saja); mitigasi: build + typecheck hijau di §3 |
| Ban primitif repo | `check_primitive_css` | Pola baru bocor jadi `style` statis → FAIL otomatis; mitigasi: hook + Sheet 0 primitif terverifikasi |
