# Prompt: Mockup Selaras Inspirasi v3 — Meal QC / MBG-SPPG

**2026-11-27 · versi 3 · ganti `PROMPT-MOCKUP-SELARAS-VISUAL.md` (v2)**

Bangun ulang / selaraskan `mockup/` agar **terlihat, berfungsi, dan
berprilaku sama** dengan `docs/inspiration/` — bukan sekadar mirip di
warna. Prompt ini menggabungkan: (a) deskripsi visual kartu-per-kartu
dari 17 screenshot yang dibuka satu per satu; (b) kontrak UX A1–A5;
(c) invarian domain I1–I11 yang mengikat copy UI; (d) aturan flag
Labs; (e) state wajib per layar; (f) verifikasi visual + teknis yang
wajib didokumentasikan.

**Pesan terakhir user:** arsip `USER-JOURNEY-AND-UX.md` dan
`USER-JOURNEY-MOBILE-CCTV.md` dan 25 spec F01–F11 **wajib dibaca penuh
sebelum menulis baris mockup** — bukan sekadar ringkasan di
`01-FITUR-DAN-LAYAR.md`. §14 dan §15 adalah hasil baca penuh itu:
lihat §14 (26 alur S01–S26) dan §15 (M01–M25 + CAM-01–08 + 7 keputusan
UX) sebelum memutuskan apa yang diklik di mockup. Tiga screenshot
Labs/voice **basi** (bertuliskan pendekatan lama; tombol tak ada di kode; tanpa
label simulasi) — catat sebagai S1/S2/S5 dan ambil ulang.

Prompt induk tetap `docs/PROMPT-MOCKUP-NO-API.md`. Prompt teknis
`docs/PROMPT-MOCKUP-SELARAS.md` (D1–D5) tetap berlaku. Bila bertentangan:
`00-CONSTITUTION.md` > `02-DOMAIN-SPEC.md` §5 (I1–I11) > `04-UX-SPEC.md` >
`00-MASTER.md` > `07-pattern-selection.md` > `01-FITUR-DAN-LAYAR.md`.
(`PROMPT-MOCKUP-NO-API.md:98` + `02-DOMAIN-SPEC.md:7-8`)

> Semua screenshot di bawah sudah dibuka satu per satu (17 PNG).
> Yang tertulis di sini adalah yang *terlihat* di gambar itu dan di
> `index.html` `docs/inspiration/` yang memproduksinya. Jangan andalkan
> ingatan/token — samakan piksel-per-kartu dengan gambar sebelum serah.

## 0. Gambaran visual global

- **Gaya:** Minimalism & Swiss. Grid tegas, kontras tinggi, tanpa gradasi
  dekoratif, tanpa hero/ilustrasi 3D, tanpa bayangan tebal. Padat seperti
  konsol operasional. (`00-MASTER.md:45-60`)
- **Rasa:** putih bersih + abu terang dominan, satu aksen oranye untuk
  CTA, status hijau/amber/merah muda — pola 60/30/10 (A4,
  `04-UX-SPEC.md:150-158`). Teks gelap `#1E293B`, hint abu `#64748B`.
  “Hitam murni/cream” dan “glassmorphism, hero 3D, custom cursor,
  parallax, tab bar 5 item, tabel padat di HP” **sengaja tidak
  diadopsi** — jangan bawa masuk dari mana pun.
  (`inspiration/README.md:63-71`, `notes-drawer.png`)
- **Kepadatan:** baris rapat (tabel 36px), label kecil 12px, tombol
  tetap besar dan mudah diketuk. Angka selalu mono supaya sejajar kolom.
- **Bahasa:** Indonesia semua. Setiap hasil AI selalu ditemani strip
  advisory: *“Hasil AI bersifat advisory — petugas tetap yang
  memutuskan.”* (`00-MASTER.md:276-283`, I3). Tanpa strip, layar tidak
  lolos. Advisory selalu **terlihat**, bukan tooltip — tooltip hilang
  saat cetak/akses. (`07-pattern-selection.md:12`)
- **Label wajib:** chip kecil `Demo · data simulasi` / `Mode simulasi`
  tidak pernah hilang. AI hanya mengusulkan, manusia memutuskan.
  Screenshot yang bertuliskan `Eksperimen · data simulasi` di kartu
  Labs adalah kegagalan label yang harus diperbaiki (S5).

## 1. Token visual — yang terlihat di layar

| Peran | Hex | Muncul sebagai |
|---|---|---|
| Primary | `#2563EB` | tombol utama, link aktif, Ringkasan aktif biru muda |
| On primary | `#FFFFFF` | teks di atas biru |
| Secondary | `#3B82F6` | varian kedua biru |
| Accent / CTA | `#EA580C` | tombol oranye `Tinjau keputusan`, `Mulai rekam`, pilihan kuadran aktif, fokus keyboard |
| On accent | `#000000` | teks di atas oranye |
| Background | `#F8FAFC` | latar abu-putih halaman |
| Foreground | `#1E293B` | teks utama |
| Card | `#FFFFFF` | kartu putih, border 1px `#E2E8F0` |
| Muted / muted-fg | `#E9EFF8` / `#475569` | latar chip abu, teks sekunder |
| Border-strong | `#CBD5E1` | garis tegas (ikon dekoratif saja) |
| Destructive | `#DC2626` | fill merah tombol/donut pendamping (bukan teks) |
| Ring fokus | `#2563EB` | outline 2px saat Tab; `outline:none` dilarang |
| FAIL text | `#B91C1C` | teks merah di atas merah muda (koreksi dari `#DC2626` yang 3,95:1 gagal) |
| Hint | `#64748B` | teks bantuan, placeholder (koreksi dari `#94A3B8` yang 2,56:1 gagal) |
| PASS | bg `#DCFCE7`, teks `#15803D` | pill hijau `Sinkron`, `Aman` |
| WARN | bg `#FEF3C7`, teks `#B45309` | pill kuning `Pantau`, `Antrean`, `Offline` |
| FAIL | bg `#FEE2E2`, teks `#B91C1C` | pill merah `Kritis`, `CRITICAL`, dialog gagal |
| INFO | bg `#E0F2FE`, teks `#1E293B` | pill biru muda; `.labs-note` biru muda |

Sumber kanonik: `04-UX-SPEC.md:19-35`, `00-MASTER.md:72-113`.
Hex mentah dilarang di komponen; pakai token (`04-UX-SPEC.md:34`).
Aksen hanya untuk fill/ikon/garis — **bukan teks kecil**
(`04-UX-SPEC.md:141-148`; aksen referensi 1.787/2.922 area <4,5:1).

**Tipografi:** Fira Sans semua teks, Fira Code ID/batch/hash/angka.
H1 24/700, H2 16/600, H3 15/700, body 14/400 lh 1.5, label 12/600,
hint 12/400, mono 13/600. KPI 32/800 (`owner-desktop.png`), judul
kartu 16/600, judul sheet 20/700. Tidak ada teks body di bawah 12 px.
(Bukti referensi: body 11,5–13,7 pt; token sengaja lebih besar untuk
dapur terang. `04-UX-SPEC.md:51-53`)

**Bentuk:** kartu 14px (12–14px), tombol/field 8–10px, chip pill 999px,
Kartu bukti radius 12 + border 1px + padding 12. Hapus semua bayangan
kecuali `0 1px 2px rgba(15,23,42,.05)` kartu dan
`0 10px 30px rgba(15,23,42,.08)` sheet/modal. Spasi skala 4px.
Target sentuh 44px (Dapur 64px), jarak antar target ≥8px.
(`00-MASTER.md:139-150`, `04-UX-SPEC.md:13`)

## 2. Rangka layar (shell)

**Desktop Web** (`owner-desktop.png`, `labs-desktop.png`):
- Sidebar kiri 236px putih menempel: logo kotak biru `MQ`, `Meal QC`
  tebal + `MBG / SPPG` abu kecil, segmented 3 peran (Web aktif/Dapur/
  Lapangan) di atas kotak abu-abu, nav menu 5 item (Ringkasan aktif
  berlatar biru muda teks biru; Batch & sisa; Sinyal; Jejak audit;
  Labs & flag) ikon garis 16px kiri teks, kaki sidebar: kartu user
  avatar biru bulat `RA` + `Rina A. Kitchen Owner`, chip kuning
  `Demo · data simulasi`, tombol `Reset demo` ghost.
- Topbar menempel transparan blur: remah roti `Web Dapur / Ringkasan`,
  kanan select batch + select state (Normal/Memuat/Kosong/Gagal) +
  reload ikon + `Catatan desain` + Labs ikon labu.
- Isi: header judul besar `Keputusan pagi ini` + lede abu + chip metadata
  (12 sekolah, 1.240 ompreng, Sinkron hijau, 4 dapur) + tombol oranye
  `Tinjau keputusan` kanan atas.
- Di ≤980px sidebar runtuh jadi bar atas + segmented saja; nav/sidebar
  hilang (`styles.css` inspiration). Putuskan sekali: segmented
  (screenshot, S3) atau bottom nav ≤5 slot (`00-MASTER.md:6.2`); keduanya
  hidup berdampingan = dua pola navigasi.

**HP Dapur/Lapangan** (`dapur-mobile.png`, `lapangan-mobile.png`):
Bingkai HP 392px sudut membulat 34px, border tipis, bayangan lembut,
tengah layar. Statusbar jam `9:41` + ikon wifi mati + persen baterai.
Kepala: judul + sub waktu, chip kanan `Antrean 2` kuning/`Offline`.

**Mobile web** (`owner-mobile.png`): sidebar runtuh jadi bar atas
(`MQ` gelap + segmented Web/Dapur/Lapangan), topbar jadi remah roti +
reload + `Catatan desain` saja. Judul 24px, chip meta menumpuk, tombol
biru full-width di bawah chip (di mobile tombol CTA jadi biru, bukan
oranye — `owner-mobile.png`; di desktop ia oranye —
`owner-desktop.png`). Judul alert **terpotong** di mobile (“Q4 SDN 05
di bawah 35%…” terpotong): buktikan tidak terpotong di 390px, atau
ganti judul pendek + detail (S4).

