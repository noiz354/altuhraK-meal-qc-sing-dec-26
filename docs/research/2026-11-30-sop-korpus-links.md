# Daftar kandidat korpus SOP/halal (D3) — prompt + link

Tanggal: 2026-11-30 · Paket: AT-10 (Slice 1, AC-1/AC-2/AC-4)
Status: **D3 Blocked** — daftar ini bukan korpus terpasang; hanya
kandidat prioritas untuk diputuskan owner sebelum ingest.

## Prompt pencarian (copy-paste)

> Carikan portal resmi (bgn.go.id / bpom.go.id / halalmui.org /
> bpjph.kemenag.go.id / kemenag.go.id) untuk dokumen berikut, dalam format
> PDF resmi, dengan nomor keputusan + tahun terbit, utamakan yang
> mewajibkan SPPG/MBG:
>
> 1. Juknis/SOP pembangunan & tata kelola dapur SPPG (BGN)
> 2. Juknis standar penyediaan distribusi susu MBG (BGN)
> 3. Juknis penyelenggaraan bantuan pemerintah MBG + SLHS (BGN)
> 4. Peraturan BPOM label pangan olahan + pencantuman keterangan HALAL
> 5. Keputusan Kepala BPJPH tentang Kriteria SJPH, label halal, dan
>    manual SJPH self-declare UKM
> 6. Fatwa MUI standar halal produk makanan/minuman (terkait alkohol)
>
> Berikan untuk tiap dokumen: judul resmi, nomor keputusan, tahun,
> URL unduhan langsung PDF, dan catatan lisensi/akses (apakah boleh
> di-ingest ke korpus internal).

## Daftar kandidat (prioritas untuk dapur SPPG/MBG)

### BGN — SPPG/MBG (prioritas utama untuk Slice 1)

| Dokumen | Nomor / Tahun | Link | Catatan |
|---|---|---|---|
| Juknis Penyelenggaraan Bantuan Pemerintah MBG (SLHS wajib) | KEP BGN No. **63/2025** | https://www.bgn.go.id/news/berita/bgn-wajibkan-seluruh-sppg-miliki-slhs | Standar nasional dapur: 5 kunci keamanan pangan; rujukan D3 terkuat |
| Juknis Standar, Penyediaan & Distribusi Susu MBG | Deputi BGN No. **012/05/01/SK.12/10/2025** | https://www.bgn.go.id/news/berita/sppg-wajib-ikuti-standar-nasional-susu-mbg | Susu MBG; acuan tunggal nasional |
| Juknis Tata Kelola Penyelenggaraan MBG 2026 | KEP BGN No. **401.1/2025** | https://www.bgn.go.id/news/berita/hingga-40-ribu-sppg-daerah-terpencil-jadi-prioritas-mbg | Prinsip pemerataan, lokasi SPPG |
| Juknis rekening SPPG & penggunaan dana MBG | No. **010/05/01/SK.10/08/2025** (2025-09-16) | https://www.bgn.go.id/juknis/9BZMKr-petunjuk-teknis-pembuatan-rekening-sppg-dan-pengunaan-dana-makan-bergizi-gratis | Tata kelola dana; bukan SOP dapur murni |

### BPOM — label pangan olahan

| Dokumen | Nomor / Tahun | Link | Catatan |
|---|---|---|---|
| Peraturan BPOM Label Pangan Olahan (wajib cantum HALAL setelah sertifikat) | **No. 31/2018 Pasal 32(1)** | https://www.pom.go.id/berita/rakor-relaksasi-perizinan-halal:-badan-pom-dukung-penerapan-jaminan-produk-halal | Kewajiban keterangan HALAL pada kemasan |
| Keputusan Kepala BPJPH Kriteria SJPH | **No. 57/2021** | https://bikinpabrik.id/unduhan-2/sistem-jaminan-halal/peraturan-dan-pedoman-halal (indeks) | Kriteria Sistem Jaminan Produk Halal |
| Keputusan Kepala BPJPH Penetapan Label Halal | **No. 40/2022** | (indeks sama) | Bentuk label halal nasional |
| Manual SJPH untuk UKM Self Declare | **No. 57/2022** | (indeks sama) | Self-declare UMKM |

### BPJPH / MUI — sertifikasi halal

| Dokumen | Nomor / Tahun | Link | Catatan |
|---|---|---|---|
| PMA Penyelenggaraan Jaminan Produk Halal | **No. 26/2019** | https://halalmui.org/wp-content/uploads/2023/05/Peraturan-Menteri-Agama-RI-No-26-Tahun-2019-Penyelenggaraan-Jaminan-Produk-Halal.pdf | PDF resmi; penetapan kehalalan oleh MUI (30 hari) |
| Fatwa MUI Produk Makanan/Minuman Mengandung Alkohol/Etanol | **No. 10/2018** | https://lph.persis.or.id/halaman/regulasi (indeks) | Relevan untuk dapur (bahan/ethanol) |
| Fatwa MUI Standar Halal (alat kesehatan, barang gunaan hewani) | No. 01/2024, No. 15/2021 | (indeks LPH Persis) | Konteks umum; prioritas rendah untuk dapur |

## Prinsip ingest (dibuat bersama AT-10)

- Hanya dokumen resmi dari portal di atas; simpan `doc_title`,
  `version`, `page` per chunk (AC-1/AC-2).
- Halal **bukan vonis** (AC-3): jawaban "tidak ditemukan di korpus"
  beserta `needs_review` bila di luar korpus.
- Tenant = `sppg_id`/`tenant_id` per ingest; tidak melintasi korpus
  antar-tenant.
