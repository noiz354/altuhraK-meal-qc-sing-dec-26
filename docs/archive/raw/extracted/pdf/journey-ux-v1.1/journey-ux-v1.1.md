# Journey & Alur UX v1.1 — extracted text

source: `docs/raw/Journey & Alur UX Meal QC v1.1.pdf` | pages: 22

---

## Page 1

MEAL QC · USER JOURNEY & ALUR UX V1.1 · 25 NOV 2026
Journey Meal QC
Satu hari layanan makan sekolah dari bahan masuk dapur sampai keputusan menu, dilihat dari 11 aktor
dan diterjemahkan ke aplikasi, alur layar, dan notifikasi. Dipakai sebagai acuan UI/UX sebelum
membangun ulang di repo baru. Setiap langkah menyebut kode layar yang sama dengan dokumen
Rancangan UI Meal QC.
1 · Alur satu hari
2 · Peta skor
3 · Prioritas
4 · Peta aplikasi
5 · Alur layar
6 · Daftar layar
7 · Notifikasi
8 · Dispatcher & Owner
9 · Journey per aktor
Skor pengalaman:
1
paling berat
2
3
4
5
lancar
2
friksi disengaja
tabel tim
skor terendah dari tabel tim; skor lain usulan
Alur satu hari
Delapan fase dengan jam perkiraan. Insiden bisa muncul kapan saja setelah makan.
Bahan
masuk
05.00–
06.00
Masak & cek
06.00–
09.20
Kirim
09.00–
10.30
Serah terima
10.15–
11.15
Makan
11.15–
12.00
Setelah
makan
12.00–
13.30
Insiden &
laporan
kapan saja
Analisa &
keputusan
sore
Peta skor aktor × fase
Tiap sel menampilkan skor terendah aktor di fase itu. Pilih nama aktor untuk membuka journey-nya.
Aktor
Bahan
masuk
Masak &
cek
Kirim
Serah
terima
Makan
Setelah
makan
Insiden &
laporan
Analisa &
keputusan
Kitchen Owner
Web
4
·
4
4
·
·
·
3
Chef
HP
3
2
·
·
·
·
·
·
Supplier
WA / link
2
·
·
·
·
·
·
·
Dispatcher
Web + HP
·
·
3
2
·
3
·
3
Siswa
—
·
·
·
·
2
3
·
·
Guru
HP · link
·
·
·
4
3
3
3
·
Satpam / Kepsek
HP · QR / WA
·
·
·
3
·
·
2
·
Orang Tua
Web · link
·
·
·
·
4
·
1
·
PNS
Web
·
·
·
·
·
·
3
3
Medis
Web
·
·
·
·
·
·
3
·
Journey & Alur UX Meal QC · v1.1
1 / 22

---

## Page 2

Aktor
Bahan
masuk
Masak &
cek
Kirim
Serah
terima
Makan
Setelah
makan
Insiden &
laporan
Analisa &
keputusan
Platform
Web · Admin
·
·
·
·
·
·
·
3
Yang dibawa ke repo baru
Tidak semua skor rendah perlu diperbaiki. Sebagian sengaja dibuat berat, sebagian hanya konteks
lapangan.
Perbaiki dulu
Skor 2 yang lahir dari desain. Ini fokus MVP
repo baru.
2
Chef
Unggah bukti rasa dan
kebersihan
Ganti form dengan foto dan
pesan suara; tombol besar;
tanpa mengetik.
2
Supplier
Tunggu bahan ditimbang
Status antrean dan perkiraan
waktu timbang lewat link.
2
Dispatcher
Tunggu TTD dan hitung
ompreng di sekolah
TTD lewat scan QR; Kepsek
diingatkan setelah 15 menit.
Pertahankan friksinya
Sengaja berat. Jangan dipermudah tanpa
diskusi tim.
2
Satpam / Kepsek
Kepsek terima alert
Disengaja: alert harus
mengganggu supaya ditindak.
1
Orang Tua
Lapor dugaan keracunan
Nomor darurat dan arahan ke
faskes tetap di layar pertama.
Keputusan & konteks
Bukan bug, tetapi menentukan apa yang
dibangun.
3
Kitchen Owner
Cek confidence AI,
bandingkan jarak supplier
Tampilkan alasan dan data
mentah tiap saran; supplier
dibandingkan berdampingan.
2
Siswa
Makan
Tanpa aplikasi; suara siswa
masuk lewat foto sisa makanan.
Journey & Alur UX Meal QC · v1.1
2 / 22

---

## Page 3

