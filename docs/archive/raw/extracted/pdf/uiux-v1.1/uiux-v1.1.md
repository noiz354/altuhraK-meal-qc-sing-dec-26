# Rancangan UI/UX v1.1 — extracted text

source: `docs/raw/Rancangan UI-UX Meal QC v1.1.pdf` | pages: 18

---

## Page 1

MEAL QC · RANCANGAN UI/UX V1.1 · 25 NOV 2026
Rancangan UI Meal QC
Wireframe tingkat menengah untuk layar P0 dari dokumen Journey & Alur UX v1.1. Kode layar (D1, W2,
K1, …) sama dengan daftar layar di dokumen journey. Isi contoh fiktif; tata letak dan perilaku adalah
usulan untuk divalidasi bersama pengguna.
1 · Fondasi
2 · Komponen
3 · Navigasi
4 · Dapur & Sopir
5 · Sekolah, Supplier, Orang tua, Medis
6 · Web
7 · State
8 · Keselarasan
1 · Fondasi
Satu sistem untuk sembilan aplikasi. Yang berbeda antar aplikasi hanya ukuran sentuh dan kepadatan
informasi, sesuai kondisi kerja penggunanya.
Warna
Utama
tombol,
pilihan aktif
Aman
lengkap,
tepat waktu
Perhatian
terlambat,
ragu
Tindakan
kurang,
macet,
insiden
Info & AI
hasil AI, status
Netral
latar, nonaktif
Warna status selalu disertai teks atau ikon, tidak
pernah warna saja. Kontras teks minimal WCAG AA.
Tipografi dan format
PERAN
HP
WEB
Angka besar
28 / 800
24 / 800
Judul layar
18 / 700
22 / 700
Isi
16 / 400
14 / 400
Label
13 / 600
12 / 600
Jam ditulis 10.15, angka 1.240, desimal 3,8 °C, berat
dalam kg. Bahasa Indonesia sehari-hari, tanpa istilah
teknis.
Ukuran sentuh per aplikasi
APLIKASI
TARGET
MINIMAL
ALASAN
D Dapur
64 px
tangan basah,
sarung tangan
S Sopir
56 px
dipakai cepat saat
berhenti
K O P M
Link
48 px
HP pribadi, sekali
pakai
W N A
Web
40 px
mouse, layar lebar
Aturan perilaku
Satu tindakan utama per layar, di bawah, mudah
dijangkau jempol.
Hasil AI selalu diberi label AI dan bisa dikoreksi
manusia.
Aplikasi D dan S tetap jalan tanpa sinyal; data
disinkron otomatis.
Tindakan yang tidak bisa dibatalkan meminta
konfirmasi di layar, bukan pop-up.
Setiap notifikasi membuka layar yang tepat,
bukan beranda.
Rancangan UI/UX Meal QC · v1.1
1 / 18

---

## Page 2

2 · Komponen inti
Komponen yang dipakai berulang di banyak layar. Bangun sekali di repo baru, pakai di semua aplikasi.
Tombol
Berangkat
Foto ulang
Lapor kendala
XL untuk D dan S. Satu tombol
utama per layar.
Chip status
✓ Lengkap
! Terlambat 17 mnt
✕ Kosong
Menunggu
Memuat
Ikon + teks + warna, tidak pernah
warna saja.
Kartu peringatan
⚠KRM-01 menunggu TTD
28 mnt
SDN Cempaka 03 ·
Kepsek sudah
diingatkan
Selalu menyebut siapa, di mana,
berapa lama, dan apa yang
sudah dilakukan.
Ompreng 4
kompartemen
Nasi ✓
Lauk ✓
Sayur ✕
Buah ?
Garis putus-putus berarti AI ragu
dan perlu dilihat manusia.
Pelacak langkah
Tiba
10.16
Scan satpam
10.18
TTD penerima
17 mnt
Dipakai di serah terima, status
laporan, dan status timbang.
Umur masakan
Umur masakan
3j 21m / 4j
Hijau < 2 jam, oranye 2–3 jam,
merah > 3 jam.
Penghitung besar
−
236
+
Pengganti keyboard angka
untuk jumlah ompreng dan porsi.
Label AI
AI · Cukup yakin
belum ditinjau
Tingkat keyakinan dalam kata:
Yakin, Cukup yakin, Ragu.
Banner offline
● Offline · 3 data tersimpan, dikirim
saat ada sinyal
Layar tetap bisa dipakai
Muncul di D dan S. Tidak pernah
memblokir pekerjaan.
3 · Navigasi per aplikasi
Aplikasi yang dibuka dari link hanya punya satu tugas, tanpa menu. Aplikasi harian memakai tab bawah (HP)
atau rail kiri (web).
APLIKASI
POLA
MENU
LAYAR AWAL
Rancangan UI/UX Meal QC · v1.1
2 / 18

