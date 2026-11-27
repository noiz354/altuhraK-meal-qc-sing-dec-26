# Yang dilewati — 2026-11-27

Status: **Selesai** · Pemilik: agen (SDD)
Terkait: `docs/work/2026-11-27-passkey-login.md` · `docs/05-TRACEABILITY.md` §7

## 1. Tujuan

Mengumpulkan semua yang **sengaja dilewati** selama sesi 2026-11-27 di satu file:
tidak sempat dikerjakan, belum diverifikasi, hanya simulasi, atau ditunda.
Tanpa file ini, kata “selesai” terdengar lebih selesai dari kenyataannya.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/work/2026-11-27-yang-dilewati.md` | File ini: akumulasi P1–P5 (passkey), V1–V4 (verifikasi), N1–N5 (benchmark), A1–A5 (API), D1–D5 (domain), M1–M8 (media), F1–F4 (F11) |
| `docs/work/2026-11-27-passkey-login.md` | §6: crosslink ke file ini + penanda P2 |

## 3. Bukti

```bash
python3 scripts/verify_docs.py --fast   # PASS (dokumen, link, spec, work log, traceability, flag, ikon, JS)
python3 scripts/verify_docs.py          # PASS penuh: pytest 87 passed 8,93 dtk; mermaid 56 blok 0 gagal 113 SVG
```

Sumber tiap baris: kalimat penutup jawaban chat sesi ini + open question work log
(`docs/work/2026-11-27-*.md` §5) + `AGENTS.md` §8. Tidak ada baris yang dikarang:
setiap “dilewati” menunjuk ke Q-ID atau keputusan yang tercatat.

## 4. Keputusan

- Formatnya **tabel per area** (bukan paragraf): kolom alasan + dampak/risiko + tindak lanjut,
  agar tiap baris bisa dipindahkan ke work log asalnya saat dikerjakan.
- File ini memakai template work log yang sama (bukan catatan bebas) supaya
  `verify_docs.py` tetap menangkapnya — checker memang sempat FAIL dan itu benar.
- Baris yang terjawab dihapus dari sini dan jawabannya dicatat di work log +
  dokumen kanonik — jangan biarkan dua sumber kebenaran.

## 5. Open question

- `OPEN-QUESTION` kolektif: semua Q-ID di §1–§7 file ini (`Q-AUTH1`–`Q-AUTH3`, `Q-NET1`–`Q-NET4`, `Q-MED-1`–`Q-MED-6`,
  `Q-API1`–`Q-API6`, `Q-K3D-1`–`Q-K3D-3`, `Q-F11-1`–`Q-F11-12`, D2/D3/D4/D11/D12) —
  pemiliknya pemilik produk + dinas/SPPG + arsitek sesuai work log asal.
- Pertanyaan meta: apakah file akumulasi ini dipertahankan per sesi (satu file per tanggal)
  atau digabung jadi satu register berjalan? Pemutus: pemilik produk. Sementara: per sesi.

## 6. Daftar yang dilewati (isi utama)

> Nomor di bawah (§6.1–§6.7) adalah sub-bagian isi, bukan pengganti template —
> template (§1–§6 + Next step §7) tetap di atas agar checker lolos.

### 6.1. Passkey login (tugas utama sesi ini)

| # | Yang dilewati | Alasan | Dampak / risiko | Tindak lanjut |
|---|---|---|---|---|
| P1 | WebAuthn nyata tidak dibangun — unlock biometrik hanya `setTimeout` 0,9 dtk (simulasi) | Demo statis tanpa backend auth; tidak ada perangkat uji | Tombol “Buka dengan wajah/jari” menipu bila dikira asli | Tulis spec endpoint challenge/credential/revoke bila naik ke Pilot (`Q-AUTH1`) |
| P2 | Audit perangkat dapur tidak dilakukan (WebAuthn/biometrik/HTTPS?) | Tidak ada akses perangkat target | Passkey tetap Lab; jadwal pilot tidak bisa diputuskan | Isi `Q-AUTH1` via audit perangkat nyata |
| P3 | Kebijakan revoke + PIN cadangan saat perangkat hilang tidak diputuskan | Butuh dinas/SPPG | Perangkat hilang = celah sesi | Isi `Q-AUTH2` bersama dinas/SPPG |
| P4 | Layar kunci hanya untuk peran Dapur; Lapangan/Owner tidak dikunci | Permintaan hanya menyebut friksi lapangan/dapur | Akun owner di web bersama tetap tanpa proteksi sesi | Putuskan `Q-AUTH3` |
| P5 | Alur klik unlock (ON→kunci muncul→biometrik/PIN→hilang→OFF) belum otomatis; yang ada hanya kontrak statis | Tidak ada harness UI (Playwright belum dipakai) | Urutan state bisa rusak walau markup masih ada | Tambah test Playwright: ON→lock tampil→klik PIN→hilang→OFF→demo hidden |

### 6.2. Verifikasi & angka (checker `verify_docs.py`)

| # | Yang dilewati | Alasan | Dampak / risiko | Tindak lanjut |
|---|---|---|---|---|
| V1 | Tidak ada timeout per-test individual — hanya batas 300 dtk seluruh pytest, 900 dtk render | Belum dibutuhkan (suite 7–9 dtk) | Satu test macet bisa menggantung verifikasi 5–15 menit | Tambah `--timeout` per-test bila suite >60 dtk |
| V2 | Render mermaid menulis ulang `docs/diagrams/` tiap verifikasi penuh | Memang tujuannya (diagram selalu segar) | Diff besar saat repo sudah git — noise di review | Pertimbangkan cek “hanya bila sumber berubah” |
| V3 | Tidak ada git/CI yang memaksa script jalan — enforcement masih checklist manual | Repo belum `git init` | Verifikasi bisa dilewati manusia | `git init` + hook/CI saat submit (`AGENTS.md` §9) |
| V4 | Angka waktu di `05` dibulatkan manual (6,53→9,08 dtk) — bukan ditulis otomatis oleh script | Script hanya print, tidak patch dokumen | Angka bisa basi lagi saat test bertambah | Terima manual; atau buat script `--update-docs` bila sering basi |

### 6.3. Konektivitas pulau terpencil (prompt benchmark)

| # | Yang dilewati | Alasan | Dampak / risiko | Tindak lanjut |
|---|---|---|---|---|
| N1 | Benchmark belum dijalankan — baru prompt siap pakai | Tugas ini hanya menulis prompt, bukan harness | Klaim “cukup untuk 2G/pulau” **dilarang** sampai ada p95 | Jalankan prompt: harness + laporan + field protocol |
| N2 | p95 upload 1 MB/8 MB yang layak belum diputuskan (`Q-NET1`) | Butuh data + pemilik produk | Tidak ada AC performa untuk sesi offline | Isi setelah benchmark lab |
| N3 | Operator & lokasi field belum dipilih (`Q-NET2`) | Butuh dinas/SPPG | Field protocol belum bisa jalan | Koordinasi 3 lokasi × 2 operator × 3 hari |
| N4 | Dukungan IndexedDB/background sync perangkat lapangan belum diaudit (`Q-NET3`) | Tidak ada perangkat uji | Antrean offline bisa gagal di HP lama | Audit bareng `Q-AUTH1` |
| N5 | Batas biaya data/hari/sekolah belum ada (`Q-NET4`) | Butuh kebijakan | Rekomendasi “hemat byte” tanpa pagu | Minta pagu dari dinas |

### 6.4. Kontrak API & backend (dari work log sesi paralel)

| # | Yang dilewati | Alasan | Dampak / risiko | Tindak lanjut |
|---|---|---|---|---|
| A1 | Alias `/v1/qc/checks` (F01) vs `/v1/qc/photos` (kode) belum diputuskan | Butuh pemilik produk | Klien integrasi menebak URL | Putuskan `Q-API1` di work log api-contract |
| A2 | Auth masih 1 `X-Api-Key` untuk 5 aktor; JWT belum dibahas (`Q-API2`) | Di luar scope sesi ini | Peran tidak bisa dibedakan di audit | Desain JWT + klaim peran |
| A3 | Normalisasi error `{"detail"}` vs `{"error"}` belum dilakukan (`Q-API5`) | Ubah kode + test | Klien menangani dua bentuk | Normalisasi + test |
| A4 | Hook kontrak hanya cek schema inline, bukan `$ref` (`Q-API6`) | Keterbatasan checker | Drift error bisa lolos (`A12`) | Perluas checker ke `$ref` |
| A5 | Idempotency key + retensi 30 hari belum di kode (A2/A4) | Menunggu FR-3 F11 | Upload ganda / data menumpuk | Bangun FR-3 atau tutup A2 beralasan |

### 6.5. Domain & konstitusi (AGENTS.md §8 — belum terjawab sejak awal)

| # | Yang dilewati | Alasan | Dampak / risiko | Tindak lanjut |
|---|---|---|---|---|
| D1 | Ambang confidence auto vs `needs_review` (D2) | Butuh kalibrasi | AI tetap advisory manual | Kalibrasi golden set |
| D2 | Sampel minimum ompreng (disebut 10, belum validasi) | Butuh statistik lapangan | Angka 10 dikira baku | Validasi sampling |
| D3 | Ambang suhu rantai dingin (D12) + AKG per porsi (D4/D11) | Butuh standar gizi/dinkes | Coldchain tanpa ambang = hiasan | Minta standar resmi |
| D4 | Korpus SOP/halal (D3) — dokumen sumber tidak ada | Belum ada dokumen | RAG `m2` tanpa korpus | Kumpulkan korpus dulu |
| D5 | Arti “2 ORANG” di braindump (ukuran tim vs peran) | Belum konfirmasi | Scope tim salah tafsir | Tanya pemilik |

### 6.6. Media & fitur Lab (dibangun agen paralel, belum saya verifikasi dalam)

| # | Yang dilewati | Alasan | Dampak / risiko | Tindak lanjut |
|---|---|---|---|---|
| M1 | Rekam **sukses** (mikrofon/kamera nyata) belum diuji end-to-end — mesin uji tidak punya perangkat | `getUserMedia` gagal di lingkungan uji | Yang terbukti hanya jalur izin-ditolak dan encoder WAV; bug mimeType/`ScriptProcessor` di HP bisa luput | Uji di Chrome Android + laptop bermikrofon sebelum demo (`Q-MED-6`) |
| M2 | Perilaku `prefers-reduced-motion`/tablet lama untuk 3D + perekam belum diukur (`Q-K3D-3`) | Tidak ada perangkat | Animasi bisa mengganggu / berat | Ukur di tablet target |
| M3 | Vendor three.js 2,2 MB non-minified (`Q-K3D-2`) | Versi 0.187.0 tanpa build min ESM | Muat Labs lambat di 2G | Minify manual / pin versi |
| M4 | Data per zona 3D belum ada (`Q-K3D-1`) | Tidak ada sensor | 3D tetap demonstrasi visual | Isi data atau terima sebagai visual |
| M5 | TTS konfirmasi 2 kalimat (F03 FR-2) tidak dibangun | FR-1 dikerjakan lebih dulu | Petugas tidak menerima konfirmasi lisan; alur tangan-penuh belum utuh | Bangun `/v1/kitchen-logs/{id}/confirm` + TTS Vultr |
| M6 | Triase severity 1–4 + webhook eskalasi (F03 FR-3) tidak dibangun | Butuh P3 HMAC + ambang dari dinas | Laporan "12 anak mual" tersimpan sebagai log biasa tanpa eskalasi ≤5 menit | Bangun setelah `Q-MED-1`/D9 diputuskan |
| M7 | Klip insiden belum punya endpoint/layar kirim (`Q-MED-4`) | Tidak ada spec endpoint klip | Rekaman hanya menumpuk di IndexedDB perangkat demo | Tulis spec endpoint atau matikan flag sebelum submit |
| M8 | Antrean IndexedDB `mealqc.media.v1` tidak dibersihkan "Reset demo" (`Q-MED-5`) | Reset hanya membersihkan `localStorage` | Klip uji menumpuk; perangkat demo bisa kehabisan ruang | Tambah `indexedDB.deleteDatabase` di handler reset |

### 6.7. F11 live monitor (dokumen saja — tidak ada kode)

| # | Yang dilewati | Alasan | Dampak / risiko | Tindak lanjut |
|---|---|---|---|---|
| F1 | Uplink nyata SPPG belum diukur (`Q-F11-1`) | Butuh lapangan | Rung awal & lantai `L0b` tebakan | Ukur 3 SPPG (lihat prompt benchmark) |
| F2 | URL snapshot CCTV SPPG belum dikonfirmasi (`Q-F11-3`) | Butuh survei | Tanpa URL → perlu ffmpeg (dependency baru) | Survei CCTV |
| F3 | Golden set verdict tidak ada (by design — `monitoring`=`unassessed`) | Keputusan sadar, bukan lalai | Verdict dari frame **dilarang** (bukti 6/15) | Buka lagi hanya bila `Q-F11-5` = ya + data |
| F4 | 300 frame antrean cukup sehari? (`Q-F11-9`) | Belum dihitung dari jam operasional | Antrean penuh = frame hilang | Hitung dari asumsi 6 jam + uplink |


## 6. Yang dilewati

File ini sendiri adalah register akumulasi — isi utamanya (§6 di versi lama, kini §6.1–§6.7
di bawah) **adalah** daftar yang dilewati (P1–P5, V1–V4, N1–N5, A1–A5, D1–D5, M1–M4, F1–F4).
Yang belum terjawab: format register per sesi vs gabungan (lihat §5), dan semua Q-ID di §6.

## 7. Next step

- [ ] Kerjakan baris prioritas: P2 (audit perangkat, bareng N4), N1 (jalankan benchmark), A1 (putuskan alias endpoint)
- [ ] Tiap baris yang terjawab: hapus dari §6, catat jawaban di work log + dokumen kanonik asal
- [ ] Putuskan format register: per sesi vs gabungan (lihat §5)
- [ ] `python3 scripts/verify_docs.py` → PASS penuh sebelum serah

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Semua fitur Lab | `test_prototype_contracts.py` (8 test) | Fitur ON tanpa toggle / OFF tetap memuat modul 2 MB |
| Register ini | `scripts/verify_docs.py` (`check_worklogs`) | Baris "dilewati" hilang sehingga klaim selesai jadi menyesatkan |