Peta aplikasi
Sembilan permukaan untuk 11 aktor. Aktor di luar dapur tidak perlu memasang aplikasi; mereka masuk
lewat link atau QR. Kode huruf dipakai di alur layar dan daftar layar.
D
Dapur
Aplikasi HP / tablet dapur
Chef, kru dapur · PIN dapur di
perangkat bersama
Tangan basah: tombol ≥ 64 px, tanpa
mengetik
Foto dan pesan suara menggantikan
form
Kontras tinggi untuk dapur terang dan
beruap
W
Web Dapur
Web di laptop
Owner, Dispatcher · Akun per orang,
peran menentukan tombol
Peringatan di atas, ringkasan sebelum
detail
Owner: mode pantau tanpa tombol
tindakan
Dispatcher: setiap peringatan punya
satu tindakan
S
Sopir
Aplikasi HP sopir
Sopir (bagian dari alur Dispatcher) ·
PIN sopir
Tiga layar saja: tugas, perjalanan, serah
terima
Tetap jalan tanpa sinyal, sinkron saat
online
Dipakai saat berhenti, tidak saat
menyetir
K
Sekolah
Link dari QR atau WhatsApp
Satpam, Kepsek, Guru · Tanpa install;
OTP WhatsApp sekali per HP
Satu tugas per link, selesai < 1 menit
Jumlah sudah terisi dari manifest;
cukup koreksi
Delegasi TTD ke guru piket
P
Supplier
Link per pesanan
Supplier · Tanpa akun; link bertanda
tangan
Status antrean timbang selalu terlihat
Bukti terima bisa diunduh untuk
tagihan
O
Lapor
Web publik
Orang tua · Verifikasi nomor HP dan
sekolah anak
Nomor darurat dan arahan faskes di
layar pertama
Form sengaja lengkap untuk
menyaring laporan asal
Bahasa awam, tanpa istilah teknis
M
Medis
Web faskes
Tenaga medis · Akun faskes
Tanpa identitas siswa: kode sekolah,
tanggal, gejala
Konfirmasi dalam tiga ketukan
N
Dinas
Web pengawas
PNS · Akun dinas, lintas dapur
Setiap angka bisa ditelusuri ke bukti
Ekspor bukti untuk rapat dan audit
A
Admin
Web internal
Platform · Akun internal
Onboarding, tinjau salah deteksi AI,
audit log
Journey & Alur UX Meal QC · v1.1
3 / 22

---

## Page 4

Alur layar per skenario
Delapan skenario utama. Kolom adalah aktor, baris berjalan dari atas ke bawah. Kotak putus-putus
adalah titik keputusan; kotak abu-abu dikerjakan sistem atau AI tanpa layar.
F1 Bahan masuk
Supplier tidak lagi menunggu tanpa kabar; dapur punya bukti terima.
SUPPLIER
CHEF
SISTEM
P1 Konfirmasi pesanan H-1
Tiba di dapur, scan QR kedatangan
Masuk antrean; posisi dan perkiraan
waktu dikirim ke P2
D1 Timbang, cek suhu, foto lot
◇ Sesuai pesanan?
Tidak → catat selisih, tolak sebagian
Ya → lanjut
Bukti terima ke supplier (P2) dan
owner (W8)
F2 Cek ompreng sebelum kirim
Kompartemen kosong ketahuan sebelum mobil berangkat.
CHEF
AI / SISTEM
D2 Foto 10 ompreng sampel per batch, foto otomatis
Cek tiap kompartemen: lengkap, kurang, ragu
D3 Lihat hasil yang ditandai di foto
◇ Ada yang kurang atau ragu?
Ya → isi kompartemen, foto ulang di D3
Tidak → lanjut
D4 Bukti rasa dan kebersihan (foto + suara)
Batch siap kirim, masuk manifest
1
2
3
4
5
6
1
2
3
4
5
6
Journey & Alur UX Meal QC · v1.1
4 / 22

---

## Page 5

F3 Kirim dan pantau armada
Dispatcher menangani pengecualian, bukan menelepon semua sopir.
DISPATCHER
SOPIR
OWNER
SEKOLAH
W4 Susun mobil, sopir,
urutan sekolah
S1 Terima tugas, hitung
ompreng keluar,
berangkat
S2 Perjalanan; GPS
terkirim berkala
W2 Pantau peta;
peringatan muncul di W3
◇ Terlambat > 5 menit?
Ya → ETA baru terkirim ke
sekolah
Tidak → pantau
Sekolah menerima ETA
lewat WhatsApp
W2 Mode pantau; hanya
melihat eskalasi
F4 Serah terima digital
Titik macet utama Dispatcher. Target di bawah 10 menit.
SOPIR
SATPAM
KEPSEK / DELEGASI
DISPATCHER
S3 Tiba, tunjukkan QR
kiriman
K1 Scan QR, waktu tiba
tercatat
K1 Cek jumlah ompreng,
TTD di HP
◇ Belum TTD setelah 15
menit?
Ya → K4 ke Kepsek, W3 ke
dispatcher; 30 menit:
owner
Tidak → selesai
Serah terima tercatat;
sopir lanjut ke sekolah
berikutnya
1
2
3
4
5
6
7
1
2
3
4
5
Journey & Alur UX Meal QC · v1.1
5 / 22

---

## Page 6