---

## Page 3

D Dapur
Tab bawah
Terima bahan · Cek ompreng · Bukti
Tugas berikutnya sesuai
jam
S Sopir
Satu alur linear
Tugas → Perjalanan → Serah terima
S1 Tugas hari ini
W Web
Dapur
Rail kiri
Ringkasan · Armada (Live, Rencana kirim, Ompreng)
· Usulan menu · Bahan · Laporan
Owner: W1 · Dispatcher:
W2
K Sekolah
Satu tugas per link
—
Sesuai link: K1, K2, K3,
K4, atau K5
P Supplier
Satu halaman per
pesanan
—
P2 Status timbang
O Lapor
Langkah 1–4
Menu hari ini (O4) dari link terpisah
O1 Info darurat
M Medis
Daftar + detail
Laporan masuk · Klaster
M1 Laporan belum
dikonfirmasi
N Dinas
Rail kiri
Insiden · Trace · Ekspor
N1 Ringkasan insiden
Rancangan UI/UX Meal QC · v1.1
3 / 18

---

## Page 4

4 · Layar HP: Dapur dan Sopir
Dipakai berkali-kali setiap hari dalam kondisi sibuk. Tombol besar, tanpa mengetik, tetap jalan tanpa sinyal.
D1 Terima bahan
Chef · P0 · alur F1
05.32
Dapur Cempaka Putih
‹
Terima bahan
Tani Makmur
Antre 1
PO-1124 · 4 item · tiba 05.21
Bayam
−3,5%
2
38,6 kg
pesan 40 kg
dari timbangan 1
Ayam
✓ 3,8 °C
60,0 kg
pesan 60 kg
Wortel · Pisang
✓ sesuai
Foto lot (2/4)
Terima & kirim bukti
3
1
Berat terisi dari timbangan. Jika tidak terhubung, muncul
angka besar dengan tombol − dan +.
2
Selisih lebih dari 2% ditandai. Ketuk untuk pilih: terima, tolak
sebagian, atau tolak.
3
Satu tombol mengirim bukti terima ke supplier (P2) dan owner
(W8).
State: timbangan tak terhubung, offline, suhu di atas batas (chip
merah dan wajib pilih tindakan).
D2 Cek ompreng sebelum kirim
Chef · P0 · alur F2
09.00
Batch B-1123-02
Foto sampel 3 dari 10
Nasi
Lauk
Sayur
Buah
Letakkan ompreng di dalam
bingkai 1
● Foto otomatis saat ompreng diam
1 detik 2
Menu hari ini: Nasi · Ayam kecap ·
Bayam · Pisang 3
1
Bingkai mengikuti bentuk ompreng 4 kompartemen supaya
foto konsisten untuk AI.
2
Foto otomatis, jadi chef tidak perlu menyentuh layar dengan
tangan basah. Tombol rana tetap ada sebagai cadangan.
3
Menu hari ini dari manifest menjadi pembanding hasil AI.
State: izin kamera ditolak, terlalu gelap, buram, ompreng terpotong
(masing-masing dengan satu kalimat cara memperbaiki); AI lambat
lebih dari 5 detik (foto disimpan, chef lanjut ke sampel berikutnya, hasil
menyusul).
Rancangan UI/UX Meal QC · v1.1
4 / 18

---

## Page 5

