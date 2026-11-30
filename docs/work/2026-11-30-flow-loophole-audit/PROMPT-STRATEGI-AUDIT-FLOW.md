# Strategi Prompt Audit Flow — 3 Opsi (1 Komprehensif, 2 Privasi, 3 Unhappy Paths)

Tanggal: 2026-11-30 · Folder unik: `docs/work/2026-11-30-flow-loophole-audit/`
Konteks: 7 app `frontend/{dapur,sekolah,sopir,owner,admin,medis,public}/src/App.tsx` — alur pengguna berikut menjadi bahan audit sekelas Google (dead-end, perilaku tidak sabar, recovery, gangguan eksternal, celah aturan bisnis). Prompt non-teknis ini untuk audit logika alur/produk, sebelum masuk ketahanan teknis.

---

## 1. Prompt untuk Audit Logika Bisnis & Alur Pengguna (Komprehensif)

Gunakan prompt ini ketika ingin memeriksa urutan layar, aturan bisnis, atau dokumen user journey.

> **Salin Prompt Ini:**
> "Bertindaklah sebagai Principal Product Manager dan Lead UX Architect. Saya akan memberikan penjelasan mengenai alur fitur (*user flow*) dari aplikasi kami. Tugas Anda mencari 'lubang *flow*' (celah logika bisnis, jalan buntu, dan skenario tak terduga) dengan standar kualitas setara produk Google.
>
> Tolong analisis secara mendalam dan temukan potensi masalah pada area berikut:
> 1. **Kondisi Membingungkan & Jalan Buntu (*Dead-End States*):** Apakah ada kondisi di mana pengguna masuk ke halaman yang kosong, membingungkan, atau tidak tahu harus melakukan apa selanjutnya (misalnya: pencarian tidak ditemukan, data belum ada, atau fitur terkunci tanpa penjelasan)?
> 2. **Perilaku Pengguna yang Tidak Sabar:** Apa yang terjadi pada alur ini jika pengguna menekan tombol berkali-kali dengan cepat, menekan tombol 'Kembali' (*Back*), atau menutup aplikasi saat proses sedang berlangsung?
> 3. **Kegagalan & Pemulihan (*Recovery Flow*):** Jika proses gagal di tengah jalan (misalnya pembayaran gagal atau gagal menyimpan data), bagaimana tampilan memberi tahu pengguna? Apakah pengguna harus mengulang pengisian dari nol, atau progres mereka tersimpan?
> 4. **Gangguan Eksternal:** Apa yang terjadi pada alur pengguna jika tiba-tiba koneksi internet terputus di tengah jalan, atau jika mereka meninggalkan halaman tersebut selama berjam-jam lalu kembali lagi?
> 5. **Celah Aturan Bisnis (*Loopholes*):** Apakah ada celah di mana pengguna yang cerdik bisa mengakali alur ini (misalnya: melewati langkah wajib, mendapatkan promo dua kali, atau mengubah pesanan setelah dikunci)?
>
> Untuk setiap celah yang ditemukan, berikan:
> - **Skenario Kejadian:** Cerita singkat bagaimana pengguna bisa terjebak dalam masalah tersebut.
> - **Dampak Bisnis/Pengguna:** Seberapa buruk dampaknya terhadap kepuasan pengguna atau kerugian bisnis.
> - **Solusi Alur (UX/Produk):** Rekomendasi bagaimana seharusnya sistem merespons atau mengarahkan pengguna."

Keluaran audit ini sudah ada di `LOPHOLE-AUDIT.md` folder ini (§1–5, masing-masing Skenario/Dampak/Solusi).

---

## 2. Prompt Khusus Audit Alur Akses, Privasi & Akun Pengguna

Gunakan prompt ini untuk memeriksa logika pendaftaran, *login*, pembagian hak akses (Admin vs Pengguna Biasa), dan keamanan privasi dari sisi alur produk.