F5 Setelah makan
Sisa makanan menjadi data, bukan kesan.
GURU
AI / SISTEM
OWNER
K2 Konfirmasi jumlah porsi kelas
K3 Foto 3 sampel sisa makanan
Estimasi sisa per kompartemen
W1 Lihat sisa per menu dan sekolah
F6 Lapor insiden
Laporan sengaja berat, tetapi jalur darurat selalu di depan.
ORANG TUA
SISTEM
MEDIS
KEPSEK · OWNER ·
PNS
O1 Lihat nomor darurat
dan faskes terdekat
O2 Isi laporan dan
verifikasi
Kelompokkan per dapur
dan tanggal makan
M1 Konfirmasi kasus
tanpa identitas siswa
◇ Terkonfirmasi atau
membentuk klaster?
Ya → peringatan ke K4, W1,
N1
Tidak → status diperbarui
K4 Tindak lanjut sesuai
peran (K4, W1, N1)
O3 Pantau status laporan
1
2
3
4
1
2
3
4
5
6
7
Journey & Alur UX Meal QC · v1.1
6 / 22

---

## Page 7

F7 Keputusan menu
Owner memutuskan dengan alasan yang bisa dipertanggungjawabkan.
OWNER
AI / SISTEM
W1 Baca ringkasan dan insight
Susun usulan hapus/tambah dengan alasan
W6 Cek keyakinan, data asal, bandingkan supplier
◇ Setuju?
Ya → terapkan menu minggu depan
Tidak → catat alasan penolakan
Keputusan tercatat untuk audit
F8 Telusuri insiden
Dinas melihat seluruh rantai dari satu insiden.
PNS
SISTEM
N1 Pilih insiden
N2 Telusuri supplier sampai foto sesudah makan
Cocokkan hash tiap mata rantai
N3 Ekspor bukti
1
2
3
4
5
1
2
3
4
Journey & Alur UX Meal QC · v1.1
7 / 22

---

## Page 8

Daftar layar
Semua layar yang muncul di alur, dengan isi utama dan state yang wajib dirancang. P0 masuk rilis
pertama.
ID
LAYAR
AKTOR
ISI UTAMA
STATE WAJIB DIRANCANG
PRIORITAS
D1
Terima bahan
Chef
Timbang, suhu, foto lot, selisih
pesanan
kosong, timbangan tak terhubung,
offline
P0
D2
Cek ompreng
sebelum kirim
ada di
prototipe
Chef
Kamera dengan bingkai
ompreng, foto otomatis, 10
sampel per batch
kamera ditolak, foto
gelap/buram/terpotong, AI lambat
P0
D3
Hasil cek dan
perbaiki
ada di
prototipe
Chef
Hasil per kompartemen
ditandai di foto, keyakinan AI,
foto ulang, koreksi hasil AI
semua lengkap, masih kurang
setelah 2× foto
P0
D4
Bukti rasa dan
kebersihan
Chef
Foto + pesan suara, tanpa
ketik
suara gagal terekam, offline
P0
W1
Ringkasan dapur
ada di
prototipe
Owner
Sisa per menu, porsi, insight
AI, tren
data hari ini belum lengkap
P0
W2
Armada live
ada di
prototipe
Dispatcher,
Owner
Peta, status mobil, ETA, umur
masakan, timeline
GPS hilang, mobil belum berangkat
P0
W3
Peringatan dan
tindak lanjut
ada di
prototipe
Dispatcher
Daftar peringatan, satu
tombol tindakan, riwayat
tidak ada peringatan
P0
W4
Rencana kirim
Dispatcher
Mobil, sopir, urutan sekolah,
manifest
mobil kurang, porsi belum siap
P1
W5
Rekonsiliasi
ompreng
Dispatcher
Keluar vs kembali per sekolah,
selisih
belum semua mobil kembali
P1
W6
Usulan menu
ada di
prototipe
Owner
Saran hapus/tambah, alasan,
keyakinan, supplier
berdampingan
AI tidak yakin, data kurang dari 5 hari
P0
W7
Laporan armada
Owner
Harian dan mingguan: tepat
waktu, lama serah terima,
selisih ompreng
minggu pertama tanpa pembanding
P1
W8
Pesanan dan
penerimaan
bahan
Owner, Chef
Pesanan ke supplier, status
timbang, harga
supplier belum konfirmasi
P1
S1
Tugas hari ini
Sopir
Daftar sekolah, jumlah
ompreng, tombol berangkat
offline, tugas berubah
P0
S2
Perjalanan
Sopir
Sekolah berikutnya, ETA,
tombol lapor kendala
GPS mati, kendala dilaporkan
P0
Journey & Alur UX Meal QC · v1.1
8 / 22

---

## Page 9

