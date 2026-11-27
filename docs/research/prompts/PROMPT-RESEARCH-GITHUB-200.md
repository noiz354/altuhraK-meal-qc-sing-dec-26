# PROMPT — Riset Repo GitHub Inspiratif untuk Meal QC / MBG-SPPG

Cara pakai: tempel seluruh isi file ini ke agent riset. Prompt ini **mendeteksi sendiri** apakah agent punya akses tool, dan hanya menjanjikan hasil yang benar-benar bisa diverifikasi di mode tersebut.

---

## LANGKAH 0 — DETEKSI MODE (wajib, sebelum apa pun)

Jawab dua pertanyaan ini dengan jujur, lalu nyatakan modenya di baris pertama balasanmu.

| Kemampuan | Cara cek | Kalau tidak ada |
|---|---|---|
| HTTP keluar | Bisa memanggil `https://api.github.com/rate_limit` dan menerima JSON? | tidak bisa verifikasi link |
| Tulis filesystem | Bisa membuat/menulis file di direktori kerja? | tidak bisa simpan artefak |
| Eksekusi shell | Bisa menjalankan `python3`? | tidak bisa pakai skrip fetcher |

Kemudian pilih **tepat satu** mode:

- **MODE A — agent punya HTTP + shell + tulis file.** Kerjakan §1 dan §2.
- **MODE B — agent punya HTTP tapi tidak bisa tulis file.** Kerjakan §1, tampilkan hasil sebagai tabel di chat, minta pengguna menyimpannya.
- **MODE C — agent tidak punya HTTP (chatbot tanpa sandbox).** **JANGAN** mengerjakan §1. Kerjakan §3 saja.

> Di MODE C, menulis `owner/repo` dari ingatan adalah pelanggaran. Model bahasa tidak bisa membedakan repo yang ada dari yang tidak. Jangan hasilkan daftar link.

---

## KONTEKS PROYEK (jangan diubah, jangan ditambah)

Platform QC makanan sekolah Indonesia (MBG / SPPG).

Kondisi nyata hari ini: **1 endpoint** `POST /v1/qc/photos` (FastAPI + Pillow + SQLite), 69 test lulus. Semua inferensi lewat Vultr Serverless Inference API.

**15 kebutuhan yang dicari inspirasinya** (ini satu-satunya daftar yang sah):

1. Pelacakan ompreng sebagai objek fisik berpindah SPPG → supplier → dapur → sekolah → balik, **tanpa QR/cetak**, identitas hanya di aplikasi.
2. Offline-first: sekolah tanpa sinyal, foto disimpan, sync saat masuk kota, kuota terbatas.
3. Hitung sisa makanan per ompreng, agregasi per sekolah.
4. Alert insiden: verdict FAIL, keracunan, eskalasi ke orang tua / medis / dinas.
5. Kontrol operasional dapur: penutup kepala, masker, kompor, video timelapse.
6. Verifikasi manusia per item makanan/minuman, bukan per batch.
7. Onboarding sekolah berbasis foto (bangunan, depan sekolah, kantin, operator) + multi-kitchen.
8. Pantangan siswa (non-halal, halal+vegan, alergi), sebagian tulis tangan.
9. OCR nota tulis tangan dari pasar basah (transaksi non-online).
10. Pembayaran & pencocokan SPPG ↔ supplier, non-profit.
11. Perencanaan menu per bulan, baseline per wilayah, redistribusi makanan berlebih.
12. Audit trail tahan ubah (hash chain).
13. Aplikasi lapangan untuk perangkat <USD 200, 1 guru memegang banyak peran.
14. Database komposisi gizi bahan lokal Indonesia + AKG.
15. Pipeline vision estimasi porsi / kualitas makanan dari foto.

Batasan keras: **P1** = semua inferensi wajib lewat Vultr ([OI]-compatible). Repo yang hanya jalan dengan model lokal / Bedrock / Azure tetap dicatat tapi diberi tag `P1-KONFLIK`.

---

## §1 — PENCARIAN (MODE A & B)

### 1.1 Pakai skrip, jangan panggil API manual

Repo ini sudah punya `scripts/scout_github_repos.py`. Jalankan:

```bash
export GITHUB_TOKEN="$(gh auth token)"   # opsional, 3x lebih cepat
python3 scripts/scout_github_repos.py
```

Skrip itu sudah menangani rate limit, retry, dedup, dan tag otomatis. Kalau skrip tidak ada, lihat §4 untuk versi yang harus kamu buat.

### 1.2 Aturan query — **ini yang paling sering salah**

**Jangan** memakai query multi-kata biasa. GitHub mencocokkan multi-kata sebagai AND pada name+description+topics, sehingga hasilnya sempit dan tetap bisa noise.

Terbukti dari pengujian nyata:

| Query | Hasil | Masalah |
|---|---|---|
| `school meal program` | `SwedbankAB/Swedbank` | bank Swedia, hanya menyebut "meal" di README |
| `HACCP checklist` | 8 repo, semuanya 0 bintang | terlalu sempit |
| `HACCP stars:>20` | 0 hasil | filter bintang membunuh semuanya |

Yang **bekerja**:

| Bentuk | Contoh | Kenapa |
|---|---|---|
| `in:name,description` | `haccp in:name,description` | membatasi ke metadata, bukan README |
| `topic:` | `topic:food-recognition` | topik GitHub dikurasi manusia |
| `topic:` + bintang | `topic:audit-log stars:>20` | kualitas + presisi |
| Satu token kuat | `HACCP`, `LPSE`, `plate waste in:name,description` | hindari frasa panjang |