## 3. Komponen sejati — bagaimana dia terlihat

- **Alert banner merah muda** (`owner-desktop.png`): ikon segitiga putih
  di kotak merah 34px, judul tebal `Q4 SDN 05 di bawah 35% tiga hari
  berturut`, deskripsi abu di bawahnya, tombol `Tinjau` putih di kanan.
  Di HP pecah dua baris, tombol di bawah judul. Teks deskripsi wajib
  mengikat I1: *“Sisa tinggi bukan bukti selera. Cek porsi, lauk, dan
  waktu makan sebelum menyimpulkan.”* — observasi ≠ kesimpulan.
- **4 kartu KPI sejajar** (`owner-desktop.png`): label abu kecil + ikon
  kotak warna di kanan atas, angka raksasa 32px, delta merah
  `−6 poin vs kemarin` atau catatan abu. Sisa Q4 merah 31%, Ompreng
  1.240, Menunggu 3, Insiden 1 warna amber. Di HP grid 2×2, angka 28px.
- **Kartu grafik tren** (atas `owner-desktop.png`): judul + hint abu,
  legend titik Q1 hijau-tua + Q2 teal + Q3 coklat + Q4 merah, 4 garis
  tren perguliran 7 hari (21–27), label persen Y 20–100%. Garis Q4
  turun curam 54→31%. Kartu keputusan di kanan. Label nilai langsung di
  batang/garis, **bukan hanya warna** (I10).
- **Daftar keputusan menunggu**: tiap baris lingkaran donat 46px biru
  angka `0.72`/`0.64`/`0.81` di tengah, judul 13.5px tebal 2 baris,
  meta abu kecil, deretan chip bukti (biru muda `AI`, abu `foto Q4`,
  kuning `bukan otomatis layak donasi`, merah `jangan sebut keracunan`),
  tombol `Tinjau` biru (merah untuk insiden) di ujung kanan.
  Yang mengelompokkan donat adalah **angka `0.72`** yang bisa dibaca;
  warna donat tetap butuh label pendamping.
- **Tabel Sisa per sekolah** (`owner-lower.png`): header abu muda kapital
  kecil SEKOLAH Q1–Q4 STATUS, baris: nama sekolah tebal + jumlah
  ompreng kecil abu di bawahnya, tiap kuadran bar 48px × 5px hijau/
  amber/merah + persen mono, pill status `Kritis` merah/`Pantau`
  kuning/`Aman` hijau, link biru `Tinjau`. Footer abu
  `Menampilkan 4 dari 12 sekolah prioritas · Lihat semua`. Kolom angka
  rata kanan mono (`00-MASTER.md:6.7`). Di layar sempit
  `overflow-x:auto`; **jangan tumpuk kolom** — menumpuk merusak
  scoping angka vs qty (`07-pattern-selection.md:10`).
- **Sinyal lapangan**: titik warna 8px + judul tebal + deskripsi abu +
  jam mono kanan (`12.35`/`12.05`/`11.20`/`10.58`). Desktop kanan;
  mobile jadi kartu dengan badge pill `Kritis`/`Pantau`/`Info` atas +
  tombol abu kecil `Teruskan`/`Konfirmasi`/`Catat`.
- **Rantai dingin**: kotak kuning muda, ikon termometer di kotak putih,
  angka `48 °C` amber 24px tebal, sub teks abu, catatan
  `Ambang final belum diputuskan (OPEN-QUESTION D12). App mencatat,
  tidak menyimpulkan.` Angka suhu **tidak boleh** jadi skor/kesimpulan.
- **Jejak audit**: daftar jam mono abu + teks tanpa bullet, urut
  baru→lama, chip `hari ini` kanan atas. Daftar tidak boleh punya
  `update/delete` — append-only + hash chain (I8).
- **Kotak foto HP** (`dapur-mobile.png`): persegi panjang 210px garis
  putus abu-abu, ikon kamera tengah + teks `Ambil foto ompreng /
  Cahaya cukup · fokus ke sisa makanan`; setelah foto terisi (bagian
  atas `dapur-confirm.png`): foto memenuhi kotak + badge merah
  `Q4 · 31%` pojok bawah kiri, border hijau tipis.
- **Pemilih kuadran 2×2**: empat kotak 58px, huruf `Q1–Q4` tebal;
  yang dipilih border oranye + latar oranye muda. Q1–Q4 adalah **empat
  bagian ompreng, bukan jenis makanan** (`02-DOMAIN-SPEC.md:17`) —
  jangan tulis “Lauk utama/Nasi/Sayur/Buah”.
- **Tombol rekam suara**: bar 56px, lingkaran mic abu kiri, teks
  `Rekam pesan suara`, 5 garis waveform merah kanan (bergerak saat
  merekam, kotak jadi merah muda).
- **Sheet konfirmasi** (`owner-decision.png`, `dapur-confirm.png`):
  desktop panel geser kanan 430px; HP lembar bawah bulat atas dengan
  gagang abu 42×4px. Scrim gelap blur `#1E293B` 45% di belakang. Isi:
  eyebrow abu kecil `REKOMENDASI AI 0.72 · ADVISORY`, judul 20px,
  meta abu, 3 opsi radio kartu border abu (terpilih: border biru +
  latar biru muda), teks advisory abu kecil, tombol primer biru
  full-width `Catat keputusan revisi menu` / `Kirim sekarang`, tombol
  ghost kedua `Batal` / `Periksa lagi`, tombol `Tutup` ghost kanan
  atas. Keputusan via **panel, bukan redirect halaman penuh** —
  halaman penuh kehilangan konteks batch; deep-link diatasi via hash
  re-entry (`07-pattern-selection.md:9`). Setelah sukses
  (`dapur-success.png`): lingkaran hijau 64px centang besar, judul
  `Bukti terkirim`, meta `#B-209 · antrean sinkron · 2 bukti
  menunggu`, tombol biru `Selesai`, toast hitam di atas
  `Bukti #B-209 masuk antrean`.
- **Drawer Catatan desain** (`notes-drawer.png`): panel kanan 580px,
  judul + `Tutup`, 3 gambar referensi sejajar (Text Field / alert-first
  / Side Drawer), tabel POLA-BUKTI-ATURAN 7 baris (A1–A5, Tipografi,
  Kontras), daftar `TIDAK DIADOPSI`, `OPEN-QUESTION`, `SUMBER` link
  biru mono. **Catatan:** 3 thumbnail referensi adalah gambar gelap
  asli yang berisi teks/logo pihak ketiga — jangan pakai di materi
  publik (lisensi, `inspiration/README.md:73-77`).
- **Toast**: pill hitam `#1E293B` teks putih putih tengah bawah
  (`dapur-success.png`, `labs-mobile.png`), 11–12.5px, bayangan lembut,
  naik 6px saat muncul; saat sheet terbuka pindah ke atas.
- **Kartu Labs 2 kolom** (`labs-desktop.png`, `labs-flags.png`): ikon
  kotak oranye muda / kuning muda / merah muda / biru muda kiri, judul
  14px tebal + hint 12px 2 baris, switch oval abu kanan (hijau +
  bundar putih geser saat ON; opsi on = switch hijau `Pencairan
  supplier` saldo `Rp 2.450.000` + tombol `Cairkan (simulasi)`,
  `Fraud …` variance merah `Variance 18%` + `Indikasi untuk audit —
  bukan tuduhan.`). **Basi di screenshot:** masih bertuliskan
  `P1 (pendekatan satu-vendor lama)` dan `seluruh inferensi wajib pendekatan lama` — salah sejak
  ADR-0010 (kini provider gateway, `00-CONSTITUTION.md:8-10`). Ambil ulang
  semua screenshot yang memuat nama provider.
- **Kartu LOCKED** (`labs-flags.png`): latar merah muda pucat, border
  merah muda, ikon merah, chip merah `LOCKED · P4`/`LOCKED · P1`,
  judul tebal, hint, paragraf merah `Ditolak: butuh DPIA/consent…
  Pakai passkey perangkat (ADR-0007).` / `Tidak bisa diaktifkan…
  Melanggar konstitusi P1; seluruh inferensi wajib lewat provider gateway terdaftar
  (ADR-0010).` **Wajib render ulang** dengan teks provider gateway.
- **Dialog perekam** (`voice-recorder.png`): header chip kuning
  `Eksperimen · data simulasi` kiri, teks abu kecil kanan, tombol
  `Tutup` ghost kanan; kartu putih tengah: timer mono besar `0:00`,
  tombol oranye `Mulai rekam`, tombol biru `Simpan ke antrean`,
  strip merah muda `Izin mikrofon ditolak. Rekaman tidak bisa dibuat
  di perangkat ini.`, hint abu `Belum ada rekaman. Mikrofon hanya
  aktif saat menekan tombol.` **Selisih tercatat (S2):** tombol
  `Simpan ke antrean` tidak ada di kode `index.html`/`app.js` —
  buktikan ada di kode yang berjalan atau hapus dari dokumen.
- **Layar Dapur 3D** (`dapur-3d.png`): panggung gelap `#0F172A` kotak
  melayang abu + satu oranye `Pengiriman`, label pill gelap per zona
  (Penerimaan, Penyimpanan, Persiapan, Masak, Plating, Pengiriman),
  chip kuning `Simulasi · geometri fiktif` kiri atas, teks abu kanan
  `Seret memutar, klik zona. Hanya Pengiriman yang punya data di
  demo ini.`, tombol `Tutup` ghost kanan atas, deretan chip zona putih
  bawah kiri.