ID
LAYAR
AKTOR
ISI UTAMA
STATE WAJIB DIRANCANG
PRIORITAS
S3
Serah terima
(sopir)
Sopir
QR kiriman, jumlah ompreng,
status TTD
penerima belum datang, menunggu
> 15 mnt
P0
K1
Terima kiriman
Satpam,
Kepsek
Scan QR, cek jumlah, TTD atau
delegasi
mobil belum tiba (ETA), QR gagal
dibaca (kode 6 angka), jumlah tidak
cocok
P0
K2
Porsi kelas
Guru
Jumlah terisi dari manifest,
koreksi bila beda
kelas tidak ada di daftar
P1
K3
Foto sisa
makanan
ada di
prototipe
Guru
Panduan 3 foto sampel, hasil
estimasi sisa
foto buram, kelas belum makan
P0
K4
Peringatan
sekolah
Kepsek,
Guru
Peringatan dengan dampak,
satu atau dua tindakan
sudah ditangani orang lain
P0
K5
Catat keluhan
siswa
Guru
Jumlah siswa, gejala umum,
tanpa nama
—
P1
P1
Konfirmasi
pesanan
Supplier
Daftar bahan, jumlah, jam
antar, tombol konfirmasi
link kedaluwarsa
P1
P2
Status timbang
dan bukti terima
Supplier
Posisi antrean, perkiraan
waktu, bukti terima
ditolak sebagian
P0
O4
Menu hari ini
Orang tua
Menu dan kandungan gizi hari
ini per sekolah
menu berubah mendadak
P1
O1
Info darurat
Orang tua
Nomor darurat, faskes
terdekat, lanjut lapor
—
P0
O2
Form laporan
ada di
prototipe
Orang tua
Sekolah, tanggal makan,
gejala, verifikasi HP
data tidak cocok, laporan ganda
P0
O3
Status laporan
Orang tua
Diterima, diverifikasi medis,
hasil
belum ada pembaruan
P1
M1
Konfirmasi
kasus
Medis
Sekolah, kelas, tanggal
makan, gejala, tiga pilihan
hasil
laporan tidak ditemukan
P0
M2
Klaster kasus
Medis
Kasus per dapur dan tanggal
belum ada klaster
P1
N1
Ringkasan
insiden
PNS
Insiden lintas dapur, status,
prioritas
tidak ada insiden
P0
N2
Trace rantai
ada di
prototipe
PNS
Supplier → lot → batch → foto
sebelum → sekolah → foto
sesudah
mata rantai hilang
P0
N3
Ekspor bukti
PNS
PDF bukti dengan hash
ekspor gagal
P1
A1
Onboarding
Platform
Dapur, sekolah, supplier,
mobil, akun
data ganda
P1
Journey & Alur UX Meal QC · v1.1
9 / 22

---

## Page 10

ID
LAYAR
AKTOR
ISI UTAMA
STATE WAJIB DIRANCANG
PRIORITAS
A2
Tinjau deteksi AI
Platform
Foto yang dikoreksi manusia,
label ulang
antrean kosong
P1
A3
Audit log
Platform
Siapa melakukan apa dan
kapan
—
P1
Notifikasi lintas aktor
Setiap notifikasi membuka satu layar yang tepat. Kanal dipilih sesuai aplikasi yang sudah dipakai aktor.
KEJADIAN
PENERIMA
KANAL
MEMBUKA LAYAR
RILIS
Supplier masuk antrean timbang
Supplier
Link / WhatsApp
P2
P0
Kompartemen kurang atau ragu
Chef
Di aplikasi
D3
P0
Mobil terlambat > 5 menit
Dispatcher; sekolah
Di aplikasi; WhatsApp
W3; K1 (ETA)
P0
Mobil diam > 10 menit di luar dapur atau sekolah
Dispatcher
Di aplikasi
W3
P0
Serah terima > 15 menit
Kepsek; Dispatcher
WhatsApp; di aplikasi
K4; W3
P0
TTD tertahan > 30 menit
Owner
Push HP
W2
P0
Umur masakan saat tiba > 3 jam
Dispatcher; guru
Di aplikasi; WhatsApp
W3; K4
P0
Laporan insiden masuk
Medis
Di aplikasi / email
M1
P0
Kasus terkonfirmasi atau klaster
Kepsek, Owner, PNS
WhatsApp; push; email
K4, W1, N1
P0
Usulan menu mingguan siap
Owner
Email / di aplikasi (Jumat)
W6
P0
Selisih ompreng ≠ 0
Dispatcher
Di aplikasi
W5
P1
Harga bahan > 15% di atas acuan
Owner
Di aplikasi
W8
P1
Journey & Alur UX Meal QC · v1.1
10 / 22

---

## Page 11

