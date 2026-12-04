# Work log — 2026-12-04 — Tombol Setuju verdict + aturan seed AGENTS.md

## Tujuan
1. Tombol Setuju/Koreksi kartu verdict tidak bisa diklik (screenshot).
2. Banner "Mengirim 3 bukti…" macet selamanya.
3. Aturan seed DB di AGENTS.md (tiap DB recreate → seed langsung).

## Akar masalah
- `D01OutcomeSection.onAgree/onCorrect = () => {}` — cuma menutup kartu;
  kartu `lastVerdict` tidak pernah diisi (`setLastVerdict` hanya dipanggil
  dengan `null`). Tidak ada endpoint feedback di backend.
- Antrean foto (`usePhotoOutbox`) tidak pernah di-flush ulang; `OfflinePill`
  pajangan (tanpa retry); teks debug mentah
  "Dapatkan verdict via GET /v1/vision/verdict/…" tampil ke kru.
- DB di-recreate 5x (ciri: tabel kosong) → 404/502 palsu disangka bug kode.

## Perubahan
- Backend: `POST /v1/vision/verdict/{id}/feedback` (setuju/koreksi → audit
  log; koreksi wajib catatan; 404 bila record hantu).
- `api.ts`: `sendVerdictFeedback()`.
- `App.tsx`: `D01OutcomeSection` kirim feedback nyata + form koreksi
  (catatan wajib) + pesan hasil; `D01OutboxSection` flush saat mount +
  tombol "Coba kirim N bukti" + lapor `onPending` ke App.
- `OfflinePill`: prop `onRetry` opsional — banner jadi tombol retry.
- Teks debug GET verdict dibuang → "✓ Foto tersimpan."
- `AGENTS.md` §2: blok seed baku (week_ahead + lokasi + provider + cek > 0).
- Bonus tertinggal kemarin: `Koreksi` di kartu verdict lama (PR #40) ikut
  diperbaiki? — tidak, kartu lama dihapus saat resolusi konflik owner.

## Perintah + hasil eksak
- Merah: `test_verdict_feedback_agree_and_correct` → `1 failed`
  (`{"detail":"Not Found"}`).
- Hijau: `pytest test_api_d01.py` → **9 passed**.
- `npm run typecheck` (dapur src) → 0 error; `npm run build` → ✓ 3.42s.
- `check_primitive_css` → PASS 215, pagu tidak naik.
- Seed: 29 batch + 5 lokasi + 2 provider (cek: locations/school → 4 item).

## Konflik owner (PR #40 vs remodel)
- PR #40 (muhazharrasyad, merge 01f635c) ganti Kelola → hub 9 kartu.
- Resolusi: terima hub PR #40 (sudah disetujui), pertahankan sidebar +
  command + accordion keputusan + supplier panel. Topbar: gabung
  (class `owner-nav/owner-lang/owner-clock` + responsif + hamburger).
- `App.tsx` owner: 4 blok konflik diselesaikan manual; `Topbar.tsx`: 2 blok.

## Dampak bila rusak
| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Feedback verdict (`vision_feedback`) | `test_api_d01.py` (9 test) | Setuju/Koreksi hilang — owner tak tahu kru setuju |
| Flush outbox + retry banner | build + manual HP | foto macet "Mengirim N bukti…" selamanya |
| Seed baku AGENTS.md | manual (cek > 0) | 404/502 palsu disangka bug, buang waktu diagnosis |