- **Layar kunci passkey** (`dapur-lock-passkey.png`): HP putih penuh,
  badge biru `D2`, judul 22px `Dapur 02`, sub `Sesi terkunci · 12.38`,
  tombol biru besar `Buka dengan wajah/jari` (ikon fingerprint),
  link biru `Pakai PIN dapur`, hint abu `Biometrik diproses perangkat
  (passkey). Tidak ada foto/template di server.` Caption di bawah HP
  `Layar Dapur · target sentuh 64 px · satu tindakan utama`.
  Template tidak pernah ke server; face recognition server dilarang
  (ADR-0007, I4).
- **State sheet/tabel** (`owner-loading.png`, `owner-error.png`):
  memuat = 4 kotak KPI abu shimmer + 2 kartu skeleton (judul + garis +
  kotak grafik) + hint `Memuat batch…`; gagal = 1 kartu tengah border
  merah muda, ikon segitiga merah muda + judul `Gagal memuat batch` +
  deskripsi + tombol biru `Coba lagi`. Kosong (tanpa screenshot terpisah,
  di `index.html`): kartu tengah ikon abu + judul + 1 aksi biru
  `Buka layar Dapur`.

## 4. Per layar — visual + perilaku wajib

| ID | Apa yang terlihat | Perilaku wajib (bukan dekorasi) |
|---|---|---|
| O01 Audit Q1–Q4 | 4 kartu bukti foto (satu per kuadran) + chip status + strip advisory oranye muda kiri orange. Tombol biru `Tandai Menu Perlu Revisi`. | Buka langsung `#screen-01`; reload mempertahankan layar; sampel <10 → chip `Sampel <10`; confidence < ambang (D2) → `Perlu verifikasi` tapi tombol tetap aktif dengan konfirmasi. |
| O02 Triase | Daftar baris rapat 36px urut CRITICAL merah → WARN kuning → INFO biru. Filter 3 chip di atas. Tiap baris sumber + jam mono. | **2-tap tutup**: tap 1 minta konfirmasi, tap 2 menutup (audit dapat diinspeksi). Swipe/hold ditolak — keyboard tidak bisa. (`07`: Q1–Q4) |
| O03 Menu | Atas: bar chart batang menurun + label angka di batang. Bawah: tabel menu · sisa 7 hari · biaya · alergen. Dua baris usulan + chip kartu AKG. Tombol `Pilih menu & kirim ke dapur`. | Capaian AKG dari CSV resmi (D4 RESOLVED); status kepatuhan menunggu ambang per porsi. Label nilai langsung di batang. |
| SC01 Terima | Stepper `− 118 +` besar, 3 radio Kondisi, baris selisih `−2` chip kuning. Tombol `Konfirmasi terima`. Strip offline kuning muda bila tak ada sinyal. | Selisih (dikirim 120 − diterima 118) jadi `selisih_terima` chip WARN. Offline → antrean, chip `MENUNGGU SINKRON` ≤200 ms. |
| SC02 Hitung | Grid 2×2 kuadran mono, baris Total `75%` mono, tombol `Simpan` mati abu + alasan terlihat. | Tiap nilai tersimpan terpisah (bukan rata-rata). 1 kuadran terisi → chip `Sampel <4`, simpan tetap boleh. |
| SC03 Balikin | Diterima/Dihitung mono, field dibalikin, strip `Selisih 3 ompreng — temuan, bukan blokir` kuning muda (bukan error merah). | Selisih = temuan, **bukan** error input; status tetap bisa ditutup. |
| SC04 Antrean | Baris thumbnail + nama file + ukuran, chip `MENUNGGU/GAGAL/SINKRON`, `retry 1/2`, `Coba lagi`, `Sinkron semua` biru. Badge jumlah di atas. | Baris berubah `SINKRON` satu per satu; badge mengumumkan `2 bukti menunggu` via `role="status"`, bukan angka telanjang. Antrean selalu terlihat, tidak di menu. (`04-UX-SPEC.md:16`) |
| SC05 Pantangan | Daftar `A7F2` mono + chip kategori (alergi merah muda lembut, non-halal biru). Input ref + 3 chip dipilih. **Tidak ada field nama.** | Alergi = FAIL-soft + `Wajib dicek sebelum distribusi`. Tanpa nama/wajah siswa (I4, P4). |
| SC06 Onboarding | Grid 4 slot foto 2×2 centang hijau / `Belum ada`, indikator `3/4`. Tombol `Ajukan verifikasi` abu-mati + alasan `foto operator belum ada`. | 3/4 slot → tombol disabled **dengan alasan**, bukan tombol mati tanpa penjelasan. **Tidak ada** field KTP/SIM. |
| D01 QC foto | Kotak kamera garis putus, tombol `Ambil foto`, verdict chip + temuan + strip advisory (confidence, model, prompt_version). | Blur → chip `Foto perlu diulang` + alasan (`blur`/`gelap`); **tanpa panggilan model**. Setiap verdict: strip advisory verbatim. |
| D02 Retake | Thumbnail gagal + alasan mono `blur` + kotak panduan 1 kalimat konkret `Dekatkan kamera, tahan 1 detik` + `Ambil ulang`. | Satu tindakan konkret (bukan kalimat umum). `vision.calls == 0` untuk retake. |
| D03 APD | 4 checklist (kepala/masker/sarung tangan/celemek) chip hijau terpakai / merah tidak. Kotak timelapse + `Ambil snapshot`. | Item tidak terpakai: ikon `warning-circle` + teks, bukan hanya merah. Penilaian APD wajib lewat provider gateway terdaftar vision (P1); kamera tidak ada → WARN + input manual. |
| D04 Nota | Kotak foto nota, tabel baris (Beras 50kg), chip hijau/kuning `Perlu dicek`, `Koreksi` per baris, total `— belum final`. | F04 SPEC_ONLY; total tidak final sampai dikonfirmasi; OCR simulasi + koreksi manual. |
| D05 Live pantau | Frame 4:3 gelap + chip `L2` + teks `Pemantauan — bukan bukti QC`, interval/byte + antrean, ghost `Lihat langsung · 60 dtk`, tombol mati bila rung rendah. | 7 state (`04-UX-SPEC.md:109-119`); chip rung + teks interval; `Analisis frame ini` hanya bila long edge ≥480; frame `monitoring_only` tidak pernah `auto` (I11). |
| A01 Sidak | 3 kartu sekolah (prioritas merah, terlalu bagus kuning, acak biru), kotak alasan stratifikasi, `Jadwalkan sidak`. | Alasan pemilihan tampil eksplisit (mis. “Skor konsisten tinggi 14 hari”). |
| A02 Rantai | Blok mono: chip `Rantai utuh` hijau + `500 baris diperiksa`, 3 baris seq + hash pendek, ghost `Verifikasi ulang`, strip `mendeteksi — bukan tamper-proof`. | Utuh → chip + jumlah baris; terputus → chip FAIL + `Rantai terputus di baris <id>`, baris ditandai. **Klaim “tamper-proof” dilarang** (I8). |
| X01 Alert | Banner merah `CRITICAL` + hitung mundur, stepper 3 chip `1 Petugas → 2 Kepala → 3 Dinas`, Dikirim/ACK jam mono, biru `Konfirmasi tindak lanjut`. | Level 1 tidak di-ACK dalam N menit → level 2 terkirim, stepper `Eskalasi`. N belum diputuskan (`OPEN-QUESTION Q-UX1`); tombol 44px. |

Sumber AC: `01-FITUR-DAN-LAYAR.md:1-336`. Wireframe low-fi 17 layar:
`wireframes.html` — struktur + keadaan wajib + satu aksi utama per layar;
warna/token tetap di `00-MASTER.md`, **bukan** visual final.

## 5. Kontrak A1–A5 + state wajib (dari 37 video)

`04-UX-SPEC.md:150-158`; bukti di `inspiration/README.md:49-61`.

| Pola | Bukti | Penerapan wajib |
|---|---|---|
| **A1 Sheet + aksi + sukses** | 8.32.59, 8.34.34 (1), 8.36.14 | sheet konfirmasi, **satu** tombol primer, layar sukses lingkaran hijau |
| **A2 State komponen** | 8.36.06 (2), 8.36.06, 8.36.11, 8.36.12 (2) | default/focus/error/disabled, skeleton shimmer (bukan spinner), kosong, toast hitam |
| **A3 Ringkasan dulu** | 8.36.32 (2), 8.35.39 | alert → KPI → tren → tabel → audit; jangan lompat ke detail |
| **A4 60/30/10** | 8.35.05 | netral dominan, satu aksen, status + teks/ikon; aksen hanya fill/ikon, teks kecil selalu token netral |
| **A5 Motion hemat** | 8.36.49 | stagger 80–120 ms, hormati `prefers-reduced-motion` |

State wajib per layar (`04-UX-SPEC.md:97-130`): kosong = ikon + satu
kalimat + satu aksi; memuat = skeleton + `aria-busy` bukan spinner;
galat = pesan dekat sumber + `Coba lagi`; `needs_review` = chip
`Perlu verifikasi` + alasan gate, aksi owner tetap aktif; offline =
chip `MENUNGGU SINKRON`/`SINKRON`/`GAGAL` + antrean terlihat; retake =
alasan (`blur`/gelap/resolusi) + satu tindakan; pemantauan = label
`Pemantauan — bukan bukti QC` + chip rung.

## 6. Invarian domain yang mengikat copy UI (I1–I11)

`02-DOMAIN-SPEC.md:106-120`. **Ini bukan saran** — copy yang
menyimpulkan adalah bug:

