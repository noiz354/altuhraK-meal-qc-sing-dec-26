# 03 — Arah redesign: **Calm ops, satu tugas per layar**

Prinsip: **bukan ganti tema, tapi ganti struktur.** Identitas gelap-hijau OKLCH sudah
khas dan kontrasnya lolos (a11y 98). Yang salah adalah **chrome 194 px, 15 layar tanpa
hierarki, dua bahasa dalam satu layar, dan error teknis yang bocor ke guru.**

Token warna **tidak diubah**. Yang berubah: arsitektur informasi, chrome, dan bahasa.

## 0. Dasar keputusan

Skill yang dipakai (maks 2, sesuai `AGENTS.md` §4): **`flow-navigation`** dan
**`flow-forms`**.

| Sumber | Aturan yang dipakai | Keputusan di sini |
|---|---|---|
| `flow-navigation` §1 | "Mobile app → bottom tab bar, 3–5 item"; ">5 tab atau tab More = fitur terkubur" | **Pertahankan 4 tab + Lainnya**, tapi Lainnya jadi **lembar bergrup berikon**, bukan daftar 10 tombol datar |
| `flow-navigation` §Layout | "Tab bar 49pt + safe area; ikon + label selalu" | Nav 65 px dipertahankan (sudah benar), emoji → **lucide 20 px**, label tetap |
| `flow-navigation` Anti-pattern | "Nav label ≠ page title → user merasa salah klik" | `Lainnya` → `Lainnya`; tab `Foto` → judul `Foto QC` **disamakan** jadi `Foto` |
| `flow-navigation` Anti-pattern | "SPA tanpa update URL; Back rusak" | **Tidak dikerjakan** — lihat §5 (butuh routing, di luar scope UI) |
| `flow-forms` §1 | "Entry screen states the deal: apa hasilnya, berapa lama" | Tiap layar tugas dapat **1 baris konteks** (kiriman mana, status apa) sebelum aksi |
| `flow-forms` §2 | "One topic per step" | Terima / Hitung / Foto tetap layar terpisah (sudah benar) |
| `flow-forms` §3 | "Label di atas field, satu kolom" | Sudah benar; yang diperbaiki hanya **label yang hilang** (12 field tanpa `id`) |
| `flow-forms` §4 | "Validasi saat blur, error di bawah field" | Error saat ini **hanya di bawah halaman** (`msg` global) → pindah ke dekat field |
| `flow-forms` §5 | "Submit → error summary + fokus ke field pertama" | Belum ada; ditambahkan untuk Terima/Hitung |
| `flow-forms` §Per-field | "Radio/segmented untuk 2–4 opsi; dropdown untuk list besar" | Pemilih kiriman: **dropdown tetap** (list bisa 50), tapi opsinya dipendekkan |

Ditolak: progress bar wizard (`flow-forms` §Wizard: "default no progress bar"),
animasi scroll, shadow/elevasi baru, font baru.

## 1. Arsitektur informasi baru

```mermaid
flowchart LR
  subgraph LAMA["Sekarang · chrome 194 px · 15 layar datar"]
    direction TB
    a1["statusbar 56 px<br/>jam + EN/ID"]
    a2["app-head 73 px<br/>judul + chip mati"]
    a3["bottomnav 65 px<br/>4 tab + Lainnya"]
    a4["Lainnya = 10 tombol<br/>tanpa grup"]
  end
  subgraph BARU["Usulan · chrome 132 px · 4 tab + 3 grup"]
    direction TB
    b1["header 64 px<br/>judul + sekolah + status"]
    b2["context bar 0–56 px<br/>kiriman terpilih"]
    b3["bottomnav 65 px<br/>Beranda · Foto · Harga · Riwayat · Lainnya"]
    b4["Lainnya = 3 grup<br/>Harian · Siswa · Sekali"]
  end
  LAMA --> BARU
  style b1 fill:#34D399,color:#041411
  style b4 fill:#34D399,color:#041411
```

**15 layar tetap 15** — tidak ada fitur yang dihapus. Yang berubah: siapa yang muncul
di permukaan dan siapa yang turun satu lapis.

| Grup di Lainnya | Isi | Alasan |
|---|---|---|
| **Harian** | Terima kiriman · Hitung sisa · Foto QC | dipakai setiap hari; juga ada tombol di Beranda |
| **Siswa** | Siswa · Pantangan · Alert siswa | data siswa, jarang tapi berkala |
| **Sekali / lain-lain** | Verifikasi sekolah · Pindai QR · Pesan suara · Tanya SOP · Tentang | sekali seumur sekolah atau insidental |

## 2. Chrome: 194 → 132 px

| Blok sekarang | px | Keputusan |
|---|---|---|
| `.statusbar` (jam + EN/ID) | 56 | **Hapus.** Jam ada di status bar HP. EN/ID pindah ke menu Tentang. |
| `.app-head` (judul + chip) | 73 | **Jadi 64 px**: satu baris, judul 18 px + nama sekolah 13 px + chip status 28 px |
| `.bottomnav` | 65 | **Pertahankan** (sudah benar: 5×48 px, label penuh) |
| **Total** | **194** | **132 px (14,4 %)** → hemat **62 px** per layar |

Chip status berhenti jadi tombol mati: ia **membuka sheet antrean** (bukan `setTab("antrean")`).

## 3. Spesifikasi visual (turunan token yang ada)

