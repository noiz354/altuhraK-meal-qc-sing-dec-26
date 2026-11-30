# Siswa — Mockup (statis pertama)

> Target: 1 file HTML di `docs/inspiration/siswa-app.html` — HP frame,
> 3 layar (Beranda, Kamera, Riwayat) + tombol SOS melayang.
> Prototipe = kontrak (`test_prototype_contracts` untuk JS statis);
> API yang dipanggil: `openapi-siswa.yaml` (semua `x-status: planned`,
> jadi mockup **harus** menyebut "data simulasi" bila memakai angka palsu).

## 1. Apa yang ada di layar pertama

1. **Beranda.** Di atas: lencana profil kecil (nama + alergi jepa +
   halal abe/nior) + tombol "Absen dulu yuk" (kamera mode wajah).
   Di bawah: menu hari ini dengan tanda **aman / tidak** per item,
   tempat makan (kantin/kelas), mic kecil "ayamnya halal nggak?"
   (voice-to-voice, dijawab suara).
2. **Kamera.** 1 tombol besar dengan panduan 2 langkah:
   langkah 1 Before → "makannya sekarang" → notif "ayo foto After".
   Kamera lazy-load: tidak ada `getUserMedia`/model yang dimuat
   sebelum tombol ditekan (OFF = 0 byte, AGENTS.md §3A).
3. **Riwayat.** Foto before/after + status absen kemarin, tidak bisa
   dihapus. Di atas Riwayat (role ortu/guru): banner "ada sisa 20
   ompreng — donasikan ke sekolah lain?" + tombol pilih sekolah.
4. **SOS melayang.** Merah, ada di semua layar. Tahan → rekam →
   putar balasan TTS. Satu mesin suara untuk semua (STT→AI→TTS).

## 2. Yang mockup TIDAK mengklaim

* Angka di mockup = data simulasi, diberi label "Eksperimen · data simulasi"
  di layar (kebijakan §3A: flag ON wajib label itu).
* Absen wajah = **simulasi status** (`hadir`) — tidak ada face-match nyata.
* Tidak ada halaman Profil penuh / Tempat Makan / Donasi siswa terpisah
  (lihat `01-overview.md` §3).

## 3. Test & bukti

* JS statis dicek `kitchen-qc/tests/test_prototype_contracts.py`
  (kontrak file, bukan klik manual) — mockup baru wajib ditambahkan
  ke daftar kontrak bila perlu (atau cukup "tidak ada klaim dibangun").
* Verifikasi: `python3 scripts/verify_docs.py --fast` (link + JS) dan
  penuh (`pytest` + mermaid render).