D3 Hasil cek dan perbaiki
Chef · P0 · alur F2
09.01
Batch B-1123-02
‹
Hasil sampel 3
✕Sayur kosong
Isi kompartemen sayur, lalu
foto ulang
Nasi ✓
Lauk ✓
Sayur ✕
1
Buah ✓
AI · Yakin
2
dicek 2 dtk
Foto ulang
Hasil AI salah
3
1
Kompartemen bermasalah ditandai di gambar, bukan hanya
di daftar.
2
Keyakinan dalam kata. "Ragu" membuat kompartemen
bergaris putus-putus dan meminta chef memastikan.
3
Koreksi manusia masuk antrean tinjau (A2) untuk memperbaiki
model.
State: semua lengkap (layar hijau satu detik lalu kembali ke kamera),
masih kurang setelah 2× foto (minta panggil kepala dapur).
D4 Bukti rasa dan kebersihan
Chef · P0 · alur F2 · skor 2 di journey
09.20
Batch B-1123-02
‹
Bukti sebelum kirim
✓
Foto area
masak
◉
Foto alat
bersih
Sudah dicicip? 1
Sudah
Belum
Catatan suara (opsional) 2
0:07
Tahan untuk merekam
Selesai, siap kirim
3
1
Pilihan besar Ya/Tidak menggantikan form isian.
2
Pesan suara menggantikan kolom catatan. Tidak ada
keyboard di layar ini.
3
Aktif setelah 2 foto dan 1 pilihan. Batch masuk manifest
pengiriman.
Menjawab skor 2: "tangan basah, form apa pun menyiksa". Target:
selesai di bawah 30 detik. State: suara gagal terekam (cukup pilihan
Ya/Tidak), offline.
Rancangan UI/UX Meal QC · v1.1
5 / 18

---

## Page 6

S1 Tugas hari ini
Sopir · P0 · alur F3
● Offline · tugas tersimpan di HP
1
KRM-02 · Bu Sari
1 · SDN
Rawasari 01
makan 11.00
236 ompreng · 4,1 km
2 · SMPN 41
makan 11.30
310 ompreng · 2,3 km dari
sekolah 1
Ompreng dimuat 2
−
546
+
✓ Sesuai manifest 546
Berangkat
3
1
Tugas diunduh saat masih di dapur, sehingga sopir tetap bisa
bekerja tanpa sinyal.
2
Hitung ompreng keluar sebelum berangkat. Selisih dengan
manifest wajib dikonfirmasi dispatcher.
3
Berangkat memulai pengiriman GPS dan jam umur masakan di
W2.
State: tugas diubah dispatcher (banner biru, minta konfirmasi), jumlah
tidak sesuai.
S2 Perjalanan
Sopir · P0 · alur F3
10.04
GPS aktif ●
Berikutnya
SDN Rawasari 01
ETA 10.16
3,2 km
Umur masakan 1
54 mnt / 4j
Tiba di sekolah
2
Lapor kendala
3
1
Sopir ikut melihat umur masakan supaya paham kenapa tepat
waktu penting.
2
Tombol aktif otomatis saat GPS masuk radius 150 m dari
sekolah.
3
Kendala dipilih dari chip (macet, ban, mogok, lainnya). ETA
baru dikirim ke sekolah.
Catatan: layar tidak boleh menuntut interaksi saat mobil bergerak.
Navigasi jalan memakai aplikasi peta yang sudah dipakai sopir.
02
Rancangan UI/UX Meal QC · v1.1
6 / 18

---

## Page 7

S3 Serah terima (sopir)
Sopir · P0 · alur F4
10.33
SDN Rawasari 01
Tunjukkan ke penerima
Kode cadangan 482 913 1
Tiba
10.16
Scan satpam
10.18
TTD penerima
17 mnt
2
i Kepsek dan dispatcher
sudah diberi tahu
Hubungi penerima
3
1
Kode 6 angka sebagai cadangan jika kamera penerima tidak
bisa membaca QR.
2
Lewat 15 menit, peringatan otomatis ke Kepsek (K4) dan
dispatcher (W3). Sopir tidak perlu menelepon sendiri.
3
Menampilkan nomor penerima yang sah dan delegasinya.
Menjawab skor 2: "serah terima = titik macet". Target rata-rata di
bawah 10 menit.
Rancangan UI/UX Meal QC · v1.1
7 / 18

