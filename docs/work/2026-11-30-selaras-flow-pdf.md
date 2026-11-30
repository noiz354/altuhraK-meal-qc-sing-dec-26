# Selaraskan aplikasi dengan flow PDF referensi — 2026-11-30

Status: **Berjalan** · Pemilik: agen (sesi Azhar) · Basis: `origin/main` b309706 (setelah PR #9 TSX)
Sumber: `altuhraK-meal-qc-reference-ui-ux/flow/01-siswa … 07-admin.pdf` (7 PDF, 376 flow, 1 flow = 1 diagram urutan)

## 1. Tujuan

Mencocokkan 7 aplikasi (owner, dapur, sekolah, sopir, admin, medis, public) dengan flow PDF,
lalu menutup celahnya. Langkah pertama: memastikan migrasi TSX (PR #9) tidak menghilangkan fitur.

## 2. Temuan: regresi migrasi TSX (PR #9)

| Aplikasi | Sebelum (`ede880f` App.jsx) | Sesudah (App.tsx) | Yang hilang |
|---|---|---|---|
| sopir | 444 baris | 92 baris | hampir semua: urutan rute + ETA (PR #10), foto bukti, alasan ditolak, hitung ompreng, geofence, riwayat, tahapan, antrean offline; fase antar/jemput ditebak dari posisi `i % 2`; kirim `dibalikin` (status tidak dikenal backend) |
| owner | 173 | 222 | logo, pengaturan AKG/batas, keadaan kosong "Belum ada kiriman hari ini" (39 teks lama hilang) |
| dapur | 293 | 350 | masuk wajah/sidik jari, APD & 5 foto berkala, info interval live (37 teks) |
| sekolah | 204 | 234 | kolom kode sekolah/siswa, antrean kirim, pesan gagal (31 teks) |
| public | 104 | 86 | alur kode QR batch, tanggal makan (6 teks) |
| admin, medis | 102 / 83 | 127 / 111 | 1 teks masing-masing |
| semua 7 | `import './design-tokens.css'` | tidak ada | warna DESIGN.md (hijau) tidak dimuat |

Sebab: TSX dibuat dari App.jsx versi lama (sopir 59 baris) sebelum PR #1/#10 masuk; saat merge, file App.jsx dihapus
(`536459f`) sehingga perubahan di file lama hilang tanpa konflik.

## 3. Perubahan (belum di-commit)

| File | Perubahan |
|---|---|
| `frontend/sopir/src/App.tsx` | dipulihkan dari `ede880f:frontend/sopir/src/App.jsx` (+ `// @ts-nocheck`) |
| `frontend/*/src/main.tsx` (7) | `import "./design-tokens.css"` dikembalikan |

## 4. Bukti

```bash
PYTHONUTF8=1 PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 .venv/Scripts/python.exe -m pytest kitchen-qc/tests/test_ui_i18n_contracts.py kitchen-qc/tests/test_prototype_contracts.py -q --noconftest --rootdir kitchen-qc -o pythonpath=. -W ignore
```
Hasil: `65 passed`. `frontend/sopir`: `node --test src/flow.test.js` → pass 10, fail 0; `npx tsc --noEmit` → exit 0.
Browser :5177: daftar tugas lengkap kembali, urutan rute + "Tiba ±06:03 · batas 11:00" tampil.

## 5. Peta flow PDF → aplikasi (ringkas)

| PDF | Flow | Aplikasi utama |
|---|---|---|
| 01-siswa | 52 | sekolah (guru), public (orang tua) — siswa tidak memakai aplikasi, hanya kode `siswa_ref` |
| 02-sekolah | 66 | sekolah |
| 03-dapur | 53 | dapur |
| 04-owner | 68 | owner |
| 05-sopir | 43 | sopir |
| 06-medis | 41 | medis |
| 07-admin | 50 | admin |

Celah Sopir terhadap PDF 05 (setelah pemulihan): suhu saat tiba (2.4, 8.3), keterangan bebas untuk "Lainnya" (4.6),
ringkasan konfirmasi jumlah/alasan/foto/lokasi sebelum kirim (4.7), tahapan 5 langkah Antar → Tiba → Jemput → Kembali → Selesai (6.1; kini 4),
jadwal mingguan (8.5), lapor kendala jalan "macet 30 menit" (9.2), "Selesai shift" (9.5), peta offline (9.1), batas wilayah (9.4).

## 6. Keputusan

- Sopir dipulihkan utuh dari `ede880f` karena versi TSX hanya kerangka dengan bug status; aplikasi lain tidak ditimpa
  karena TSX-nya membawa tambahan baru.
- Ditambah test `test_pwa_loads_design_tokens` supaya import tema tidak hilang diam-diam lagi.

## 7. Open question

- `Q-FLOW1` — fitur lama owner/dapur/sekolah/public: dipulihkan ke TSX atau memang sengaja dibuang di PR #9? Dampak:
  login passkey dapur, APD, AKG, alur QR orang tua tidak ada di aplikasi. Yang memutuskan: Norman + Azhar.
- `Q-FLOW2` — urutan prioritas 376 flow PDF: mana yang wajib untuk demo. Yang memutuskan: tim.

## 8. Yang dilewati

- Fitur yang hilang di owner/dapur/sekolah/public belum dipulihkan: TSX baru juga membawa tambahan (flowGuard, Zod, CCTV),
  jadi perlu digabung per fitur, bukan menimpa file. Menunggu keputusan tim.
- Pencocokan rinci 376 flow untuk 6 aplikasi selain sopir belum dikerjakan.

## 9. Next step

- [ ] Keputusan: pulihkan fitur lama ke TSX baru per aplikasi (gabung, bukan timpa).
- [ ] Matriks flow → layar per aplikasi, lalu tutup celah per aplikasi.

## 10. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Sopir urutan rute | `frontend/sopir/src/flow.test.js` › `rute usulan sistem: ...` | kartu sopir tidak mengikuti rute |
| Tema DESIGN.md | `test_ui_i18n_contracts.py::test_pwa_loads_design_tokens` (7 aplikasi) | semua PWA kembali ke warna bawaan |
| EN/ID + jam + footer | `test_ui_i18n_contracts.py::test_pwa_lang_switch_wired`, `::test_pwa_clock_and_footer_used` | pemilih bahasa/jam/footer hilang |
