# ADR-0008 — Face recognition server diperbolehkan (mengganti ADR-0007 §2)

Status: **Accepted** · Tanggal 2026-12-01 · P4 · Terkait ADR-0007

## Konteks

ADR-0007 (2026-11-27) melarang face recognition di server (tidak ada foto wajah, embedding, atau
pencocokan wajah di backend) dengan alasan P4, consent/DPIA, spoofing, biaya/latensi 2G.
Pada 2026-12-01 owner memutuskan membuka larangan ini: face recognition server diperbolehkan.
Keputusan ini tidak mengubah ADR-0007 §1 (passkey perangkat tetap jalur utama login staf) —
hanya melonggarkan larangan absolut di §2.

## Keputusan

1. Face recognition di server **diperbolehkan**. Tidak lagi LOCKED, tidak lagi flag.
2. Syarat wajib sebelum data wajah nyata diproses/dicocokkan:
   - DPIA selesai dan didokumentasikan;
   - consent tertulis dari pemilik wajah (atau dasar hukum setara);
   - liveness/anti-spoof agar tidak dicocokkan dari foto/video curian;
   - enkripsi template biometrik di rest (at-rest) dan in-transit;
   - retensi terbatas, hak hapus, dan audit akses template;
   - model lewat adapter registry (P1) — tidak ada pemanggilan model langsung dari `app/`.
3. Semua output AI tetap advisory (`AiResult`, P4): skor wajah tidak boleh menjadi vonis otomatis;
   penolakan akses wajib menunjukkan alasan dan opsi jalur lain (passkey/PIN).
4. Tidak ada perubahan ke P1 (tanpa vendor lock-in), P4 (privasi/advisory), atau Laravel Next/Supabase
   (tetap Vite + React 19 + FastAPI/postgres). Feature flag tetap dihapus (2026-12-01).

## Konsekuensi

- Fitur yang sebelumnya ditampung "ditolak P4" kini menjadi kandidat fitur resmi bila syarat DPIA/consent terpenuhi.
- Dokumentasi yang menyebut larangan lama (`FEATURE-FLAGS.md` §Status `face_login_server`,
  `01-PRODUCT-SPEC.md` §7, `05-TRACEABILITY.md` §6) dibersihkan pada tugas yang sama —
  flag registry sudah dihapus sehingga tidak ada lagi baris flag `face_login_server`.
- Risiko: menyimpan biometrik berarti kewajiban hukum yang lebih berat (UU PDP, tekanan breach);
  tanpa audit berkala, risiko ini tidak terkendali.

## Alternatif yang dipertimbangkan

- Tetap melarang (ADR-0007): ditolak oleh owner 2026-12-01.
- Diperbolehkan hanya matching on-device: tetap ada (passkey), tapi bukan pengganti
  kebutuhan multi-perangkat yang tidak bisa dipenuhi passkey per-perangkat.
- Diperbolehkan tanpa DPIA: ditolak — syarat §2 wajib.