---

## Page 8

5 · Layar link: Sekolah, Supplier, Orang tua, Medis
Dibuka dari QR atau pesan WhatsApp di browser HP, tanpa install. Satu tugas per link, selesai dalam hitungan
detik, kecuali laporan orang tua yang sengaja lebih berat.
K1 Terima kiriman
Satpam, Kepsek · P0 · alur F4
app.mealqc.test/terima/KRM-02…
SDN Rawasari 01
Kiriman Dapur Cempaka Putih
KRM-02 · Bu Sari · tiba 10.16
Jumlah ompreng diterima 1
−
236
+
✓ Sesuai kiriman 236
Penerima: Bu Wati
(Kepsek)
Delegasikan
2
Tanda tangan di sini
Terima kiriman
3
1
Jumlah sudah terisi dari kiriman. Penerima cukup mengoreksi
jika berbeda; selisih otomatis masuk ke dispatcher.
2
Delegasi ke guru piket yang sudah terdaftar, supaya tidak
menunggu Kepsek.
3
Setelah diterima, sopir langsung melihat status selesai di S3.
Masuk: scan QR sopir di HP satpam/Kepsek; OTP WhatsApp hanya
pertama kali per HP. State: mobil belum tiba (dibuka dari pesan ETA:
posisi, ETA baru, alasan terlambat), QR gagal dibaca (ketik kode 6
angka dari sopir), jumlah tidak cocok, kode kedaluwarsa.
K3 Foto sisa makanan
Guru · P0 · alur F5
app.mealqc.test/sisa/3A
Kelas 3A · Foto sisa
Ambil 3 ompreng acak setelah makan
1
+
3/3
Perkiraan sisa
AI
2
Sayur
70%
Nasi
18%
Buah
12%
Lauk
6%
Kirim
3
1
Tiga sampel cukup; guru tidak perlu memotret semua
ompreng.
2
Perkiraan muncul langsung supaya guru tahu fotonya terbaca.
3
Data masuk ke W1 Ringkasan dan dasar usulan menu W6.
State: foto buram (minta ulang), kelas belum makan (ingatkan lagi 30
menit).
Rancangan UI/UX Meal QC · v1.1
8 / 18

---

## Page 9

K4 Peringatan sekolah
Kepsek, Guru · P0 · alur F4, F6
app.mealqc.test/p/AL-2231
Perlu tindakan Anda
⚠Kiriman menunggu tanda
tangan 17 menit
Sopir KRM-02 di gerbang
sejak 10.16 1
Dampak
Sekolah berikutnya, SMPN 41,
ikut terlambat. Umur masakan
1j 23m. 2
Guru piket hari ini
Pak Dedi · 0812-xxxx-1190
Saya tanda tangani
sekarang
Delegasikan ke Pak
Dedi
3
1
Peringatan sengaja mengganggu (skor 2 disengaja): judul
merah dan dikirim lewat WhatsApp.
2
Menjelaskan dampak, bukan hanya status, supaya Kepsek
mau bertindak.
3
Dua tindakan saja. Setelah dipilih, peringatan berubah jadi
"Sudah ditangani".
Varian insiden: tata letak sama, judul "Dugaan keracunan dari makan
19 Nov", tindakan "Konfirmasi sudah ditangani". Varian guru: "Masakan
KRM-03 berumur 3j 21m saat tiba", tindakan "Bagikan segera setelah
tiba".
P2 Status timbang dan bukti terima
Supplier · P0 · alur F1 · skor 2 di journey
app.mealqc.test/po/1124
PO-1124 · Tani Makmur
Posisi antrean timbang
ke-2
perkiraan 8 menit 1
Tiba di dapur
05.21
Menunggu
timbang
sekarang
Ditimbang
—
Bukti terima
— 2
Halaman diperbarui
otomatis
3
1
Angka antrean dan perkiraan waktu menjawab keluhan "tanpa
informasi status".
2
Setelah ditimbang, berubah menjadi bukti terima: berat per
item, selisih, dan kode bukti untuk tagihan.
3
Link dikirim lewat WhatsApp saat supplier scan QR
kedatangan; tidak perlu akun.
State: ditolak sebagian (alasan dan foto ditampilkan), link
kedaluwarsa.
Rancangan UI/UX Meal QC · v1.1
9 / 18

