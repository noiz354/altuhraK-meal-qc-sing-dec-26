# 02 — Information Architecture

Referensi: `references/information-architecture.md` (Workflow step 2).

## Inventaris
- **Tujuan:** unggah bukti → nilai advisory → putuskan; edukasi saat stub; pulih dari offline.
- **Objek domain:** Batch/Bukti (`01,04-07,09-10,20`), Sinyal (`02,14`), Menu/Keputusan (`03,21-22`), Nota (`11,23-25`), Audit/Rantai (`13,16-18`), Edukasi/Platform (`26-29`), Flag (`30`).
- **Bahasa:** `ompreng`, `Q1–Q4`, `sisa`, `verdict`, `gate`, `evidence`, `Mode simulasi`, `OPEN-QUESTION (D…)`, `diterima/dikirim/dikirimUlang`.
- **Peran & izin:** Owner (putuskan), Dapur (unggah), Lapangan (sinyal), Auditor (verifikasi), Admin dinas/SPPG (onboarding/route). Semua switch peran tanpa login — mockup tanpa auth; bukan klaim produksi.
- **Entry:** notifikasi (deep link hash), nav sidebar, topbar batch, tombol aksi → panel.
- **Frekuensi/urgensi:** QC harian, alert insiden (timer N), antrean butuh status, bukan spinner.

## Model & label
- Label membedakan BUILD (`09`) vs PARTIAL (`03: AKG D4`, `26: D3`) vs SPEC_ONLY (`11,27-29` + chip + disclaimer) vs LOCKED (`30` merah).
- Kosakata implementasi (`idempotency_key`) tampil sebagai atribut antrean untuk trace, bukan sebagai kartu navigasi.

## Navigasi & disclosure
- **Shell teruji:** sidebar 236px + main 1320px; versi sempit = topbar sticky + nav 3-per-baris. Dipilih karena 30 entri butuh scan cepat — alternatif top-nav akan menambah kedalaman klik.
- **Disclosure:** nilai triase lengkap tidak di card, tetapi di sheet; rinci chain hash tertaut per baris. Yang tersembunyi masih dapat dicapai via keyboard (panel & esc).
- **Kembalian & re-entry:** setiap layar bertahan lewat hash; tombol panel `Batal` + `Esc` mengembalikan fokus ke pemicu; `audit-list-01` adalah bukti selesai yang dapat diinspeksi.
- **Saat objek hilang/expired:** foto watermark `# Retensi 30 hari` + banner `OPEN-QUESTION` (mis. D12) bukan angka palsu.