### 1.3 Filter relevansi wajib

Setelah fetch, **buang** repo yang tidak memuat kata kunci cluster di `name` + `description` + `topics`. Tanpa filter ini, `sort=stars` akan selalu memunculkan repo populer yang hanya menyebut istilahnya sekali. Skrip di §4 sudah menerapkan filter ini.

### 1.4 Target realistis, bukan 200

Berdasarkan hasil uji, hasil per cluster sangat tidak merata. Laporkan angka nyata:

- Cluster 1, 4, 6, 10, 12, 14, 15 → biasanya subur (10–20 repo relevan).
- Cluster 2, 5, 7, 9, 13 → biasanya tipis (0–8 repo).
- Cluster 3 (program makan sekolah) → **paling tipis**; OSS di domain ini hampir tidak ada. Kalau hasilnya 0, tulis 0.

**Jangan menambal cluster tipis dengan repo yang tidak relevan.** Lebih baik 90 repo nyata daripada 200 dengan 110 pengisi.

---

## §2 — KURASI (MODE A & B, setelah §1)

Baca `docs/RESEARCH-GITHUB-CANDIDATES.json`. **Dilarang menambah repo di luar file itu.**

Tulis dua artefak:

**A. `docs/research/RESEARCH-GITHUB-200.md`**

```markdown
## Cluster 10 — Audit trail tahan ubah

| Repo | ★ | Push | Lisensi | Tag | Kenapa relevan (kebutuhan #) |
|---|---|---|---|---|---|
| owner/repo | 3.4k | 2025-09 | MIT | — | Hash chain append-only di SQL; pola verifikasi bisa dipakai untuk bukti tak dapat diubah (kebutuhan 12) |
```

Kolom "kenapa relevan" maksimal 1 kalimat, **wajib menyebut nomor kebutuhan 1–15**. Frasa "repo bagus" / "berguna untuk proyek" dilarang.

**B. `docs/RESEARCH-GITHUB-200.json`** — satu objek per repo, field sama seperti kandidat, plus `why` dan `needs: [12]`.

### Penutup wajib

- Jumlah final repo nyata (bukan target).
- Jumlah per cluster.
- Hitungan `ARCHIVED`, `STALE`, `P1-KONFLIK`, `NO-LICENSE`.
- Cluster tertipis + query alternatif yang sudah dicoba.
- **Kebutuhan 1–15 yang tidak punya referensi OSS layak.** Ini sama berharganya dengan yang ditemukan.

---

## §3 — MODE C (chatbot tanpa sandbox)

Kamu tidak bisa memverifikasi link. **Jangan berpura-pura bisa.** Kerjakan ini:

### 3.1 Nyatakan batasnya di baris pertama

Contoh: *"Saya tidak punya akses HTTP, jadi saya tidak akan menulis daftar `owner/repo`. Berikut yang bisa saya berikan tanpa mengarang."*

### 3.2 Keluarkan **strategi pencarian**, bukan hasil pencarian

Untuk tiap 15 kebutuhan, berikan:

| Kolom | Isi |
|---|---|
| Kebutuhan | nomor + 1 frasa |
| Query GitHub | 3 varian memakai bentuk §1.2 (`in:name,description`, `topic:`, `topic:`+`stars:>`) |
| Kata kunci alternatif | sinonim EN + ID yang mungkin dipakai maintainer |
| Cara menilai hasil | 2–3 kriteria konkret (mis. "punya skema DB eksplisit", "ada test untuk kasus replay") |

### 3.3 Keluarkan skrip fetcher

Sertakan skrip lengkap dari §4 supaya pengguna menjalankannya sendiri, lalu tempel balik JSON-nya ke percakapan.

### 3.4 Protokol tempel-balik

Setelah pengguna menempel `RESEARCH-GITHUB-CANDIDATES.json`, kamu boleh mengerjakan §2 — **hanya untuk repo yang ada di JSON itu**. Sebutkan jumlah baris JSON yang kamu terima supaya bisa diaudit.

---

## §4 — Skrip fetcher (untuk MODE C, atau kalau `scripts/` belum ada)

Simpan sebagai `scripts/scout_github_repos.py`. Hanya standard library.

Poin yang wajib ada — kalau kamu menulis versi sendiri, pastikan kelimanya ada:

1. `GET /search/repositories` dengan `sort=stars`, **bukan** `GET /repos/{owner}/{repo}` (60 req/jam, habis sebelum 200 repo).
2. Sleep 2.2 dtk (dengan token) / 6.5 dtk (tanpa token).
3. Retry pada HTTP 403/429 memakai header `Retry-After`.
4. Dedup lintas cluster berdasarkan `full_name`.
5. **Filter relevansi**: buang repo yang `name`+`description`+`topics` tidak memuat kata kunci cluster.
6. Tag otomatis `ARCHIVED` / `STALE` (>730 hari) / `NO-LICENSE` (`spdx_id` null atau `NOASSERTION`).

Versi acuan ada di `scripts/scout_github_repos.py` di repo ini.

---

## Catatan untuk pemilik proyek (bukan bagian prompt)

- Kalau agent menjawab "saya tidak punya akses", itu **jawaban benar** di MODE C — bukan kegagalan. Yang salah adalah memaksanya menghasilkan 200 link.
- Target 200 kemungkinan besar tidak tercapai secara jujur. Perkiraan realistis: **90–130 repo relevan** dari 15 cluster ini.
- Hasil riset **tidak** mengubah status BUILD/PARTIAL/MISSING di `docs/research/AUDIT-MINDMAP-VS-DOCS.md`. Repo referensi bukan implementasi.