---

## Page 10

O1 Info darurat
Orang tua · P0 · alur F6
app.mealqc.test/lapor
Anak sakit setelah makan?
✚Utamakan
pertolongan
Bawa anak ke faskes
terdekat atau hubungi 112
/ 119 1
Puskesmas Kecamatan
(contoh)
1,2 km · buka 24 jam
RS Sehat Bersama (contoh)
2,8 km · IGD
Melapor ke Meal QC butuh ±5 menit
dan verifikasi nomor HP. Laporan
diperiksa tenaga medis. 2
Saya ingin melapor
3
1
Keselamatan anak selalu di atas. Nomor ditampilkan sebagai
teks yang bisa disalin.
2
Ekspektasi dijelaskan di awal: laporan memang berat supaya
bisa dipercaya.
3
Tombol lapor sengaja bukan tombol utama di layar ini.
O2 Form laporan
Orang tua · P0 · alur F6 · skor 1 disengaja
app.mealqc.test/lapor/gejala
‹
Langkah 3 dari 4 · Gejala
Gejala yang dialami 1
✓ Mual
✓ Muntah
Diare
Pusing
Demam
Lainnya
Mulai terasa
Selasa 19 Nov · 13.30
Anak lain di kelas yang sama juga
sakit?
Ya, sekitar 3 anak 2
Sudah dibawa ke faskes?
Ya · Puskesmas Kecamatan
(contoh)
Lanjut ke verifikasi
3
1
Langkah: 1 sekolah dan kelas, 2 tanggal makan, 3 gejala, 4
verifikasi nomor HP.
2
Pertanyaan spesifik menyaring laporan asal dan salin-tempel
tanpa menyulitkan pelapor jujur.
3
Tidak meminta nama anak. Identitas tetap di orang tua dan
faskes.
State: sekolah dan tanggal tidak cocok dengan jadwal kiriman,
laporan ganda dari nomor yang sama.
Rancangan UI/UX Meal QC · v1.1
10 / 18

---

## Page 11

M1 Konfirmasi kasus
Medis · P0 · alur F6
app.mealqc.test/medis/L-2211
‹
Laporan L-2211
SDN Cempaka 03 · kelas 3
Makan 19 Nov · menu Ayam
kecap, Bayam 1
Mual
Muntah
mulai 13.30
Hasil pemeriksaan 2
Sesuai keracunan makanan
Bukan terkait makanan
Belum bisa dipastikan
Kirim konfirmasi
3
1
Tanpa identitas siswa: hanya sekolah, kelas, tanggal, dan
menu.
2
Tiga pilihan besar, tanpa kolom isian wajib.
3
Jika terkonfirmasi atau membentuk klaster, peringatan
otomatis ke Kepsek, Owner, dan Dinas.
State: laporan tidak ditemukan atau sudah dikonfirmasi tenaga medis
lain.
Rancangan UI/UX Meal QC · v1.1
11 / 18

---

## Page 12