| # | Invarian | Konsekuensi untuk mockup |
|---|---|---|
| I1 | Observasi ≠ kesimpulan. Sisa Q4 bukan bukti selera/gizi/keracunan/fraud. | Alert: “Sisa tinggi bukan bukti selera…”. Jangan ada copy “siswa tidak suka” / “keracunan” / “fraud”. |
| I2 | Tanpa `evidence`, AI tidak boleh `auto`. | Verdict tanpa evidence → `needs_review` + chip. |
| I3 | Semua output AI advisory; keputusan di petugas. | Strip advisory verbatim di setiap hasil AI. |
| I4 | Tanpa nama/wajah siswa; tanpa face recognition server. | `siswa_ref` pseudonim (`A7F2`); staf = PIN + passkey perangkat (ADR-0007). |
| I5 | Sisa piring bukan otomatis layak donasi. | Pengalihan berlebih wajib “verifikasi suhu + kondisi fisik”. |
| I6 | Foto QC retensi 30 hari lalu purge. | Tampilkan tanggal kedaluwarsa di kartu bukti. |
| I7 | Provider: gateway terdaftar (tanpa lock-in). | **Jangan** tulis “pendekatan lama” di render baru; F02/F03-FR2/F10 terblokir provider. |
| I8 | Audit append-only hash chain. | Verifikasi rantai: “mendeteksi”, bukan “tamper-proof”. |
| I9 | Unggahan idempoten. | Dua kali kirim = satu baris (antrean menampilkan `idempotency_key`). |
| I10 | Status tidak pernah hanya warna. | Selalu teks/ikon (donat 0.72 + label; bar + persen). |
| I11 | Frame pemantauan bukan bukti QC. | Live pantau: label + `monitoring_only`; verdict hanya dari foto sengaja; golden 6/15 → tetap dilarang. |

## 7. Layar Labs — aturan flag (wajib dipatuhi di mockup)

`FEATURE-FLAGS.md:1-84`. Registry ini **satu-satunya sumber kebenaran**
untuk fitur di luar MVP. Jangan bikin flag ad-hoc.

1. **Default OFF.** OFF = tidak dirender, tidak memanggil API, tidak
   menulis data. Di mockup: semua kartu Labs OFF kecuali simulasi yang
   dinyalakan; tombol Labs hanya toast/sheet, **tidak** mengubah data
   batch/tabel/audit.
2. **ON = label wajib** `Eksperimen · data simulasi` terlihat pada kartu.
   Screenshot tanpa label = gagal (S5).
3. **13 flag lab + 2 LOCKED** (`FEATURE-FLAGS.md:18-34`):
   - OFF/lab: `kitchen_cup`, `opt_out_realokasi`, `supplier_payout`,
     `quota_plans`, `fraud_detection`, `medical_portal`,
     `cctv_analytics`, `native_apps`, `kitchen3d`, `live_monitor`,
     `voice_note`, `incident_clip`, `passkey_login`.
   - **LOCKED (tidak punya saklar aktif):** `face_login_server`
     (LOCKED · P4, “Ditolak: butuh DPIA/consent, liveness, template
     biometrik. Pakai passkey perangkat (ADR-0007).”) dan `alt_provider`
     (LOCKED · P1, “Tidak bisa diaktifkan lewat flag. Melanggar
     konstitusi P1; seluruh inferensi wajib lewat provider gateway terdaftar.”).
4. **Batasan keras** (`FEATURE-FLAGS.md:68-77`): flag tidak boleh
   mengaktifkan model lokal/provider selain provider gateway (P1), wajah/
   biometrik siswa + face recognition server (P4), output AI sebagai
   vonis (P4), donasi otomatis dari sisa piring (I5), uang nyata
   (payout hanya simulasi), pengiriman data ke pihak ketiga tanpa DPA.
5. **Flag tidak menggantikan AC** — fitur tetap butuh spec + AC sebelum
   keluar dari lab. Flag tanpa test hanya boleh Rencana/LOCKED;
   test yang disebut di registry (`test_every_lab_flag_has_a_toggle`
   dkk) jangan dihapus tanpa pengganti.
6. **Reset demo** mengembalikan semua flag ke OFF
   (`mealqc.flags.v1`); toggle ON/OFF tidak menghasilkan request
   jaringan.

Per kartu Labs (visual, `labs-desktop.png`): ikon kotak warna + judul
14px tebal + hint 12px + switch oval kanan. Demo ON yang terlihat:
`supplier_payout` → `Rp 2.450.000` + `Cairkan (simulasi)`;
`fraud_detection` → kotak merah `Variance 18%` + `Indikasi untuk audit
— bukan tuduhan.`; `medical_portal`/`cctv_analytics`/`native_apps`/
`kitchen3d`/`voice_note`/`incident_clip`/`passkey_login` → area demo
masing-masing (bar, tile, chip rung, timer). Kartu LOCKED: latar merah
muda pucat + border merah muda + chip + paragraf merah — **tanpa
saklar**, tidak boleh diklik.

## 8. Kerangka `mockup/` saat ini (meluruskan, bukan dari nol)

Folder tujuan: `mockup/{index.html,styles.css,app.js,demo-data.js,assets/}`.
- `index.html` — sidebar nav vertikal 31 layar `00–30` (bukan nav 5
  item prototipe), topbar dengan `Mode simulasi` chip + `Audit N entri`
  chip live. **Screen-01 saat ini** (`mockup/index.html:92-118`): 4 KPI kartu
  (Sisa Q4 merah 31%, Ompreng 1.240, Menunggu 3, Insiden 1 amber) +
  kartu pilih kuadran 2×2 (tombol Q1–Q4 dengan bar + persen + detail)
  + tombol `Tandai perlu revisi` + `Batalkan tanda` + jejak audit ringkas
  — **belum ada** alert banner merah di atas, grafik tren, daftar
  keputusan, tabel per sekolah, sinyal lapangan, atau rantai dingin di
  layar 01. Itulah D5 di `PROMPT-MOCKUP-SELARAS.md:71-81` (screen-01
  ditukar peta di lama; kini kartu kuadran sudah ada, tapi komposisi
  A3 alert→KPI→tren→tabel→audit belum).
- `styles.css` — token sudah identik dengan `00-MASTER.md`:
  `--primary:#2563EB`, `--accent:#EA580C`, `--bg:#F8FAFC`,
  `--fg:#1E293B`, `--danger-fg:#B91C1C`, `--hint:#64748B`, Fira Sans.
  `.btn` 44px + `.btn.compact`; `.sheet` salinan pola inspiration
  (desktop geser kanan 430px / HP lembar bawah, `styles.css:146-154`);
  `.q.sel` border oranye + latar oranye muda (`107-114`); `.lab`
  2 kolom (`137-141`); `.chip`/`.badge` padanan status (`90-104`);
  `.hint` di dalam kartu diarahkan ke `--muted-fg` agar lolos 4.5:1
  (`171-173`).
- `app.js` — 635 baris, hash routing `#screen-01…30` (`show()`,
  `screenFromHash()`, `history.pushState` + fallback `location.hash`),
  `localStorage mealqc.mockup.v1`, sheet dengan focus trap + Esc +
  scrim + kembalikan fokus, audit trail, antrean sinkron simulasi
  700 ms, rantai utuh/putus, spinner stepper eskalasi. **Patuhi:**
  tidak ada `fetch`, tidak ada CDN, tidak ada tombol mati.
- `demo-data.js` — satu-satunya sumber data: 3 sekolah, 2 batch (1 FAIL
  + 3 laporan), 5 sinyal campur, 3 usulan menu, rantai utuh 8 baris +
  putus baris 5, SPPG + 2 sekolah tambahan, supplier + 2 nota, jadwal
  3 terisi / 4 kosong, 1 batch siap-kirim, 2 porsi berlebih.

## 9. Perintah pengerjaan + verifikasi visual (wajib dilaporkan)

1. **Jangan tulis ulang dari nol** — lanjutkan folder `mockup/`
   (`PROMPT-MOCKUP-NO-API.md:76-77`). Urutan yang dinilai: O01 layar 01
   dulu (tambah alert banner merah + grafik tren + keputusan menunggu +
   tabel + sinyal + rantai dingin; pertahankan KPI/kartu kuadran yang
   sudah ada), lalu D01/Lapangan ke bingkai HP 392px, lalu Labs ke
   kartu switch + LOCKED. **Motion A5:** stagger 80–120 ms untuk
   baris/kartu baru; hover 150–200 ms; sheet 250 ms
   `cubic-bezier(.2,0,0,1)`; `prefers-reduced-motion` mematikan animasi
   (`04-UX-SPEC.md:132-138`). Jangan animasikan `width`/`height`.
2. **Screenshot sendiri** tiap layar yang disentuh (`python3 -m
   http.server` + Chrome DevTools, 1440px & 390px) dan bandingkan
   dengan PNG yang dipetakan di §2–§3. Setiap visual yang tidak
   menyerupai screenshot yang relevan wajib dijelaskan di laporan —
   *“tidak lihat” bukan alasan* (`PROMPT-MOCKUP-NO-API.md:56-58`).
   Cantumkan **path screenshot baru** di laporan.
3. **Satu screenshot per state**: Normal, Memuat, Kosong, Gagal —
   tunjukkan empat gambar itu; kalau kosong/gagal tidak ada di layar,
   nyatakan. Tiga state itu wajib ada di setiap layar per §5.
4. **Jangan taruh** teks pendekatan lama (pendekatan lama) di render baru; ambil
   ulang screenshot basi (S1); label `Mode simulasi` di Labs/voice
   (S5); judul alert jangan terpotong di 390px (S4); putuskan segmented
   vs bottom nav sekali (S3) dan tulis di laporan.
5. **Copy & kontras**: kontras teks ≥4.5:1; status + teks/ikon
   (I10); label field selalu terlihat; fokus Tab selalu terlihat
   (jangan `outline:none`); tidak ada emoji sebagai ikon (semua SVG).
   Patuhi `00-MASTER.md` §9 checklist 12 poin.
6. **Verifikasi teknis tetap lulus**: nol jaringan
   (`rg -n "fetch\(|XMLHttpRequest|WebSocket|http://|https://" *.js
   *.html` kosong), `node --check *.js`, keyboard penuh, offline,
   reload state, `python3 scripts/verify_docs.py --fast` PASS.
