# Data gizi terverifikasi — AT-01 (fixture)

Sumber resmi (D4/D11 RESOLVED 2026-11-30), disalin tanpa OCR ulang dari
`adopt/Daily-Nutritions-Calculator/data/`:

| File | Asal | Isi | SHA-256 |
|---|---|---|---|
| `akg.csv` | `adopt/.../data/akg.csv` | 19 golongan (jk × usia) × 29 zat gizi, Permenkes 28/2019 | `9ede7b7a…` |
| `tkpi.csv` | `adopt/.../data/sumber/tkpi.csv` | 1.146 bahan, zat gizi per 100 g, TKPI 2017 | `84f48b04…` |
| `porsi_tkpi.csv` | `adopt/.../data/porsi_tkpi.csv` | 44 kode: gram per porsi (konversi porsi→gram) | `a5491c05…` |

Verifikasi (2026-11-30): 1.146/1.146 kode `tkpi.csv` ada di PDF resmi
*Tabel Komposisi Pangan Indonesia 2017* (Kemenkes RI); 83,6% sel cocok
persis, 2.064 sel hilang + 1.473 sel beda nilai terdokumentasi di
`/tmp/opencode/tkpi-patch-regen.csv` (kandidat perbaikan, belum diterapkan).

Lisensi: data terbuka — Permenkes, TKPI 2017, USDA SR Legacy. Atribusi:
data ini diunduh dari repo adopsi `Daily-Nutritions-Calculator`, bukan
hasil OCR ulang.

`akg_tambahan.csv` (ibu hamil/menyusui) **tidak dipakai di AT-01**.