6 · Layar web: Dapur dan Dinas
Dipakai di laptop. Peringatan dan ringkasan di atas, detail di bawah atau di panel samping. Owner dan
Dispatcher melihat layar yang sama dengan tombol berbeda.
W1 Ringkasan dapur
Owner · P0 · alur F5, F7 · ada di prototipe
app.mealqc.test/dapur/ringkasan
Ringkasan
Armada
Usulan
Bahan
Laporan
Ringkasan dapur
Senin 23 Nov · 8 sekolah
27%
sisa makanan · −11 poin
1
1.228
dari 1.240 porsi terkirim
3
menu perlu ditinjau
0
insiden minggu ini
Sisa per menu
Sayur bening bayam
68%
Tumis labu siam
54%
Ikan pindang
41%
Ayam bumbu kecap
9%
Insight
AI · belum ditinjau
Sayur bening bayam sisa 68% dalam 5 hari,
terutama di SD. Pertimbangkan tumis buncis
wortel dari supplier 12 km. 2
Lihat usulan menu
Armada hari ini
Buka armada ›
3 tepat waktu
1 terlambat
1 menunggu TTD
3
1
Empat angka yang dibaca owner setiap pagi. Setiap angka
bisa diklik ke datanya.
2
Insight selalu berlabel AI dan berujung pada satu tindakan.
3
Ringkasan armada hanya menampilkan jumlah per status;
detail di W2.
·
State: data hari ini belum lengkap (angka diberi tanda
"sementara" sampai foto sisa masuk).
Rancangan UI/UX Meal QC · v1.1
12 / 18

---

## Page 13

W2 + W3 Armada live dan peringatan
Dispatcher, Owner · P0 · alur F3, F4 · ada di prototipe
app.mealqc.test/dapur/armada
Ringkasan
Armada
Usulan
Bahan
Laporan
Armada hari ini
Dispatcher
Owner
⚠KRM-01 menunggu TTD 28 mnt di SDN Cempaka 03
Kepsek sudah diingatkan 10.02
Tindak lanjut
1
! KRM-03 terlambat 17 mnt · macet Jl. Letjen Suprapto
Masakan berumur 3j 21m saat tiba
Kabari sekolah
KRM-01 · Pak Darto
Batch B-1123-02 · dimasak 09.10 3
Berangkat
09.25
Tiba SDN Cempaka 03
09.47
TTD penerima
28 mnt
Kembali
±10.41
Telepon sopir
1
Setiap peringatan punya satu tindakan untuk dispatcher. Di
mode Owner, tombol disembunyikan dan hanya eskalasi > 30
menit yang muncul.
2
Warna pin = status. Klik pin atau baris membuka panel detail di
kanan.
3
Panel detail: timeline serah terima, umur masakan, jumlah
ompreng, kontak sopir.
·
State: GPS hilang lebih dari 5 menit (pin abu-abu dengan jam
terakhir), belum ada mobil berangkat, tidak ada peringatan
(baris hijau "Semua pengiriman sesuai jadwal").
D
01
02
03
2
Rancangan UI/UX Meal QC · v1.1
13 / 18

---

## Page 14

W6 Usulan menu
Owner · P0 · alur F7 · ada di prototipe · titik keputusan terberat
app.mealqc.test/dapur/usulan
Ringkasan
Armada
Usulan
Bahan
Laporan
Usulan menu minggu depan
AI · disusun Jumat 20 Nov
Hapus
Yakin
1
Sayur bening bayam
Sisa 68% selama 5 hari, paling tinggi di SD.
Lihat data asal: 54 foto sisa, 8 sekolah › 2
Tambah
Cukup yakin
Tumis buncis wortel
Bahan musiman, serat 2,8 g (setara), disukai di uji
rasa SD.
Lihat data asal ›
Bandingkan supplier 3
untuk bahan pengganti
SUPPLIER
JARAK
HARGA/KG
TEPAT WAKTU
RIWAYAT TOLAK
Tani Makmur
38 km
Rp 11.500
91%
2× bulan ini
Kebun Sumber Rejeki
12 km
Rp 12.200
97%
0×
2 perubahan dipilih · keputusan dicatat atas nama Anda
4
Tolak dengan
alasan
Terapkan 2
perubahan
1
Keyakinan dalam kata, bukan persen. Pilihan bentuk ini
termasuk pertanyaan validasi untuk owner.
2
Data asal bisa dibuka: foto sisa, sekolah, tanggal. Owner bisa
membela keputusan di depan dinas.
3
Supplier dibandingkan berdampingan: jarak, harga,
keandalan. Menjawab skor 3 "bandingkan jarak".
4
Penerapan bisa dibatalkan sampai menu dipakai; penolakan
wajib alasan singkat untuk memperbaiki usulan berikutnya.
·
State: AI tidak yakin atau data kurang dari 5 hari (usulan
ditahan, tampilkan kapan cukup data).
Rancangan UI/UX Meal QC · v1.1
14 / 18