7. **Laporan akhir wajib**: tabel
   `Screenshot | cocok / menyimpang | alasan`, daftar skip/explainer
   untuk setiap tombol mati (tidak ada), dan tabel pemetaan nomor
   prompt 1–25 → layar `mockup/` (`01…30`)
   (`PROMPT-MOCKUP-NO-API.md:207-217`).

## 10. Selisih screenshot vs ekspektasi yang harus diuji ulang

`PROMPT-MOCKUP-NO-API.md:83-94` (S1–S5) — **tidak boleh dibiarkan
tanpa bukti baru:**

| ID | Selisih | Bukti | Perintah |
|---|---|---|---|
| S1 | `labs-flags.png` bertuliskan “P1 (pendekatan satu-vendor lama)” / “seluruh inferensi wajib pendekatan lama” | vs `index.html:638,838` (sudah provider gateway, ADR-0010) | Screenshot 19:05, kode diubah 20:23. **Ambil ulang** semua screenshot yang memuat teks penyedia. |
| S2 | `voice-recorder.png` menampilkan tombol “Simpan ke antrean” | tombol itu tidak ada di `index.html`/`app.js` (`rg` kosong); ada hanya `voice-rec-open` → `openMedia` | Buktikan tombol ada di kode yang berjalan, atau hapus dari dokumen. |
| S3 | Mobile pakai segmented control 3 peran di atas (`role-switch`) | `00-MASTER.md` §6.2 menetapkan bottom nav ≤5 slot | Putuskan satu: bottom nav atau segmented. Tulis keputusan + alasan di laporan. |
| S4 | `owner-mobile.png` memotong judul alert (“Q4 SDN 05 di bawah…”) | `owner-desktop.png` penuh “Q4 SDN 05 di bawah 35% tiga hari berturut” | Buktikan tidak terpotong di 390px, atau ubah jadi judul pendek + detail (seperti `dapur-mobile.png`). |
| S5 | `labs-flags.png` + `voice-recorder.png` tanpa label `Mode simulasi` | aturan §1: setiap layar hasil wajib label simulasi; `labs-desktop.png` sudah patuh | Tambahkan label, atau catat pengecualian beralasan. |

Aturan pengikat: **satu sumber kebenaran per hal** — token →
`00-MASTER.md`; kontrak UX → `04-UX-SPEC.md`; invarian domain →
`02-DOMAIN-SPEC.md` §5; pola yang sudah diputuskan →
`07-pattern-selection.md`; flag → `FEATURE-FLAGS.md`. Layar 26–29 sudah
ada di `mockup/` sebagai stub SPEC_ONLY (F02/F07/F09 + chip
`OPEN-QUESTION`). Jangan membangunnya ulang menjadi “berfungsi”.
AC-01..AC-09 di `09-engineering-handoff.md` adalah definition of done
yang sudah disepakati; §9 di atas menambah 2 alur (rantai penuh +
reload), bukan menggantikannya.

## 11. Bacaan wajib sebelum menulis mockup (wajib disebut di laporan)

**Bacaan wajib per layar yang disentuh:**

| Layar mockup | Bacaan wajib |
|---|---|
| 01 Audit Q1–Q4 | `01-FITUR-DAN-LAYAR.md` §O01; `specs/SEQUENCES.md` §S08; `04-UX-SPEC.md` A1/A3 |
| 02 Triase sinyal | `01` §O02; `SEQUENCES` §S09–S10; `07` keputusan 2-tap |
| 03 Keputusan menu | `01` §O03; `SEQUENCES` §S12; §S11 (food bank) |
| 04–06 Terima/Hitung/Balikin | `01` §SC01–SC03; §S05–S07; `04-UX-SPEC.md` offline |
| 07 Antrean sinkron | `01` §SC04; `04-UX-SPEC.md` §5 offline; `LIVE-STREAMING.md` histeresis/antrean |
| 08 Pantangan | `01` §SC05; `02-DOMAIN-SPEC.md` I4 |
| 09 QC foto | `01` §D01; `SEQUENCES` §S02/S08; `specs/F01-vision-qc-sentinel.md` |
| 10 Retake | `01` §D02; §S02 (precheck tanpa model) |
| 11 Nota supplier | `01` §D04; `SEQUENCES` §S03 |
| 12 Sidak | `01` §A01; `SEQUENCES` §S15–S16 |
| 13 Verifikasi rantai | `01` §A02; `SEQUENCES` §S01; I8 |
| 14 Alert + eskalasi | `01` §X01; `04-UX-SPEC.md` §5.1; §S13 |
| 15 Onboarding | `01` §SC06 |
| 16–25 Pendaftaran/Rute/Jadwal/Pemberangkatan | §S03–S07; `demo-data.js` |
| 26–29 Stub | F02/F07/F09/F10 spec + `OPEN-QUESTION` terkait (D3/D5; D4 RESOLVED 2026-11-30) |
| 30 Labs & flag | `FEATURE-FLAGS.md` (semua) + §7 prompt ini |

Kalau layar itu tidak dibaca, nyatakan. “Tidak dibaca” = pekerjaan belum
selesai.

## 12. Petunjuk UX yang dikuatkan dari `USER-JOURNEY-AND-UX.md` §7–§8 (arsip)

Bagian §8 wireframe terstruktur memberi **urutan region per layar** yang
wajib diikuti (bukan dekorasi):

| Layar | Urutan region wajib |
|---|---|
| S1 Audit batch Q1–Q4 | Header batch → strip keyakinan `keyakinan 0,82` + `10/10 ompreng` → grid 4 kartu Q1–Q4 (persentase + foto after) → baris anomali berlabel `Tafsiran` → ringkasan sisa + ambang → aksi utama `Tandai Menu Perlu Revisi` (2 tap) |
| S2 Sinyal lapangan | Header jumlah sinyal baru + tenggat ACK → kartu audio (waveform, transkrip, urgensi) → kartu video (thumbnail POV + durasi + batch) → kartu chat (kutipan WhatsApp + nomor tiket) → aksi utama `Konfirmasi Tindak Lanjut` (2 tap → tulis event ACK) |
| S3 Rencana menu | Header dapur + periode → faktor (jarak supplier, musim, tren sisa) → usulan 3 opsi + alasan singkat → panel konteks (status izin + sisa kuota) → aksi utama `Tetapkan Rencana Berikutnya` (2 tap) |
| S4 Capture cepat | Viewfinder (overlay kuadran, auto-fokus) → mode `Foto`/`Suara`/`Video 10 dtk` → konteks otomatis (batch QR, waktu, lokasi; koreksi manual opsional) → kirim (status antrean + jumlah menunggu, 1 tap) |

Ditambah lima prinsip yang menguatkan (bukan mengganti) §0–§5 prompt ini:

1. **Observasi dan kesimpulan dipisah visual.** Kartu bukti berlabel
   `Terlihat` (foto/audio/angka) vs `Tafsiran` (rekomendasi AI). Warna
   dan posisi berbeda, tidak pernah satu baris. (Prinsip #3,
   `USER-JOURNEY-AND-UX.md:28`)
