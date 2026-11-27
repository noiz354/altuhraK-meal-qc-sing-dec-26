# 00 — Entry Check (product-design-and-ux)

Batas: `docs/PROMPT-MOCKUP-NO-API.md` (mockup tanpa API, 15 layar §3 + 10 layar §3A = 25), `AGENTS.md` (konstitusi: FAIL-CLOSED, audit, expiry), `docs/05-TRACEABILITY.md` (BUILD vs SPEC stub), `docs/00-CONSTITUTION.md`.

## Scope yang disetujui
- **Hasil/folder:** `mockup/` — 1 BUILD (F01 QC foto), sisanya PARTIAL/SPEC_ONLY tertanda `Mode simulasi`.
- **Alur:** Tugas utama = S02 (capture → gate → needs_review) + rantai owner; semua layar lain adalah state machine dengan recovery, bukan gambar statis.
- **Peran:** Owner (audit/triase/keputusan), Dapur (unggah/retake/nota), Lapangan (sinyal), Sistem (rantai/eskalasi), Admin (onboarding).

## Outcome & pengguna

| Outcome | Role | Konteks entry |
|---|---|---|
| Kirim bukti foto & lihat keputusan advisory | Dapur kru, Owner | Baru pakai, data kosong, butuh bukti eksplisit |
| Selesaikan insiden/keputusan tanpa kehilangan konteks | Owner, Auditor | Notifikasi → langsung ke baris yang dituju |
| Kerja offline & pulih tanpa kehilangan | Semua peran | Koneksi putus, refresh, tab tertutup |

## Evidence & batasan
- Traceability `05-TRACEABILITY.md:4` = bukti build vs stub; trace numeric/juli adalah delay tujuan (rencana vs nyata).
- Constitution: kebijakan HMAC/replay (P3), retensi 30 hari, `needs_review` saat evidence kosong (P4), tema advisory (`A4`).
- Batasan hero flow prompt: **tanpa fetch/XHR/WebSocket, localStorage saja, vanilla JS, 44px, fokus terlihat, kontras 4.5:1, tidak hanya warna**.

## Open decision yang tidak diciptakan
- Ambang N eskalasi: templat N menit, belum fixed.
- Suhu cold-chain: angka belum final.
- Tombol KTP/SIM biometrik: tidak ada di mockup — stub berlabel `SPEC_ONLY`.

## Pertanyaan yang bisa diuji
- Apakah orang yang membuka link notifikasi mendarat tepat di baris/keputusan bersangkutan dan bisa kembali?
- Apakah `needs_review` eksplisit saat tidak ada evidence, bukan angka palsu?
- Apakah state offline/loading/error/empty jelas memberi aksi berikutnya (coba lagi / tunggu sinkron)?