| Atribut | Nilai | Alasan |
|---|---|---|
| Skala tipe | h1 24/600 · h2 17/600 · body 15/400 · label 13/500 · hint 13/400 | `index.css` sekarang punya h1 24 dan h2 18; 18→17 agar hierarki lebih tegas |
| Warna | token `--bg --card --muted --primary --pass/warn/fail` **tanpa perubahan** | identitas sudah kuat |
| Radius | kartu 12 (sekarang 10), input 10, chip 999 | lebih tenang, konsisten dengan `.sheet` 16 |
| Garis | 1 px `--border` sebagai pemisah, **bukan** kartu di dalam kartu | hilangkan kotak-dalam-kotak di Lainnya |
| Ikon | `lucide-react` 20 px stroke 1.75, selalu berlabel | emoji tidak punya state aktif dan render beda per HP |
| Target sentuh | **≥ 44 px** untuk semua kontrol (sekarang EN/ID 32, `Daftar wajah` 24, checkbox 13) | WCAG 2.5.5 |
| Jarak | 12 px antar blok, 16 px margin layar | sudah dipakai, dipertahankan |

**Dilarang**: shadow, gradient baru, glassmorphism, font rounded, animasi scroll.

## 4. Perubahan per layar

### Beranda

```mermaid
stateDiagram-v2
  [*] --> BelumPilih: buka link
  BelumPilih --> Cari: ketik nama sekolah
  Cari --> Terkunci: klik hasil
  BelumPilih --> Terkunci: pindai QR
  Terkunci --> PilihKiriman: pilih di context bar
  PilihKiriman --> Aksi: Terima / Hitung / Foto
  Aksi --> Terkunci: selesai
  Terkunci --> BelumPilih: Ganti sekolah
```

- `Dipakai: SDN 05 · 8 kiriman · … siswa` → **kartu konteks** dengan angka nyata
  (`siswaTotal` dimuat saat lock, bukan `…`).
- `Ganti sekolah` pindah ke header (ikon), **dan** me-reset `lockedSchoolName`.
- 3 tombol tugas jadi **satu baris 3 kolom** (Terima primary, Hitung, Foto).
- Blok `Status kirim` + `Kirim ulang` yang selalu "Semua data sudah terkirim" +
  tombol disabled → **pindah ke sheet antrean** (dibuka dari chip status).

### Terima / Hitung / Foto
- Satu **context bar** di atas (bukan `<select>` 57 karakter × 4 salinan).
- Error validasi muncul **di bawah field** yang salah, bukan hanya di kaki halaman.
- Tombol aksi **sticky di bawah** layar (tidak perlu scroll untuk menemukan `Terima`).

### Lainnya
- 3 grup berjudul, tiap baris: ikon 20 px + label 15 px + keterangan 13 px + chevron.
- Baris **tidak** berupa kartu abu-abu 74 px; pakai pemisah 1 px.

### Tanya SOP
- Gelembung AI: `--card` + `--border` (bukan `#f1f5f9`), teks `--fg` → kontras lolos.
- Error `corpus_unavailable` → "Jawaban SOP belum tersedia. Hubungi dapur untuk
  menambahkan dokumen SOP." (tanpa kode internal).

### Detail kiriman
- JSON mentah → daftar `dt/dd` (Batch, SPPG, Sekolah, Tanggal, Porsi, Diterima,
  Dibalikin, Status). Field kosong ditandai `—`.

### Pesan suara
- Hapus teks debug `Rekam (44×44)` dan `Pola F04/F05 (AMBER)` dari UI guru.

## 5. Yang sengaja TIDAK dikerjakan

| Hal | Alasan |
|---|---|
| Routing URL per layar (`flow-navigation` §Deep linking) | Butuh router baru + ubah `main.tsx`; menyentuh di luar "UI sekolah" dan mengubah cara PWA di-deploy. Dicatat sebagai `OPEN-QUESTION (S1)`. |
| Dark/light mode toggle | Permintaan tidak menyebut; menambah state tema di 7 app. |
| Migrasi ke shadcn penuh | Worktree `feat/sekolah-migrate-shacdn` sudah mencoba dan meninggalkan `src/components/` setengah jadi; menggabungkannya = dua redesign sekaligus. Yang dipakai di sini hanya **pola** (Card/Button kelas), bukan dependensi baru. |
| Animasi/transisi | Aplikasi dipakai 8 detik per tugas; animasi tidak membawa informasi. |
| Perbaikan backend | Di luar scope (worktree hanya `frontend/sekolah`). |

## 6. Roadmap eksekusi

| # | Langkah | Ukuran keberhasilan |
|---|---|---|
| R-01 | 3 P0 (impor, chip, apiKey SSE) | konsol bersih dari `ReferenceError`; `POST /v1/sse/tickets` 200 |
| R-02 | Chrome 194 → 132 px | `bodyTop ≤ 133` |
| R-03 | Satu context bar kiriman | 1 elemen `<select>` per layar, bukan 4 |
| R-04 | Lainnya 3 grup + ikon lucide | 10 baris, 3 heading, 0 emoji |
| R-05 | Humanisasi error + detail jadi tabel | 0 string `corpus_unavailable` / `{` di DOM |
| R-06 | A11y: `<main>`, meta, checkbox ≥44, id/name | `landmark-one-main` lulus; 0 field tanpa id |
| R-07 | Verifikasi ulang 15 layar + Lighthouse | screenshot baru di `bukti/after/` |