2. **Capture maksimal 3 tap, tanpa form panjang.** Field wajib hanya bukti
   + otomatis (waktu/lokasi/batch dari QR). (Prinsip #5)
3. **Offline adalah keadaan normal, bukan error.** UI tidak pernah
   menampilkan “gagal” untuk sekadar sinyal hilang; antrean lokal +
   idempotency key. (Prinsip #6, §4.5)
4. **Foto buram tetap diterima sebagai bukti lemah** dengan
   `Perlu verifikasi`, bukan ditolak — setiap foto juga punya
   tombol retry otomatis (bukan manual). (Prinsip #4, §4.1)
5. **Satu layar = satu keputusan.** Tidak ada “dashboard AI” yang
   menampung 5 pekerjaan. (Prinsip #1)

> Keempat wireframe S1–S4 di atas adalah **pola urutan** — isi
> per-region ikut AC di §4 dan AC di `01-FITUR-DAN-LAYAR.md`
> (persentase, confidence, label advisory), bukan angka lama
> `keyakinan 0,82` tanpa catatan.

## 13. Buku jari terbatas yang harus dibaca sebelum memutuskan untuk mockup

(user tanya “dan contohnya kan?” — ada enam temuan yang lama disebut
 tapi tidak pernah diperbaiki. Semua masih terbuka):

| # | Temuan | Status | Instruksi |
|---|---|---|---|
| T1 | Screenshot Labs/voice basi (S1/S2/S5, §10) | terbuka, sejak `PROMPT-MOCKUP-NO-API.md` | wajib diuji ulang paket S1–S5 sebelum serah |
| T2 | Judul alert terpotong di 390px (S4) | terbuka | buktikan tidak terpotong atau rename judul |
| T3 | Segmented vs bottom nav (S3) | belum diputuskan | tulis keputusan + alasan di laporan |
| T4 | Screen-01 bukan layar audit (D5) | sudah ada kartu kuadran tapi **A3 belum** | luruskan urutan region §12; jangan jadikan peta navigasi |
| T5 | Pesan Open Question harus sebagai label, bukan angka | sudah ada di `01` | label `OPEN-QUESTION (D<n>)` bukan angka final |
| T6 | Tidak ada layar yang menyebut siapa yang mengirim ke siapa | teridentifikasi di mindmap | petakan di laporan: nomor prompt → layar mockup (1–25 → 01–30) |

> Catatan eksplisit per instruksi user: bila ada temuan yang tidak
> diselesaikan, tulis `OPEN-QUESTION` + dampak di laporan; jangan
> menyembunyikan walau hanya untuk melengkapi prompt.

## 14. 26 alur di `SEQUENCES.md` — apa yang diklik di mockup (S01–S26)

**Sumber:** `docs/specs/SEQUENCES.md:1-732` (26 alur, status vs kode).
Baca penuh sebelum menyentuh layar apapun — ini adalah **kontrak
perilaku**, bukan ilustrasi. Tanda `→` berarti event itu wajib ditulis
ke audit; tanda ⚠️ adalah catatan yang wajib muncul di copy UI.

| # | Alur | Status | Yang diklik / terlihat di mockup |
|---|---|---|---|
| S01 | Ledger append + hash chain | PARTIAL | layar 13: tombol `Verifikasi ulang`; utuh → `Rantai utuh`; putus → `terputus di baris <id>`; ⚠️ copy “mendeteksi, bukan tamper-proof” (I8). |
| S02 | Capture zero-friction + gate | **BUILD** | layar 09: precheck dulu; blur/gelap → `retake` tanpa model; ⚠️ tanpa evidence tidak boleh `auto` (I2). |
| S03 | Terima bahan → gudang 3 zona | FAKE | layar 11/19: zona basah/dingin/ruang; FEFO; ⚠️ demo = simulasi. |
| S04 | Batch cooking SOP + packaging | PARTIAL | layar 11/19: checklist langkah; blokir lanjut bila wajib terlewat; ⚠️ tanpa SOP tracker belum ada. |
| S05 | Antar makanan (fase 1) | FAKE | layar 20: urutan sekolah + jam; foto muat; tap di gerbang; event `tiba`. |
| S06 | Jemput ompreng (fase 2) | FAKE | layar 06: hitung kembali; selisih → event + laporan rusak; foto bongkar. |
| S07 | Serah terima + TTD digital | FAKE | layar 04: satpam cek jadwal; guru TTD; bukti serah terima. |
| S08 | QC Q1–Q4 before/after | **BUILD** | layar 01: pasangan foto per kuadran; <10 sampel / blur → `perlu verifikasi manual`; ⚠️ “Sisa bukan bukti selera siswa” (I1). |
| S09 | Triase voice note | PARTIAL | layar 02/10: STT `<model STT terdaftar>`; urgensi; kata kunci gejala berat → eskalasi; ⚠️ tanya “#siswa berapa?” vs sinyal. |
| S10 | Action-to-Ack tiket | PARTIAL | layar 02: tiket wajib ACK; tenggat tercatat; lewat tenggat → eskalasi hidden ke Owner. |
| S11 | Pengalihan sisa ke Food Bank | CUT | layar 22: jangan klaim “layak donasi”; ⚠️ “Sisa piring bukan otomatis layak donasi” (I5). |
| S12 | Re-optimasi menu (jarak + musim) | PARTIAL | layar 03/21: 3 usulan + alasan; ⚠️ “Bukti belum cukup bila sampel sedikit”. |
| S13 | Alert keracunan → portal medis → trace | FAKE | layar 14: klaster → peringatan dini + jumlah terpapar + konfirmasi IGD; **jangan tulis “keracunan”** di copy (I1); portal = seed/tanpa identitas siswa. |
| S14 | Pencairan supplier UMKM | FAKE | layar 25/backup: cek insiden aktif; tahan isu bila ada temuan; ⚠️ uang hanya simulasi. |
| S15 | Auto-scheduling sidak PNS | FAKE | layar 12: pilih kitchen berbobot risiko; sidak mendadak; temuan berat → perbaikan bertenggat. |
| S16 | Siklus izin lokasi | FAKE | layar 12: status izin terlihat; ⚠️ pencabutan butuh konfirmasi Kepdinas. |
| S17 | Kitchen Cup bulanan | CUT | layar 30 toggle: “Tidak membantu keputusan harian owner” (Labs). |
| S18 | Opt-out + realokasi porsi | CUT | layar 30 toggle: alokasi sebelum batas; ⚠️ lewat batas → ditolak. |
| S19 | Metering kuota analisis | FAKE | layar 29/backup: cek sisa kuota; kuota habis → kartu upgrade; ⚠️ jangan tampilkan angka menakutkan. |
| S20 | Fraud price-to-portion | CUT | layar 30: ⚠️ “Foto bukan bukti fraud tanpa faktur” (I1). |
| S21 | Laporan harian ke orang tua | CUT | tidak ada layar; filter alergi/halal bila dibuka. |
| S22 | Sampling 100 foto/tingkat | CUT | jangan klaim sampling massal. |
| S23 | Mode swasta checklist | CUT | tidak diklik di mockup inti; pola checklist harian saja. |
| S24 | Subsidi silang 3T | FAKE | layar 19: kuota porsi terlihat per sekolah. |
| S25 | Agen AI percepat perizinan | CUT | ⚠️ “Agen mengusulkan, manusia memutuskan” (I3). |
| S26 | Live pantau dapur T1 adaptif | SPEC_ONLY | layar 30/D05: frame `monitoring_only`; ⚠️ I11 (golden 6/15 → verdict tetap dilarang). |

**Dampak ke mockup:** setiap layar 01–30 yang disentuh harus mampu
menjawab: (1) alur S mana yang ditampilkan; (2) event apa yang ditulis
ke audit bila tombol diklik; (3) catatan ⚠️ apa yang tersimpan di copy.

## 15. Perjalanan 11 aktor + 13 layar M01–M25 + CCTV (dari arsip)

**Sumber:** `docs/archive/USER-JOURNEY-AND-UX.md:1-577` dan
`USER-JOURNEY-MOBILE-CCTV.md:1-591`. Arsip ini ditulis saat provider
masih pendekatan lama — **jangan kutip angka/model/harga lama** sebagai kebenaran
baru (kini provider gateway, ADR-0010). Yang dipakai di mockup adalah **struktur
journey, nama layar, dan literal teks yang wajib tampil**.

### 15.1 Tujuh keputusan UX mengikat (dari `USER-JOURNEY-AND-UX.md:24-32`)

1. **Satu layar = satu keputusan.** Tidak ada “dashboard AI”.
2. **Hanya Kitchen Owner yang punya layar interaktif penuh.** 10 aktor
   lain muncul sebagai bukti masuk / penerima tindak lanjut.
3. **Observasi dan kesimpulan dipisah visual.** `Terlihat` vs `Tafsiran`;
   warna dan posisi berbeda, tidak pernah satu baris.
4. **Confidence selalu terlihat, fallback selalu mungkin.** Buram tetap
   diterima sebagai bukti lemah + “Perlu verifikasi”.
5. **Capture maksimal 3 tap, tanpa form panjang.** Field wajib hanya bukti
   + otomatis (waktu, lokasi, batch dari QR).
6. **Offline keadaan normal, bukan error.** Antrean lokal + idempotency
   key; UI tidak pernah “gagal” karena sinyal hilang.
7. **Semua aksi berdampak butuh konfirmasi 2-tap** (P4): tap pertama
   memilih, tap kedua mengonfirmasi + konsekuensi tertulis.

### 15.2 Matriks aktor × modalitas (sumber `USER-JOURNEY-AND-UX.md:36-65`)

| Aktor | Foto | Video | Audio | Live | Chat | Offline | Analisis | Status |
|---|---|---|---|---|---|---|---|---|
| Kitchen Owner / Yayasan | ● | ● | ● | ○ | ● | ○ | ● | LIVE/PARTIAL |
| Chef / Staf Dapur | ● | ● | ○ | ● | ○ | ● | ○ | CUT |
| Supplier UMKM | ● | – | ○ | – | ● | ● | ○ | CUT |
| Dispatcher | ● | ○ | ○ | ○ | ● | ● | – | CUT |
| Siswa | ● | – | ○ | – | ● | ● | ● | CUT |
| Guru / Staf Katering | ● | ○ | ● | – | ● | ● | ● | CUT |
| Kepsek & Satpam | ○ | – | – | ● | ● | ○ | – | CUT |
| Orang Tua | – | – | ○ | – | ● | ● | ○ | CUT |
| PNS Inspektur & Kepdinas | ● | ● | ● | ● | ● | ○ | ● | SEED |
| Tenaga Medis / RS | – | ○ | – | – | ● | ○ | ● | SEED |
| Platform Admin | – | – | ○ | – | ○ | – | ● | SEED |

Layar Owner (S1–S3) adalah satu-satunya yang interaktif penuh; aktor
lain hanya evidence card / penerima tindak lanjut. Role-switcher di
sidebar (`role-switch` di inspiration) wajib memberi pita
`Mode simulasi — data contoh` yang tidak bisa dihilangkan pada peran
non-Owner.

### 15.3 Journey per aktor — apa yang terlihat (ringkas, `USER-JOURNEY-AND-UX.md:70-272`)

- **Kitchen Owner (LIVE):** 3 kartu tugas → foto before-after per
  kuadran → confidence/sampel → transkrip/klip → keputusan menu
  (jarak supplier, musim) → 2-tap. Tidak pernah melihat: identitas
  siswa, harga supplier lain, data medis mentah.
- **Chef/Staf Dapur (CUT):** QR batch → 6 langkah SOP → tandai langkah →
  klip 10 detik → unggah bukti rasa → serahkan. Tangan basah:
  kontrol ≥56px, tanpa dropdown; klip auto-stop 10 detik.
- **Supplier UMKM (CUT):** PO via chat → antar + QR → tunggu timbang
  (status `diterima / ditimbang / diverifikasi` 3 titik, bukan spinner)
  → cair. Titik gesek utama: menunggu penimbangan tanpa informasi.
- **Dispatcher (CUT):** dua fase, dua tombol, tanpa formulir. Antar:
  4 sekolah berurutan → foto muat → 1 tap di gerbang. Jemput: hitung
  ompreng → foto bongkar → tandai hilang. Skor terendah di “tunggu TTD”
  dan “hitung ompreng” — sengaja 1 tap + kamera.
- **Siswa (CUT):** 2 kontrol saja: tombol kamera besar + 3 emoji rasa;
  foto massal (target 100/tingkat). Tanpa login per anak (QR kelas).
- **Guru/Katering (CUT):** cek jumlah → TTD digital → foto 10 ompreng
  acak → tandai mencurigakan → tiket keluhan → pantau ACK.
- **Kepsek & Satpam (CUT):** satpam satu daftar + satu tombol;
  jadwal + 1 tap izin masuk; identifikasi jumlah; kepsek terima alert
  darurat → hubungi dinas.
- **Orang Tua (CUT):** ringkasan harian via chat → riwayat + tren →
  alergi/halal → opt-out → lapor keracunan (tombol darurat terlihat
  menakutkan, tetap 2-tap).
- **PNS/Kepdinas (SEED):** tugas sidak mendadak → riwayat + skor risiko →
  POV inspeksi → 5 temuan + foto → kirim ke dinas → status izin.
- **Medis/RS (SEED):** alert (batch + jumlah terpapar) → komposisi +
  alergi → siaga IGD → konfirmasi kesiapan. **Tanpa** identitas siswa;
  hanya jumlah/gejala/batch/waktu.
- **Platform Admin (SEED):** metering per owner → paket Free/Pro/Max →
  rekomendasi per dapur → laporan bulanan.

### 15.4 UX per modalitas (detail kunci layar, `USER-JOURNEY-AND-UX.md:299-457`)

**Foto (LIVE):** capture → panduan kuadran → kompres maks 1024 px (buang
EXIF) → gelap/blur → tetap simpan sebagai bukti lemah + “Perlu
verifikasi” → verdict. Overlay 4 kuadran 2 detik lalu hilang;
pairing before/after otomatis by batch+urutan; penghitung
`x/10 ompreng` / `x/100 foto`; lokasi GPS aplikasi. Nilai: 1024px,
8MB, jpg/jpeg/png/heic.

**Video (PARTIAL, store-and-forward):** 10–15 dtk auto-stop, 480p,
unggah setelah selesai background + resumable, thumbnail + pemutar
inline (bukan halaman terpisah). Live penuh sengaja tidak dipakai.

**Audio (PARTIAL):** maks 120 dtk, ogg/wav/m4a; setelah rekam tampil
transkrip **sebelum** dikirim, bisa diedit 1 tap; urgensi dari
`m3_triage.py` (`rendah/sedang/darurat`); gagal STT → kirim audio +
`transkrip menyusul`; suara tidak diputar otomatis (hanya setelah tap).

**Live (SEED, konteks):** grid 2×2 snapshot 2 detik (bukan stream RTSP);
tiada RTSP → snapshot terakhir + jam. Badge `LIVE` hanya bila frame
<10 detik; selebihnya `TERAKHIR`. **Live tidak pernah memicu keputusan
otomatis**; mati → snapshot terakhir, bukan layar hitam. Demo = klip
`assets/2-video-animasi-cctv-dapur-kitchen/` yang di-loop + label
`sumber: rekaman contoh` — jangan klaim kamera fisik.

**Konektivitas (tiga keadaan + antrean):** Online (tanpa banner) →
Lemah (`Sinyal lemah — bukti dikirim bertahap`, thumbnail dulu) →
Offline (`Offline — 3 bukti menunggu`, simpan lokal + idempotency) →
Sinkron (banner biru + progres %) → Konflik (`Bukti sudah pernah
terkirim`). **Tidak ada tombol “coba lagi” manual** untuk unggahan —
hanya `Lihat antrean`. Idempotency key =
`batch_id + jenis_bukti + hash_gambar`.

**Chat WhatsApp (SEED):** masuk WhatsApp Cloud API; verifikasi
`X-Hub-Signature-256` + anti-replay; balasan otomatis maks 1 per tiket
(nomor tiket + tenggat ACK); thread internal hanya untuk Action-to-Ack;
fallback form 3 field di PWA; isi chat **tidak pernah** tampil penuh di
layar Medis.

**Analisis online (job):** Antre (`Menunggu — 2 di depan`) → Berjalan
(progress indeterminate `Menganalisis 10 ompreng`) → Selesai
(`Selesai · keyakinan 0,82`) → PerluVerifikasi (`Perlu verifikasi ·
bukti kurang`) → Gagal (`Gagal sementara — dicoba lagi`) → Kuota habis
(`Kuota analisis habis (4/4)`, kartu upgrade). Satu foto <2 detik
sinkron; 100 foto jadi job. Kuota `terpakai/total`, bukan angka sisa
yang menakutkan.

### 15.5 Inventaris layar S1–S12 + pelajaran keadaan (§6–§7)

Layar: S1 Audit Q1–Q4, S2 Sinyal, S3 Rencana, S4 Capture, S5 Batch SOP,
S6 Dispatcher 2 fase, S7 Gerbang, S8 Serah+TTD, S9 Portal ortu,
S10 Sidak PNS, S11 Portal medis, S12 Metering.

Keadaan wajib per layar: kosong (alasan + 1 aksi, bukan ilustrasi),
memuat (skeleton 3 baris, bukan spinner penuh), confidence rendah
(badge + alasan + verifikasi, bukan sembunyikan angka), offline
(banner + jumlah antrean, bukan toast “gagal”), error model
(`Perlu verifikasi` + retry otomatis, bukan layar kosong), simulasi
(pita `Mode simulasi`), destruktif (2 tap + konsekuensi tertulis).

Batasan lapangan: sinar matahari (4,5:1, teks ≥16px), tangan basah
(56px, tanpa swipe-wajib), satu tangan (aksi utama di 40% bawah),
sinyal buruk (tanpa font/ikon eksternal, aset <200KB), buta warna
(ikon + teks), perangkat lama (tanpa WebGL; kamera via
`<input capture>`), bahasa label id-ID tanpa istilah teknis
(`confidence` → `keyakinan` di teks pengguna; angka/teknis tetap boleh).

### 15.6 Journey M01–M25 + CCTV CAM-01–08 (dari `USER-JOURNEY-MOBILE-CCTV.md`)

**Peta fase 5:** F1 Persiapan Shift → F2 Absen & Briefing → F3 Bukti &
Sampling → F4 Pelaporan & Distribusi → F5 Tutup Shift & Review.
Urutan F2 memakai `M01 Verifikasi wajah absen` dan
`M02 Checklist 8 poin higiene`; F3 memakai M03–M07; F4 memakai M08–M11;
F5 memakai M12–M13 (+F07 back-office dinas).

| Layar | Wajib tampil | Gate |
|---|---|---|
| **M01** Masuk & Absen | `Absen Dapur`/`SPPG-001`/`Posisikan wajah di tengah bingkai`/`Liveness: kedipkan mata lalu lirik kiri-kanan`/`Verifikasi Wajah`/`Absen Manual`/`Menunggu verifikasi`/`Terverifikasi pukul 07:15`; ⚠️ **Face wajib ditolak** sekarang (ADR-0007): ganti dengan passkey perangkat; jangan bangun M01 wajah di mockup. | Fallback: `Absen manual memerlukan verifikasi supervisor.`; D17/D18 terbuka. |
| **M02** Checklist Higiene | `Briefing Shift` + 8 poin (Cuci tangan 6 langkah … Lantai dan drainase bersih); status `Belum`/`Selesai`; tombol `Mulai Bukti Foto`. | Checklist mengunci tahap. |
| **M03** Bukti Higiene (F01) | `PASS` + skor 3 dimensi (`porsi/higiene/kesegaran`) + maks 3 temuan (`Maksimal 3 temuan ditampilkan.`); `Idempotency key abc-1`; `Format jpeg\|png\|heic Maks 8 MB p95 < 20 detik`; retensi `Nama siswa tidak disimpan. Retensi foto 30 hari lalu dihapus otomatis.`; panel 2-tap. | **2-tap** (Supervisor lalu Kolega). |
| **M04** Box Tertutup | Field: nama bahan, batch, produksi, kadaluwarsa; checkbox `Segel utuh`/`Label terbaca`/`Suhu penyimpanan sesuai`; `Simpan Bukti Tertutup`; retensi 30 hari. | Checklist wajib. |
| **M05** Box Dibuka | Bobot sebelum/sesudah; `Tidak ada kontaminasi`/`Warna dan bau normal`/`Tidak ada kerusakan kemasan`; `Kirim Bukti`; panel 2-tap. | **2-tap**. |
| **M06** Sampling Hasil | `Waktu sampling`/`Suhu (C)`/`Porsi`/`Lokasi sampling`/`Metode`; badge `PASS`/`WARN`. | **2-tap**; D19. |
| **M07** Sampling Rasa | Skala 1–5 (`1 Tidak enak` … `5 Sangat enak`); `Nama sampel`/`Catatan rasa`/`Bahan utama`; advisory verbatim; `retry 2x backoff 2/6 dtk`. | **2-tap**; D20. |
| **M08** Log Suara (F03) | `Rekam`/`Unggah audio`/`Audio (ogg/wav/m4a)`/`Maks 120 detik dan 8 MB`; hasil `Log terstruktur` (`suhu_c 62`, `porsi 412`, `menu nasi ayam`); `Konfirmasi suara` (`Tercatat: sup 62 derajat, 412 porsi.`); eskalasi kesehatan (`severity 4`, `suspek keracunan`, gejala). | 120 dtk/8MB. |
| **M09** Rantai Dingin (F06) | `device S-001`/`suhu_c 10.2`/`dingin batas 8C`/`hangat batas 60C`; `Pelanggaran bertahan >= 15 menit`/`HIGH`/`recovered`; PoD: `GPS`/`Geofence 100 meter`/`delivered:true`/`needs_review:true`; `X-Signature: sha256=...`/`anti-replay 300 detik`; alert `<= 2 menit`, `recovered <= 5 menit`. | Geofence + HMAC. |
| **M10** Referensi (F02/F04/F05) | `Tanya Dokumen`; `Tidak ditemukan di dokumen yang tersedia.`; badge `no_evidence`; sitasi `SOP Higiene Dapur v3 - hal. 12`; `harga_melebihi_kontrak`/`422 not_an_invoice`; `Menu 10 Hari`/`550-650 kkal`/`Protein min 20 g`/`Alergi: kacang`; advisory. | Sitasi wajib; D4 RESOLVED. |
| **M11** Aduan Sekolah (F08) | `sekolah_id SDN-5`; kategori (`kualitas/porsi/keterlambatan/kesehatan/alergi/lainnya`); `severity 1..4`; `OUTBREAK_SUSPECTED` bila `3 aduan kesehatan gejala sama di 1 sekolah dalam 24 jam`; saran air putih + `Nomor kontak SPPG: 0812-1000-2000`; alert klaster `<= 10 menit`; `p95 < 15 detik`. | Klaster. |
| **M12** Pelatihan (F09) | `Cuci Tangan 6 Langkah`; `202 job_id`/`status done <= 15 menit`; `Video <= 60 detik`/`Resolusi >= 720p`/`Subtitle SRT +/- 0,5 detik`/`Audio 120-180 detik`; `Kuis modul`; pilih `A/B/C/D`; `Skor kuis 0..3`. | 3 soal; D15. |
| **M13** Antrean (F10/P6) | `Antrean Offline`/`Menunggu sinkron`/`Menunggu review manual`/`Gagal`/`Sinkron`; `retry 2x backoff 2/6 dtk`; `cache_hit_ratio 0,87`/`fallback_count 4`/`inference_calls 312`; `Bukti tetap tersimpan lokal sampai terkirim.` | Retry 2× → review manual. |
| **M14** Lapor Sesudah Makan | Pemilih makanan (`Nasi ayam kecap`/`Sup ayam`/`Mie goreng`); `Tidak ada nama yang disimpan. Kode sekolah dan kode batch saja.`; gejala; tingkat `Keluhan ringan`/`Keluhan berat`; `Kirim Laporan`. | D25. |
| **M15** Lapor 1 Jam + ALERT | Tombol merah `ALERT KERACUNAN`; `Jika ada muntah berulang… tekan ALERT`; `Hubungi 119 bila anak tidak bisa sadar.`; `Tidak ada CCTV di area sekolah.` | D26. |
| **M16** Tindakan Dapur | Banner `ALERT KERACUNAN DITERIMA`/`severity 4`/`OUTBREAK_SUSPECTED`/`3 laporan gejala sama di 1 sekolah dalam 24 jam`; jejak batch `Menu F05 → Foto QC F01 → Faktur F04 → Pengiriman F06 → Log sensor → CCTV CAM-02/04/05`; **9 langkah** (Tahan batch ≤10m / Alihkan ≤30m / Kompensasi ≤24j / Simpan bukti 30 hari / Isolasi+cuci ≤30m / Verifikasi rantai dingin / Eskalasi webhook / Karantina ≤60m / Laporan insiden ≤24j) + ack 2-tap. | 2-tap; D24. ⚠️ copy “keracunan” di banner adalah alarm, bukan vonis (I1). |
| **M17** Pengalihan Beban | Kandidat `SPPG-007 (320 porsi)`/`SPPG-012 (150 porsi - tidak memenuhi)`; `Kapasitas terpilih: SPPG-007`/`Sisa kapasitas setelah alokasi: 140 porsi`; `Manifest transfer wajib: batch asal, batch baru, porsi, kendaraan, waktu`; `Kom­pensasi takeover per porsi`; `Dapur pengganti wajib CCTV aktif` + `2-tap untuk setiap batch`. | Kapasitas memadai; D27. |
| **M18** Di Bawah Pengawasan | `Status: Pengawasan`; `Audit harian 100 persen`; `Kapasitas kuota dikurangi 50 persen`; `Tidak boleh menambah penerima baru`; `Bukti 2-tap wajib`; `Rekaman CCTV tidak boleh dimatikan`; timeline Hari 1/3/7. | Kriteria pemulihan; D28. |
| **M19** Jemput Bahan | Muatan `Beras - 25 kg`/`Ayam - 40 kg`/`Minyak goreng - 12 liter`/dst.; `Kode batch`/`Nomor surat jalan`/`Nomor kendaraan`/`Suhu box saat muat`; `Muat Selesai`; dokumen wajib sebelum berangkat. | Segel + label. |
| **M20** Antar + Dokumen + Approval | Status dokumen `Belum diunggah`/`Terunggah`/`Diverifikasi` (`Surat jalan`/`Nota supplier`/`Dokumen batch`/`Foto box`); video bukti (maks 60 detik; D29); `Tanda tangan digital pengantar/penerima`; `Persetujuan 4 langkah` (`Pemuat → Supervisor Dapur → Dispatcher → Penerima sekolah`); `Tanpa 4 persetujuan, barang tidak dianggap diterima.` | 4 persetujuan. |
| **M21** Penerimaan + Fraud | Surat jalan 180 vs diterima 160 → `Selisih: 20 porsi`; status `COCOK`/`TIDAK SESUAI`/`POTENSI KECURANGAN`; **6 sinyal** (selisih porsi / segel tercabut / GPS >100 m / waktu tak wajar / berat tak wajar / foto tak terbaca) → keputusan (`Terima seluruhnya`/`Terima sebagian`/`Tolak penerimaan`/`Kembalikan batch`); `Cek manual wajib oleh supervisor`; advisory; `retry 2x backoff 2/6 dtk`. | Cek supervisor; D30. |
| **M22** Skor Kru | `Deteksi kepadatan kitchen`; aktivitas (`Memasak`/`Menyiapkan bahan`/`Membersihkan`/`Menganggur`/`Menunggu persetujuan`); `Kode kru` (atribusi lewat jadwal, bukan wajah); `Tidak ada pengenalan identitas dari rekaman CCTV.`; `Posisi video dan jam kerja dapat dikoreksi`; banding; advisory. | D32/D33. |
| **M23** Kompensasi Kru | `Kompensasi = tarif dasar per jam x jam kerja terverifikasi x bobot kepatuhan`; tabel (`Kode kru`/`Jam terverifikasi`/`Skor kepatuhan`/`Bobot`/`Kompensasi`); `Data aktivitas diverifikasi manual sebelum hitungan dibayar.` | D31. |
| **M24** Tindakan Disiplin | 4 tingkat (`Peringatan tertulis` → `Pemutusan hubungan kerja`); `Hak menjawab sebelum keputusan`; review HR; `Pemutusan hanya setelah review.` | D34. |
| **M25** Cek Kualitas Stok | `Mode: Pratinjau langsung` / `Mode: Video analisis`; `Ambil sampel dari batch`; `Standar mutu tomat` (seragam merah, matang, grade, tanpa cacat); `Kualitas baik/sedang/Tidak layak`; overlay di pratinjau; `Tidak ada analisis biometrik pada video stok.` | D35/D36. |

**Aturan CCTV yang dirender (wajib di layar CCTV/Dapur 3D):**
`CAM-02 | 2026-11-17 07:42 | SPPG-001` overlay; `Tidak merekam wajah
siswa (P4).`; `Area sekolah diberi privacy mask.`; `CCTV adalah bukti
pendukung. Bukti sah tetap foto aplikasi + 2 tap.`; `Tidak ada analisis
biometrik pada rekaman CCTV.`; `Rekaman tanpa audio.`

**Koeksistensi dengan mockup saat ini:** dari semua M01–M25, yang sudah
ada di `mockup/` adalah M03 (layar 09), M08 (dialog perekam), M09
(rantai dingin banner), M13 (layar 07), M16 (layar 14 stepper),
M19–M20 (layar 20), M21 (layar 04 selisih), M22–M25 (kartu Labs
`cctv_analytics`/`medical_portal`). M01 (wajah), M14–M15, M17–M18,
M24 tidak ada di mockup — **jangan** menambahkannya tanpa spec/AC baru
dan tanpa memindahkan flag Labs.

## 16. Dampak ke §4: layar mockup 01–30 yang disentuh §14–§15

| Layar mockup | S | M/CAM | Bacaan wajib |
|---|---|---|---|
| 01 | S08, S12 | M03, M06 | wire S1 `USER-JOURNEY` §8; `SEQUENCES` S08 |
| 02 | S09, S10 | M08 | wire S2; `SEQUENCES` S09–S10 |
| 03 | S12, S11 | M10, M25 | wire S3; `SEQUENCES` S12 |
| 04–06 | S05–S07 | M19, M21 | Fase antar/jemput dispatcher |
| 07 | S01, S26 | M13, M25 | `LIVE-STREAMING.md` histeresis/antrean |
| 08 | — | — | I4 (tanpa nama/wajah) |
| 09 | S02, S08 | M03, M07 | P1 wajib lewat provider gateway terdaftar |
| 10 | S09 | M08 | transkrip sebelum kirim |
| 11 | S03–S04 | M05, M10 | OCR simulasi; FO regress |
| 12 | S15–S16 | M12 | stratifikasi |
| 13 | S01 | — | I8 (`mendeteksi`, bukan `tamper-proof`) |
| 14 | S13 | M16 | I1 (jangan tulis “keracunan”) |
| 15 | — | M01 (ditolak) | KTP-K2 dilarang; foto lok saja |
| 16–25 | S03–S07, S14, S24 | M19–M20 | 2-tap; manifest; kompensasi |
| 26–29 | — | — | D3/D5 (D4 RESOLVED); tiru `OPEN-QUESTION` |
| 30 | semua | M22–M25, CAM-01–08 | `FEATURE-FLAGS.md` + §7 prompt ini; CCTV pendukung bukan bukti sah |

> Semua layar ini tidak boleh membangun “versi baru” dari pola yang
> sudah diputuskan di `07-pattern-selection.md`. Bila menyimpang, catat
> di laporan (§9 butir 7) — *“tidak lihat” bukan alasan.*