Pendalaman: Dispatcher dan Owner
Dua aktor yang paling dekat dengan fitur Armada dan keputusan menu. Bagian ini menjadi acuan layar,
aturan peringatan, dan data yang dibangun pertama di repo baru.
DISPATCHER · WEB + HP
Semua mobil tiba sebelum jam makan dan ompreng kembali lengkap, tanpa menelepon
sopir satu per satu.
KONTEKS KERJA
Berdiri di area muat, HP di tangan,
laptop di meja
4–6 mobil, 6–10 sekolah per hari
Paling sibuk 09.00–11.00
PERANGKAT
Web di laptop untuk peta armada
HP untuk hitung ompreng dan chat
sopir
Sopir: HP sendiri atau GPS tracker
UKURAN BERHASIL
≥ 95% sekolah menerima tepat
waktu
Serah terima rata-rata ≤ 10 menit
Selisih ompreng 0
Tidak ada masakan tiba lewat 4 jam
MOMEN PENENTU
10.15–11.00, serah terima. Satu TTD yang tertahan memundurkan sekolah berikutnya dan menambah umur masakan di
mobil.
JAM
LANGKAH
SKOR
YANG DIPIKIRKAN
DATA YANG
DIBUTUHKAN
PELUANG
09.00
Atur mobil dan urutan
sekolah
W4 · Rencana
kirim
3
“Sekolah mana makan
paling awal? Mobil mana
muat paling banyak?”
Jam makan tiap sekolah,
porsi, kapasitas mobil, sopir
yang masuk
Usulan urutan dari
jarak dan jam makan
tiap sekolah.
09.15
Muat dan hitung
ompreng keluar
S1 · bersama
sopir
3
“Jangan sampai satu kelas
kurang porsi.”
Manifest porsi per sekolah,
jumlah ompreng per troli,
batch dan jam masak
Hitung dari foto troli.
09.30
Pantau pergerakan
mobil di peta
W2 · Armada
4
“Siapa yang belum jalan?
Ada yang berhenti lama?”
Posisi GPS tiap 30 detik, ETA,
status, umur masakan
10.00
Kabari sekolah saat
mobil terlambat
W3 · Peringatan
3
“Sekolah harus tahu
sebelum siswa
menunggu.”
Kontak penerima, ETA baru,
penyebab dari sopir
Pesan ETA terkirim
otomatis ke sekolah.
10.30
Tunggu TTD dan
hitung ompreng di
sekolah
S3 · K1 · W3
2
“Sopir saya tertahan,
sekolah berikutnya ikut
mundur.”
Penerima sah hari ini, status
TTD, jumlah ompreng yang
dihitung
TTD lewat scan QR;
Kepsek diingatkan
setelah 15 menit.
13.00
Ompreng kembali,
cocokkan jumlah
W5 · Rekonsiliasi
3
“Ompreng hilang berarti
biaya dapur.”
Ompreng keluar dan kembali
per sekolah
Selisih per sekolah
dihitung otomatis.
Journey & Alur UX Meal QC · v1.1
11 / 22

---

## Page 12

JAM
LANGKAH
SKOR
YANG DIPIKIRKAN
DATA YANG
DIBUTUHKAN
PELUANG
14.00
Tutup hari dan
laporkan ke owner
W7 · Laporan
armada
3
“Apa yang harus diubah
untuk besok?”
Keterlambatan, lama serah
terima, selisih ompreng
Laporan harian
armada terkirim
otomatis ke owner.
Layar untuk repo baru
P0
Peta armada live: posisi, status, ETA, umur masakan ·
ada di prototipe
P0
Daftar peringatan dengan tombol tindak lanjut · ada
di prototipe
P0
Serah terima digital: QR sekolah, hitung ompreng,
TTD penerima atau delegasi
P1
Penyusun urutan sekolah dan pembagian mobil
P1
Rekonsiliasi ompreng sore
P1
Laporan harian armada untuk owner
Aturan peringatan
KONDISI
DIKIRIM KE
YANG
BERTINDAK
Serah terima > 15
menit
Dispatcher,
Kepsek
Dispatcher
Terlambat > 5 menit
dari rencana
Dispatcher,
sekolah (ETA
baru)
Dispatcher
Umur masakan saat
tiba > 3 jam
Dispatcher, guru
Dispatcher
Mobil diam > 10 menit
di luar dapur atau
sekolah
Dispatcher
Dispatcher
TTD tertahan > 30
menit
Owner
Owner
Selisih ompreng ≠ 0
Dispatcher
Dispatcher
Data yang harus tercatat
Posisi GPS: mobil, waktu, lat, lng, kecepatan
Event perjalanan: berangkat, tiba, TTD, kembali
Manifest per mobil: sekolah, porsi, batch, jam masak
Hitungan ompreng keluar dan kembali
Penerima sah dan delegasi per sekolah
Pertanyaan validasi lapangan
1. Sopir bersedia memakai GPS di HP pribadi, atau perlu
tracker di mobil?
2. Siapa yang sah menandatangani jika Kepsek tidak ada?
3. Menurut dispatcher, berapa lama serah terima yang
wajar?
4. Batas 4 jam: aturan resmi atau kebiasaan dapur?
5. Ompreng dihitung per kelas atau per sekolah?
KITCHEN OWNER · WEB
Yakin dapur berjalan aman dan efisien tanpa mengurus detail, dan bisa
mempertanggungjawabkan setiap keputusan menu dan supplier.
Journey & Alur UX Meal QC · v1.1
12 / 22

---

## Page 13

