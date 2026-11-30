# Siswa — Overview (bahasa sehari-hari)

> Status: DRAFT. Cerita ini merangkum diskusi 2026-11-29 (dari
> mindmap Meal QC + masuknya absen wajah). File pendamping:
> `./02-flow.md`, `./03-api.md`, `./04-mockup.md`, `./openapi-siswa.yaml`
> (kontrak Google-grade, `x-status: planned`).

## 1. Cerita 1 halaman

Siswa **tidak** membuka aplikasi untuk mengisi data dapur. Siswa makan,
omprengnya yang pulang ke dapur dan diceritakan lewat foto + voice
yang **guru/sekolah** yang ambil. Aplikasi siswa ini kebalikannya:

1. **09.00 — Absen wajah.** Di gerbang/kelas, siswa tap "Absen dulu"
   → kamera mode wajah nyala → cocok → status `hadir`.
2. **11.30 — Beranda.** Lihat menu hari ini. Ada tanda "aman buat kamu /
   nggak" sesuai alergi (jepa: udang) dan pola makan (abe: non-halal,
   nior: halal+vegan). Mic kecil untuk nanya pakai suara: "ayamnya halal
   nggak?" dijawab suara balik.
3. **12.00 — Kamera.** 1 kamera untuk 2 foto di 1 layar: foto ompreng
   **sebelum** makan → makan → diingetin → foto **sesudah** makan.
   Kamera baru nyala pas dipencet (OFF = 0 byte).
4. **12.30 — Riwayat.** Foto before/after + status absen tersimpan
   otomatis, nggak bisa dihapus sembarangan.
5. **Kapan aja — SOS.** Tombol melayang merah, tahan ngomong "teman saya
   mual habis makan" → AI tanya balik pakai suara → **911 blast sekaligus
   ke guru + ortu + medis** (bukan urutan). Satu mesin suara untuk semua.
6. **Donasi (bukan siswa).** Kalau ada sisa berlebih, **ortu/guru**
   menekan "Jatah saya untuk murid lain" — murid lain **se-kitchen**
   (1 SPPG melayani ≥ 2 sekolah), bukan ke sekolah lain di luar kitchen.

## 2. Siapa pakai yang mana

| Halaman | Siapa | Kenapa |
|---|---|---|
| Beranda (+ absen wajah) | Siswa | 1x per hari, 3 ketuk |
| Kamera (before/after) | Siswa | Kamera yang sama untuk wajah & ompreng |
| Riwayat | Siswa (lihat), ortu/guru (donasi) | History = bukti |
| SOS melayang | Siswa | Voice-to-voice, nggak perlu ngetik |
| Donasi | Ortu/guru SAJA (role guard) | `POST /v1/donasi` → 403 kalau siswa |

## 3. Yang sengaja TIDAK dibuat (ponytail ultra)

| Dihapus | Alasannya | Diganti |
|---|---|---|
| Halaman Profil penuh | Isi sekali, abis itu cuma dilihat | Lencana kecil di Beranda + `GET /v1/siswa/me` |
| Halaman "Tempat Makan" | Cukup pilihan kantin/kelas di Beranda | Field `tempat_makan` di `GET /v1/siswa/menu-today` |
| Halaman Donasi terpisah | Peran salah kalau di siswa | Tombol di Riwayat, hanya role ortu/guru |
| 2 overlay suara ("Asisten" + "Lapor") | Mesin sama (STT→AI→TTS) | 1 tombol SOS + mic di Beranda, `POST /v1/siswa/incident-voice` |
| Halaman Absen ke-4 | Ketuk 4x tiap hari biar 1x per hari | Absen nempel di Beranda, kamera mode wajah |
| Simpan foto wajah asli | Data sensitif anak | Simpan status `hadir` + `evidence` (`face:sha256`) saja |

## 4. Limits & privacy yang berlaku

* Wajah = data biometrik anak. **Wajib izin ortu** dulu (di luar kontrak
  ini — dicatat sebagai OPEN-QUESTION D-ABSEN-1 di work log).
* Batas upload sama seperti repo: foto ≤ 8 MB (`MAX_UPLOAD_MB`), audio
  ≤ 120 dtk / 8 MB (`MAX_AUDIO_SECONDS`). Foto wajah dibatasi lebih ketat
  ≤ 3 MB (lihat `openapi-siswa.yaml`).
* Semua hasil AI advisory (`AiResult`): `evidence` kosong →
  `gate = needs_review` (wajib 2-tap manusia). Foto bukan bukti gizi/
  keracunan/fraud; sisa Q4 bukan bukti selera.
* Kamera/mic **lazy**: nggak ada `three.js`/model yang dimuat sebelum
  flag dinyalakan (AGENTS.md §3A, `voice_note` OFF default).

## 5. Berkas di folder ini

* `01-overview.md` ← file ini
* `02-flow.md` — tabel halaman × kamera/audio/AI + mermaid flowchart
* `03-api.md` — kontrak API (bahasa resmi) + sequence + ERD
* `04-mockup.md` — spec mockup statis pertama
* `openapi-siswa.yaml` — kontrak wire (6 path, `x-status: planned`)
