# Tulis ulang bersih helper time/timeline/badges + wiring 3 app — 2026-12-02

Status: **Berjalan** · Pemilik: coding session (branch bersama `feat/at01-f05-menu-plans`)
Terkait: `docs/05-TRACEABILITY.md` §2B · `adopt/mbg-sppg-reference-pack/repos/mbghub/AGENTS.md` (dibaca, tidak disalin)

## 1. Tujuan

Tulis ulang clean-room 3 helper frontend (time + grouping + badge) ke
`frontend/shared/packages/` + test sendiri + pastikan dipakai di `frontend/**`,
tanpa menyalin kode proprietary/AGPL/LGPL (keputusan: hanya pola yang dipelajari).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/shared/packages/time.ts` | Baru: `timeAgo` id/en, `formatMealDateTime` (zona default Asia/Jakarta), `mealDayLabel` (hari ini/kemarin) |
| `frontend/shared/packages/timeline.ts` | Baru: `mealGroupKey`, `coalesceMealAlerts` (window 10 mnt, `<=0` = mati), `isMealAlertGroup` |
| `frontend/shared/packages/badges.ts` | Baru: `countActiveStatuses`, `readSeenIds`/`countUnseen`/`markIdsSeen` (key `mealqc:seen:*`, guard SSR) |
| `frontend/owner/src/CctvPage.tsx` | Wiring: feed YOLO digabung + label relatif (di atas fetch YOLO sesi paralel, tidak menimpanya) |
| `frontend/sopir/src/App.tsx` | Wiring: badge Tugas/Riwayat via `countActiveStatuses` (2 `aria-label`) |
| `frontend/sekolah/src/App.tsx` | Wiring: seen-state alert siswa via `markIdsSeen`/`readSeenIds`/`countUnseen` |
| `kitchen-qc/tests/test_shared_time_timeline_badges.py` | Baru: 7 test kontrak clean-room + pemakaian 3 app |

## 3. Bukti

```bash
pytest kitchen-qc/tests/test_shared_time_timeline_badges.py -q
```
Hasil: **7 passed**

```bash
node --experimental-strip-types --no-warnings /tmp/opencode/selfcheck.mjs
```
Hasil: **SELFCHECK LULUS (17 cek)**

```bash
cd frontend/owner && ./node_modules/.bin/vite build
```
Hasil: **built in 8.84s** (PWA 15 entries); `dist/` gitignored, tidak di-commit

```bash
pytest kitchen-qc/tests/test_shared_time_timeline_badges.py kitchen-qc/tests/test_live_fe_react.py kitchen-qc/tests/test_adopt_ts_hasil.py -q
```
Hasil: **23 passed**

Full suite (background, 614 dtk): **714 passed, 11 failed, 2 skipped, 1 error** —
semua 12 di luar file saya (S3 `:9000` mati `s3_fallback_lokal` + `ReadTimeoutError`;
istilah dev `siswa_ref`/`Retake`/em-dash dari sesi paralel; `test_o01_panel` error juga
gagal di rerun terpisah). Rerun file saya: **23 passed**.

## 4. Keputusan

- Header sumber ("nurby AGPL", "BARANGAY proprietary") dihapus dari isi file + test;
  penyebutan nama di komentar saja sudah cukup jadi jejak. Test `FORBIDDEN` mengunci
  `supabase`/`next/*` tidak boleh masuk helper.
- Tidak `git stash pop`/rebase: branch kotor milik sesi paralel; edit saya terpisah jelas di diff.
- `tsc --noEmit` owner: 3 error sisanya pre-existing (`AdminTable`/`LabsClip`/`TriageBulk`
  dari sesi lain), tidak ada error baru di `CctvPage`/helper.

## 5. Open question

- `Q-HELP-1` — Header "(MIT)" yang salah di `captureQuality.ts`/`AdminTable.tsx`
  (klaim BARANGAY padahal `adopt/BARANGAY_AI/LICENSE` proprietary): betulkan kapan, butuh izin atau tulis ulang?
- `D-sopir-tugas` — badge Tugas pakai status batch; kalau mau badge antrean offline, ganti ke `pendingIds.size`.

## 6. Yang dilewati (wajib bila ada)

- Full `verify_docs.py` penuh (pytest+mermaid): hanya `--fast` + pytest langsung;
  15 work log sesi lain gagal cek format (bukan milik saya) — tidak diperbaiki agar tidak tabrakan.
- Build sopir/sekolah via vite: hanya owner yang di-build (consumer `CctvPage`);
  sopir/sekolah hanya `node --check` gagal (`.tsx` wajar) + kontrak pytest.
- Header MIT salah di atas: dicatat di `Q-HELP-1`, belum diubah.

## 7. Next step

- [ ] Betulkan header `(MIT)` salah (`Q-HELP-1`) — butuh keputusan owner.
- [ ] `verify_docs.py` penuh setelah branch bersih dari sesi paralel.

## 8. Dampak per fitur

Wajib: satu baris per fitur yang disentuh tugas ini — test eksaknya dan akibat nyata
bila rusak. Fitur yang tidak disentuh tidak perlu ditulis.

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Shared time/timeline/badges | `test_shared_time_timeline_badges.py` (7 passed) + selfcheck 17 cek + `vite build` owner 8.84s | Label waktu salah/zona penonton; feed CCTV banjir kartu duplikat; badge hitung status terminal sebagai aktif |