KONTEKS KERJA
Sering di luar dapur: rapat, dinas
Membuka web pagi dan sore
HP hanya untuk notifikasi penting
PERANGKAT
Web di laptop
Notifikasi HP atau WhatsApp
UKURAN BERHASIL
Sisa makanan turun tiap minggu
Nol insiden keamanan pangan
Biaya bahan dalam anggaran per
porsi
Keputusan menu bisa dijelaskan ke
dinas
MOMEN PENENTU
Sore, saat menyetujui usulan menu. Owner menanggung akibatnya, jadi ia butuh alasan dan data asal, bukan sekadar
skor.
JAM
LANGKAH
SKOR
YANG DIPIKIRKAN
DATA YANG
DIBUTUHKAN
PELUANG
05.45
Cek bahan masuk
dan harga
W8 · Bahan
4
“Harga hari ini wajar?
Bahan sesuai
pesanan?”
Harga per kg, lot,
supplier, berat diterima
Bandingkan harga dengan
Panel Harga Pangan
Bapanas.
09.30
Pantau mobil
pengiriman
berangkat
W2 · Armada
4
“Semua mobil sudah
jalan sesuai jadwal?”
Status armada ringkas:
jalan, terlambat, serah
terima
Notifikasi hanya saat mobil
terlambat lebih dari 5
menit.
10.40
Lihat serah terima
yang macet
W2 · Armada
4
“Perlu saya telepon
Kepsek, atau
dispatcher sudah
pegang?”
Hanya kasus yang sudah
dieskalasi, lengkap
dengan tindakan
dispatcher
Eskalasi ke owner jika TTD
tertahan lebih dari 30
menit.
15.00
Baca ringkasan
sisa dan insight
W1 · Ringkasan
4
“Menu mana yang
dibuang anak-anak?”
Sisa per menu dan
sekolah, tren mingguan
15.20
Cek confidence AI,
bandingkan jarak
supplier
W6 · Usulan
menu
3
“Kalau menu diganti
lalu salah, saya yang
ditanya dinas.”
Alasan AI, data asal,
tingkat keyakinan, gizi
setara, jarak dan harga
supplier
Tampilkan alasan dan data
mentah tiap saran; supplier
dibandingkan
berdampingan.
15.40
Terapkan menu
minggu depan
W6 · Usulan
menu
4
“Keputusan ini harus
bisa saya jelaskan
nanti.”
Versi menu, penyetuju,
waktu
Jum 16.00
Tinjau kinerja
armada mingguan
W7 · Laporan
armada
4
“Sopir, rute, atau
sekolah mana yang
selalu bermasalah?”
Tepat waktu %, rata-rata
serah terima, selisih
ompreng per sekolah
Daftar sekolah dengan
serah terima terlama untuk
dibahas dengan Kepsek.
Layar untuk repo baru
P0
Ringkasan dapur: sisa, porsi, insight · ada di prototipe
Aturan peringatan
Journey & Alur UX Meal QC · v1.1
13 / 22

---

## Page 14

P0
Usulan menu dengan alasan, tingkat keyakinan, dan
perbandingan supplier · ada di prototipe
P0
Armada mode pantau (tanpa tombol tindakan) dan
eskalasi · ada di prototipe
P1
Laporan armada mingguan
P1
Riwayat keputusan menu untuk audit
KONDISI
DIKIRIM KE
YANG
BERTINDAK
TTD tertahan > 30
menit
Owner
Owner (telepon
Kepsek)
Laporan dugaan
keracunan masuk
Owner,
Kepsek, dinas
Owner
Harga bahan > 15%
di atas acuan
Owner
Owner
Data yang harus tercatat
Sisa per menu, sekolah, dan tanggal
Usulan AI: alasan, data asal, keyakinan, versi model
Supplier: jarak, harga, riwayat pengiriman
Persetujuan menu: siapa, kapan, versi
Ringkasan armada mingguan
Pertanyaan validasi lapangan
1. Keyakinan AI ditampilkan sebagai angka, kata (Yakin /
Cukup yakin / Ragu), atau tidak sama sekali?
2. Berapa selisih jarak atau harga yang membuat owner mau
ganti supplier?
3. Notifikasi apa yang ingin diterima di HP, dan apa yang
cukup dilihat sore hari?
4. Siapa lagi yang boleh menyetujui menu, misalnya ahli gizi
dapur?
Journey & Alur UX Meal QC · v1.1
14 / 22

---

## Page 15

Journey per aktor
Kitchen Owner
Pemilik atau kepala dapur. Menanggung risiko gizi, biaya, dan reputasi dapur.
WEB · SKOR TERENDAH 3
1
2
3
4
5
05.45
09.30
10.40
15.00
15.20
15.40
Jum 16.00
05.45
4
Cek bahan masuk dan harga
Bahan masuk
W8 · Bahan
Lot, berat, dan harga terlihat tanpa ke gudang.
Peluang · Bandingkan harga dengan Panel Harga Pangan Bapanas.
09.30
4
Pantau mobil pengiriman berangkat
Kirim
W2 · Armada
Posisi dan ETA tiap mobil terlihat tanpa menelepon sopir.
Peluang · Notifikasi hanya saat mobil terlambat lebih dari 5 menit.
10.40
4
Lihat serah terima yang macet
Serah terima
W2 · Armada
Owner hanya memantau; tindakan dipegang dispatcher.
Peluang · Eskalasi ke owner jika TTD tertahan lebih dari 30 menit.
15.00
4
Baca ringkasan sisa dan insight
Analisa & keputusan
W1 · Ringkasan
Sisa per menu dan per sekolah dalam satu layar.
15.20
3
Cek confidence AI, bandingkan jarak supplier
Analisa & keputusan
W6 · Usulan menu
tabel tim
Titik keputusan paling berat.
Peluang · Tampilkan alasan dan data mentah tiap saran; supplier dibandingkan berdampingan.
15.40
4
Terapkan menu minggu depan
Analisa & keputusan
W6 · Usulan menu
Satu tombol, bisa dibatalkan, tercatat siapa yang menyetujui.
Jum
16.00
4
Tinjau kinerja armada mingguan
Analisa & keputusan
W7 · Laporan armada
Pola masalah lebih penting dari kejadian harian.
Peluang · Daftar sekolah dengan serah terima terlama untuk dibahas dengan Kepsek.
Journey & Alur UX Meal QC · v1.1
15 / 22

