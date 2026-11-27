# Fixtures M1

Hanya untuk test decoder. Tanpa wajah/PII.

| Berkas | Asal | Catatan |
|---|---|---|
| `real.heic` | `github.com/strukturag/libheif` → `examples/example.heic` | HEIF asli (bukan hasil encoder pillow-heif). Proyek LGPL-3.0; berkas contoh dipakai sebagai bahan uji. |
| `real2.heic` | `filesamples.com/samples/image/heic/sample1.heic` | HEIF pihak ketiga 1440×960, **tanpa** depth/aux/EXIF. Bukan varian iPhone; hanya encoder kedua. |
| `real_kitchen.jpg` | `assets/5-foto-foto-kafe-dapur-kota-desa/056_chef-preparing-food-in-a-professional-kitchen.jpg` | Diperkecil ke 640 px, kualitas 85 (54 KB) dari aset riset internal repo. Variance Laplacian 173,2. |
| `bokeh.jpg` | `assets/8-foto-blur-bokeh/111_bokeh-photography...jpg` | Negatif blur; 640 px q85, variance 22,8 (< ambang 35). |

Ambang blur `BLUR_LAPLACIAN = 35.0` dipilih dari 36 foto dapur asli (variance min 53,0)
melawan 3 foto bokeh (maks 16,6). Sampel kecil — tetap `OPEN-QUESTION (D2)` dan **tidak**
menangkap motion blur berkontras tinggi (foto `110_...motion-blur` punya variance 291).

JPEG progressive, CMYK, dan EXIF orientation dibuat saat test berjalan (Pillow), tidak
disimpan sebagai biner. Kalau menambah fixture HEIC dari iPhone asli: jangan sertakan foto
berwajah, dan catat model/sumber di tabel ini.