> **Salin Prompt Ini:**
> "Bertindaklah sebagai Product Trust & Safety Specialist. Saya ingin Anda mengaudit alur akses akun, privasi, dan batasan pengguna pada fitur berikut. Analisis dengan standar produk kelas dunia:
>
> 1. **Celah Akses Halaman Pribadi:** Apakah ada kemungkinan pengguna yang belum *login* (atau pengguna biasa yang bukan Admin) bisa melihat halaman rahasia jika mereka mendapatkan tautan (*link*) langsung dari orang lain? Bagaimana seharusnya halaman merespons?
> 2. **Sesi Habis di Tengah Jalan:** Apa yang terjadi jika pengguna sedang mengisi formulir yang sangat panjang, lalu masa aktif *login* mereka habis? Apakah data yang sudah mereka ketik akan hilang begitu saja saat mereka diminta *login* ulang?
> 3. **Privasi pada Perangkat Bersama:** Jika Pengguna A melakukan *logout*, lalu Pengguna B *login* di perangkat yang sama, apakah ada risiko data Pengguna A (seperti riwayat pencarian, isi keranjang, atau draf) masih terlihat oleh Pengguna B?
> 4. **Perubahan Hak Akses Mendadak:** Apa yang terjadi jika seorang anggota tim sedang membuka halaman proyek, dan tepat pada detik itu juga Admin menghapus dia dari tim tersebut? Apa yang akan terjadi di layar pengguna tersebut?
>
> Berikan daftar temuan berdasarkan tingkat bahayanya terhadap privasi dan kenyamanan pengguna, beserta saran perbaikan alurnya."

Hasil audit privasi untuk dapur (PIN client-only, klaim P4 lebih tinggi dari kemampuan) sudah di `LOPHOLE-AUDIT.md` §5.4.

---

## 3. Prompt untuk Menguji Ketahanan Alur (*Unhappy Paths*)

Gunakan prompt ini ketika baru memiliki ide fitur atau desain kasar (seperti di Figma) dan ingin menguji seberapa kuat alur menghadapi perilaku pengguna di dunia nyata.

> **Salin Prompt Ini:**
> "Bertindaklah sebagai Senior UX Researcher yang sangat kritis. Berikut adalah urutan alur penggunaan untuk fitur [Sebutkan Nama Fitur, misal: Checkout Pembayaran / Pendaftaran Member]:
>
> [Jelaskan urutan langkah pengguna dari awal sampai akhir di sini]
>
> Tugas Anda mencari skenario terburuk (*Unhappy Paths*) yang sering terlupakan pembuat produk, termasuk:
> - Pengguna bolak-balik menggunakan tombol *Back* dan *Next* di tengah proses yang memiliki banyak tahapan.
> - Pengguna membuka dan menjalankan proses yang sama persis di dua layar/perangkat yang berbeda secara bersamaan (misal: HP dan laptop sekaligus).
> - Kondisi berubah di detik terakhir (misal: barang tiba-tiba habis atau kuota promo penuh tepat saat pengguna berada di halaman terakhir sebelum menekan tombol 'Bayar').
> - Keberhasilan separuh jalan (misal: Tahap 1 berhasil disimpan, tapi Tahap 2 gagal karena sistem sibuk; apa yang dilihat pengguna jika mereka membuka ulang aplikasi?).
>
> Buatlah daftar skenario masalah tersebut dan berikan rekomendasi bagaimana produk harus memandu pengguna keluar dari masalah tersebut dengan tenang dan jelas."

Hasil audit unhappy paths untuk dapur/sekolah/sopir/owner/admin/medis/public sudah di `LOPHOLE-AUDIT.md` §2 (tidak sabar) dan §3 (recovery).

---

## Tips Agar Hasil Analisis AI Maksimal:

1. **Jelaskan Profil Pengguna (*User Persona*):** Sebutkan siapa target pengguna di awal prompt (contoh: *"Pengguna aplikasi ini adalah orang tua berusia 50 tahun ke atas yang kurang paham teknologi"* atau *"Pengguna adalah kasir toko yang harus bekerja sangat cepat"*). Standar alur yang baik sangat bergantung pada siapa yang menggunakannya.
2. **Sertakan Tujuan Bisnis:** Beri tahu AI apa tujuan utama dari alur tersebut (contoh: *"Tujuan alur ini adalah agar pengguna menyelesaikan pembayaran dalam waktu kurang dari 2 menit tanpa kebingungan"*).
3. **Minta Kelengkapan 5 Kondisi Layar (*5 Screen States*):** Tambahkan kalimat: *"Pastikan setiap langkah dalam alur ini sudah memiliki solusi untuk 5 kondisi layar: Kondisi Kosong (Belum ada data), Kondisi Memuat (Loading), Kondisi Sebagian (Data terlalu sedikit/terlalu banyak), Kondisi Gagal (Error), dan Kondisi Berhasil."* Ini rahasia mengapa produk sekelas Google terasa sangat rapi dan tidak pernah membingungkan penggunanya.

Eksekusi 5 kondisi layar per langkah (Empty/Loading/Partial/Error/Success) per app dipasang sebagai komponen bersama di `frontend/shared/packages/states/` (`EmptyState/LoadingState/PartialState/ErrorState/SuccessState`) — bukti di `LOPHOLE-AUDIT.md` §7.