---

## Page 15

N1 + N2 Insiden dan trace rantai
PNS · P0 · alur F8 · trace ada di prototipe
app.mealqc.test/dinas/insiden/IN-0419
Insiden
Trace
Ekspor
Insiden aktif 1
IN-0419
3 kasus
Dapur Cempaka Putih · 19 Nov
IN-0417
1 laporan
Dapur Johar · 18 Nov
IN-0412
ditutup
Dapur Rawasari · 15 Nov
IN-0419 · Ayam bumbu
kecap
Ekspor
bukti
3
Supplier
Peternakan
Jaya
a91f…
3c2e
Lot L-
0398
Ayam
60 kg,
3,8 °C
7d0b…
e911
Batch
B-
1119-
01 ·
09.10
c44a…
02bd
Foto
sebelum
10
sampel
lengkap
19ee…
8f70
Sekolah
SDN
Cempaka
03 ·
TTD
11.05
5b7c…
a4d1
Kasus
3
dikonfirmasi
medis
e2f9…
6c13
Setiap kotak bisa dibuka untuk melihat foto, waktu, dan siapa yang
mencatat. Kode di bawah kotak membuktikan data tidak diubah. 2
1
Insiden diurutkan menurut prioritas kesehatan, lalu tanggal.
2
Rantai dari supplier sampai kasus dalam satu baris. Mata rantai
yang hilang ditandai merah.
3
Ekspor PDF bukti untuk rapat dan audit, lengkap dengan kode
verifikasi.
·
State: tidak ada insiden (tampilkan jumlah dapur yang
dipantau dan tanggal cek terakhir).
Rancangan UI/UX Meal QC · v1.1
15 / 18

---

## Page 16

7 · State penting
Layar sering gagal di lapangan karena kondisi yang tidak dirancang. Enam state ini wajib ada sebelum uji coba.
Offline
● Offline · 3 data menunggu dikirim
Pekerjaan tetap bisa dilanjutkan.
D, S. Data disimpan di HP dan dikirim
urut saat sinyal kembali.
Izin kamera ditolak
Kamera belum diizinkan
Buka Pengaturan › Meal QC ›
Kamera, lalu kembali ke sini.
Unggah dari galeri
D2, K3. Selalu ada jalan cadangan.
Foto tidak terbaca
! Terlalu gelap
Pindah ke tempat lebih
terang atau nyalakan lampu
kilat.
D2, K3. Satu penyebab, satu cara
memperbaiki.
AI ragu
✓
✓
?
✓
Pastikan kompartemen buah
terisi.
Terisi
Kosong
D3, K3. Manusia memutuskan;
jawabannya jadi data latih.
Jumlah tidak cocok
! Diterima 230, dikirim 236
Selisih 6 akan diteruskan ke
dispatcher.
Terima 230 ompreng
K1, S1, W5. Selisih tidak memblokir
serah terima.
Kosong
Belum ada mobil berangkat
Keberangkatan pertama
dijadwalkan 09.25
W2, N1, W3. Kosong selalu
menjelaskan kapan data akan
muncul.
Rancangan UI/UX Meal QC · v1.1
16 / 18

---

## Page 17