---

## Page 16

Chef
Kepala masak dan kru dapur. Bekerja dengan tangan basah dan waktu sempit.
HP · SKOR TERENDAH 2
1
2
3
4
5
05.30
07.00
09.00
09.10
09.20
05.30
3
Terima bahan, cek suhu dan berat
Bahan masuk
D1 · Terima bahan
Dilakukan sambil supplier menunggu.
Peluang · Timbangan terhubung, angka terisi sendiri.
07.00
4
Masak sesuai manifest menu
Masak & cek
tanpa layar · papan dapur
09.00
3
Foto ompreng sampel sebelum dikirim
Masak & cek
D2 · Cek ompreng
10 foto sampel per batch, hasil cek AI dalam hitungan detik.
Peluang · Foto otomatis saat ompreng diletakkan di bawah kamera.
09.10
4
Perbaiki kompartemen yang kosong
Masak & cek
D3 · Hasil cek
Kompartemen yang kurang ditandai jelas di foto.
09.20
2
Unggah bukti rasa dan kebersihan
Masak & cek
D4 · Bukti, tanpa form
tabel tim
Tangan basah, form apa pun menyiksa.
Peluang · Ganti form dengan foto dan pesan suara; tombol besar; tanpa mengetik.
Journey & Alur UX Meal QC · v1.1
16 / 22

---

## Page 17

Supplier
Pemasok bahan segar. Tidak memasang aplikasi; cukup WhatsApp dan link.
WA / LINK · SKOR TERENDAH 2
1
2
3
4
5
H-1
05.15
05.30
05.50
H-1
3
Terima pesanan dari dapur
Bahan masuk
P1 · Konfirmasi pesanan
Pesanan lewat chat, mudah terlewat.
Peluang · Link pesanan dengan tombol konfirmasi.
05.15
4
Antar bahan ke dapur
Bahan masuk
scan QR kedatangan
05.30
2
Tunggu bahan ditimbang
Bahan masuk
P2 · Status timbang
tabel tim
Tanpa informasi status.
Peluang · Status antrean dan perkiraan waktu timbang lewat link.
05.50
3
Terima bukti terima dan hasil timbang
Bahan masuk
P2 · Bukti terima
Peluang · Bukti digital yang sama dipakai untuk tagihan.
Dispatcher
Mengatur mobil, sopir, dan ompreng dari dapur ke sekolah dan kembali.
WEB + HP · SKOR TERENDAH 2
1
2
3
4
5
09.00
09.15
09.30
10.00
10.30
13.00
14.00
09.00
3
Atur mobil dan urutan sekolah
Kirim
W4 · Rencana kirim
Masih berdasarkan kebiasaan.
Peluang · Usulan urutan dari jarak dan jam makan tiap sekolah.
Journey & Alur UX Meal QC · v1.1
17 / 22

---

## Page 18

09.15
3
Muat dan hitung ompreng keluar
Kirim
S1 · bersama sopir
Dihitung manual per mobil.
Peluang · Hitung dari foto troli.
09.30
4
Pantau pergerakan mobil di peta
Kirim
W2 · Armada
Posisi, ETA, dan umur masakan dalam satu layar.
10.00
3
Kabari sekolah saat mobil terlambat
Kirim
W3 · Peringatan
Peluang · Pesan ETA terkirim otomatis ke sekolah.
10.30
2
Tunggu TTD dan hitung ompreng di sekolah
Serah terima
S3 · K1 · W3
tabel tim
Serah terima = titik macet.
Peluang · TTD lewat scan QR; Kepsek diingatkan setelah 15 menit.
13.00
3
Ompreng kembali, cocokkan jumlah
Setelah makan
W5 · Rekonsiliasi
Peluang · Selisih per sekolah dihitung otomatis.
14.00
3
Tutup hari dan laporkan ke owner
Analisa & keputusan
W7 · Laporan armada
Sekarang disusun manual dari chat sopir.
Peluang · Laporan harian armada terkirim otomatis ke owner.
Siswa
Penerima makan. Tidak memakai aplikasi.
— · SKOR TERENDAH 2
1
2
3
4
5
11.30
11.40
12.10
11.30
3
Terima ompreng di kelas
Makan
tanpa layar
11.40
2
Makan
Makan
tanpa layar
tabel tim
konteks
Konteks, bukan cacat desain: waktu istirahat singkat, selera berbeda.
Peluang · Tanpa aplikasi; suara siswa masuk lewat foto sisa makanan.
Journey & Alur UX Meal QC · v1.1
18 / 22

---

## Page 19

12.10
3
Kembalikan ompreng
Setelah makan
tanpa layar
Guru
Wali kelas yang membagikan makanan dan mencatat sisa.
HP · LINK · SKOR TERENDAH 3
1
2
3
4
5
11.15
11.25
12.30
13.00
11.15
4
Terima ompreng untuk kelas
Serah terima
tanpa layar
11.25
3
Cek jumlah porsi kelas
Makan
K2 · Porsi kelas
tabel tim
Peluang · Jumlah sudah terisi dari manifest; guru cukup mengoreksi.
12.30
3
Foto sampel sisa makanan
Setelah makan
K3 · Foto sisa
tabel tim
Peluang · Tiga foto per kelas cukup, tidak perlu semua ompreng.
13.00
3
Catat siswa yang mengeluh
Insiden & laporan
K5 · Keluhan
Satpam / Kepsek
Penjaga gerbang dan kepala sekolah sebagai penerima resmi.
HP · QR / WA · SKOR TERENDAH 2
1
2
3
4
5
10.20
10.25
kapan saja
+30 mnt
10.20
3
Satpam catat mobil tiba
Serah terima
K1 · scan QR
Journey & Alur UX Meal QC · v1.1
19 / 22

---

## Page 20

10.25
3
Kepsek atau petugas TTD serah terima
Serah terima
K1 · Terima kiriman
Kepsek sering tidak di tempat.
Peluang · Delegasi TTD ke guru piket.
kapan
saja
2
Kepsek terima alert
Insiden & laporan
K4 · lewat WhatsApp
tabel tim
disengaja
Disengaja: alert harus mengganggu supaya ditindak.
+30 mnt
3
Konfirmasi tindak lanjut
Insiden & laporan
K4 · Peringatan
Orang Tua
Wali siswa. Datang ke sistem saat ada masalah.
WEB · LINK · SKOR TERENDAH 1
1
2
3
4
5
pagi
malam
H+1
pagi
4
Lihat menu hari ini
Makan
O4 · Menu hari ini
malam
1
Lapor dugaan keracunan
Insiden & laporan
O1 → O2 · Lapor
tabel tim
disengaja
Disengaja: harus terasa berat, supaya laporan asal atau salin-tempel tersaring.
Peluang · Nomor darurat dan arahan ke faskes tetap di layar pertama.
H+1
3
Pantau status laporan
Insiden & laporan
O3 · Status laporan
Peluang · Status jelas: diterima, diverifikasi medis, hasil.
Journey & Alur UX Meal QC · v1.1
20 / 22

---

## Page 21

PNS
Petugas dinas yang mengawasi banyak dapur.
WEB · SKOR TERENDAH 3
1
2
3
4
5
pagi
siang
sore
pagi
3
Terima ringkasan insiden per dapur
Insiden & laporan
N1 · Insiden
siang
3
Telusuri rantai supplier sampai sekolah
Analisa & keputusan
N2 · Trace
sore
3
Ekspor laporan bukti
Analisa & keputusan
N3 · Ekspor
Medis
Tenaga puskesmas atau klinik yang memeriksa siswa bergejala.
WEB · SKOR TERENDAH 3
1
2
3
4
5
kapan saja
+1 jam
harian
kapan
saja
3
Periksa siswa bergejala
Insiden & laporan
tanpa layar · faskes
+1 jam
3
Konfirmasi kasus ke sistem
Insiden & laporan
M1 · Konfirmasi kasus
tabel tim
Tanpa identitas siswa.
Peluang · Cukup kode sekolah, tanggal makan, dan gejala.
harian
3
Lihat klaster per dapur dan tanggal
Insiden & laporan
M2 · Klaster
Journey & Alur UX Meal QC · v1.1
21 / 22

---

## Page 22

Platform
Tim operator sistem.
WEB · ADMIN · SKOR TERENDAH 3
1
2
3
4
5
awal
harian
bulanan
awal
3
Daftarkan dapur, sekolah, supplier
Analisa & keputusan
A1 · Onboarding
harian
3
Pantau AI dan tinjau salah deteksi
Analisa & keputusan
A2 · Tinjau AI
bulanan
3
Audit jejak data
Analisa & keputusan
A3 · Audit log
Dokumen ini netral vendor: "AI" berarti model pemeriksa foto dan pemberi saran, tanpa mengikat penyedia tertentu.
Data dan nama dalam journey ini fiktif. Skor yang tidak bertanda "tabel tim" adalah usulan dan perlu diuji dengan
wawancara atau observasi di dapur dan sekolah. Fitur Armada (peta mobil pengiriman untuk dispatcher dan owner)
sudah ada sebagai prototipe di repo lama.
Journey & Alur UX Meal QC · v1.1
22 / 22