8 · Keselarasan dengan journey
Hasil pencocokan dokumen ini dengan Journey & Alur UX Meal QC v1.1: setiap langkah journey dipetakan ke
layar, setiap alur F1–F8 memakai kode layar yang sama, dan setiap skor rendah punya jawaban di rancangan.
20 / 20
layar P0 di journey sudah punya wireframe
46
langkah journey dipetakan ke layar atau ditandai tanpa
layar
8 / 8
alur F1–F8 memakai layar yang ada di daftar
14
layar P1 belum digambar, menunggu rilis kedua
W2
sudah ada wireframe
W4
P1, belum digambar
tanpa layar
kegiatan di luar aplikasi
AKTOR
LANGKAH JOURNEY → LAYAR
Kitchen
Owner
Cek bahan dan harga
W8
Pantau berangkat
W2
Serah terima macet
W2
Ringkasan sisa
W1
Cek keyakinan AI, supplier · skor 3
W6
Terapkan menu
W6
Kinerja armada mingguan
W7
Chef
Terima bahan
D1
Masak
tanpa layar
Foto sampel
D2
Perbaiki kompartemen
D3
Bukti rasa, bersih · skor 2
D4
Supplier
Terima pesanan
P1
Antar bahan
scan QR
Tunggu ditimbang · skor 2
P2
Bukti terima
P2
Dispatcher
Atur mobil
W4
Hitung ompreng keluar
S1
Pantau peta
W2
Kabari sekolah
W3
TTD, hitung ompreng · skor 2
S3 · K1
Ompreng kembali
W5
Tutup hari
W7
Siswa
Terima, makan, kembalikan · skor 2 konteks
tanpa layar
Guru
Terima ompreng
tanpa layar
Cek jumlah porsi · skor 3
K2
Foto sisa · skor 3
K3
Catat keluhan
K5
Satpam /
Kepsek
Catat mobil tiba
K1
TTD serah terima
K1
Terima alert · skor 2 disengaja
K4
Tindak lanjut
K4
Orang tua
Lihat menu
O4
Lapor keracunan · skor 1 disengaja
O1 → O2
Status laporan
O3
PNS
Ringkasan insiden
N1
Trace rantai
N2
Ekspor bukti
N3
Medis
Periksa siswa
tanpa layar
Konfirmasi kasus · tanpa identitas
M1
Klaster
M2
Platform
Onboarding
A1
Tinjau AI
A2
Audit
A3
Rancangan UI/UX Meal QC · v1.1
17 / 18

---

## Page 18

Skor rendah dan jawabannya
SKOR
MASALAH DI
JOURNEY
JAWABAN
2
Chef: tangan
basah, form
menyiksa
D2 foto otomatis, D4
tanpa ketik
2
Supplier: tanpa
status
P2 posisi antrean dan
perkiraan waktu
2
Dispatcher:
serah terima
macet
S3 QR, K1 jumlah terisi,
delegasi, peringatan
15 menit
3
Owner:
keputusan
terberat
W6 data asal dan
perbandingan
supplier
2
Kepsek: alert
disengaja
K4 tetap
mengganggu,
dampak dijelaskan
1
Orang tua: lapor
disengaja berat
O1 darurat dulu, O2
empat langkah
Yang diselaraskan di v1.1
Nama D3 disamakan: "Hasil cek dan perbaiki". D2
hanya kamera, hasil tampil di D3; alur F2 ikut
diperbarui.
Jumlah sampel disamakan: 10 foto per batch
(journey sebelumnya menyebut satu foto).
Langkah journey sekarang menyebut kode layar,
bukan "HP · Form" atau "Web · Armada".
Unggah bukti Chef tidak lagi disebut form, sesuai
D4.
Peringatan umur masakan ke guru membuka K4
(P0), bukan K2 (P1). K4 kini untuk Kepsek dan
Guru.
Notifikasi diberi kolom rilis; dua notifikasi yang
ada di aturan peringatan tapi belum di tabel
ditambahkan.
Layar O4 "Menu hari ini" ditambahkan (P1) karena
langkah orang tua belum punya layar.
State yang ada di daftar layar journey tetapi
belum di wireframe ditambahkan: D2 AI lambat,
D4, K1 mobil belum tiba, M1, W3, W6.
Menu web Dinas disamakan (Insiden · Trace ·
Ekspor); W4 dan W5 diletakkan di menu Armada.
Rancangan ini netral vendor dan bisa dibangun dengan stack apa pun; "AI" berarti model pemeriksa foto dan pemberi
saran. Wireframe memakai data dan nama fiktif. Pasangan dokumen: Journey & Alur UX Meal QC v1.1. Langkah
berikutnya yang disarankan: uji klik dengan 2–3 orang per peran untuk D2–D4, S3, K1, dan W6.
Rancangan UI/UX Meal QC · v1.1
18 / 18
