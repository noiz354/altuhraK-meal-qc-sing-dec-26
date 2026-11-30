# Selaraskan aplikasi dengan flow PDF referensi — 2026-11-30

Status: **Selesai untuk 5 aplikasi (owner, dapur, sekolah, sopir, public)** · Pemilik: agen (sesi Azhar)
Branch: `fix/pulihkan-fitur-tsx` · Basis: `origin/main` b309706 (setelah PR #9 TSX)
Sumber: `altuhraK-meal-qc-reference-ui-ux/flow/01-siswa … 07-admin.pdf` (7 PDF, 376 flow, 1 flow = 1 diagram urutan)

## 1. Tujuan

Mencocokkan aplikasi dengan flow PDF, lalu menutup celahnya. Langkah pertama: memastikan migrasi TSX (PR #9)
tidak menghilangkan fitur.

## 2. Temuan: regresi migrasi TSX (PR #9)

| Aplikasi | Sebelum (`ede880f` App.jsx) | Sesudah (App.tsx) | Yang hilang |
|---|---|---|---|
| sopir | 444 baris | 92 baris | hampir semua: urutan rute + ETA (PR #10), foto bukti, alasan ditolak, hitung ompreng, riwayat, tahapan, antrean offline; fase antar/jemput ditebak dari posisi `i % 2`; kirim `dibalikin` |
| owner | 173 | 222 | logo, judul pengaturan ramah, label status; muncul lagi istilah teknis ("Postgres", "Role: owner", "Top K") |
| dapur | 293 | 350 | bahasa ramah (muncul "needs_review (P4)", "rung", "policy", JSON nota); perbaikan offline PR #11 |
| sekolah | 204 | 234 | perbaikan antrean PR #11 (antre dulu, 409 tidak diantre ulang), pesan status Dihitung; muncul `window.confirm`/`prompt`, kode SC01/SC05/P4 |
| public | 104 | 86 | alur kode QR + tanggal makan (PR #11) |
| semua 7 | `import './design-tokens.css'` | tidak ada | warna DESIGN.md (hijau) tidak dimuat |

Sebab: TSX dibuat dari App.jsx versi lama sebelum PR #1/#10/#11 masuk; App.jsx dihapus di `536459f`, jadi
perubahan di file lama hilang tanpa konflik merge.

Bug tambahan PR #9: `VerdictSchema` (shared) menolak `verdict: "needs_review"` dari backend, sehingga unggah foto dapur
yang sukses (HTTP 200) tampil "gagal" dan masuk antrean ganda.

## 3. Perubahan

| Commit | Aplikasi | Isi |
|---|---|---|
| b7f14e8 | sopir + 7 PWA | layar Sopir lengkap dipulihkan; import tema di 7 `main.tsx`; test `test_pwa_loads_design_tokens` |
| e67f4e0 | sopir (PDF 05) | "Tiba di sekolah" = sinyal + suhu/foto/lokasi (custody PR #11: sopir tidak menandai diterima, `actor: sopir`); ringkasan "Periksa sebelum kirim"; keterangan wajib "Lainnya"; tahapan 5 langkah; lapor kendala jalan (tombol); selesai shift; tab Jadwal; alasan tolak + kurang ompreng jadi sinyal |
| 1341827 | owner (PDF 04) | label ramah + logo; 4 KPI; sisa Q1-Q4 nyata; status sopir per kiriman; sheet Tinjau (opsi + konfirmasi, tutup wajib catatan); sinyal lapangan (urut, saringan, dua tap, audit +1); `.btn`/`--primary-soft` gelap di 4 PWA |
| d33aa24 | dapur (PDF 03) + shared | skema verdict; ringkasan "Kirim bukti ke owner?"; suhu; galat foto di tombol; foto ulang + alasan; "Perlu verifikasi"; label saran AI + model/versi; kunci layar; hapus baterai palsu |
| 53a8bbd | sekolah (PDF 02) + dapur | terima + jumlah (kurang jadi sinyal); tidak diterima + alasan; ringkasan simpan sisa; antrean PR #11 + kirim ulang; sinyal tanpa `prompt()`; pantangan kode siswa; tanpa tombol Balikin (milik sopir); dapur offline PR #11 |
| 00dc16e | public (PDF 01 7.10, 7.13) | kode QR (juga `?kode=`), saring sekolah+tanggal, nomor laporan pendek; proxy `VITE_API_TARGET` |
| 034ecde | owner (merge main) | konflik dengan `f902789` (Norman: menu-plan/sinyal/pengalihan/insiden nyata). Versi Norman jadi dasar; kartu keputusan simulasi, KPI, panel sinyal dan status sopir dari 1341827 dibuang. Diterapkan ulang: logo, label pengaturan, status/sumber/urgensi dalam kata-kata, tanpa em dash/istilah teknis, sheet gelap, EN |

## 4. Bukti

```bash
PYTHONUTF8=1 PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 .venv/Scripts/python.exe -m pytest kitchen-qc/tests/test_ui_i18n_contracts.py kitchen-qc/tests/test_prototype_contracts.py -q --noconftest --rootdir kitchen-qc -o pythonpath=. -W ignore
```
Hasil: `72 passed`. `frontend/sopir`: `node --test src/flow.test.js` → pass 11, fail 0.
`npx tsc --noEmit` di owner, dapur, sekolah, sopir, public → exit 0. `scripts/sync_pwa_shared.py --check` → sinkron.

Uji browser end-to-end (backend :8022, data dev SPPG-CIBUBUR-01 2026-12-01):
1. Sopir :5177 → SDN Cibubur 03 → "Tiba di sekolah", suhu 48 → ringkasan → kirim. Backend: sinyal `sopir` "Tiba di sekolah · suhu makanan 48 °C (dicatat)"; status tetap `dikirim`; kartu "Menunggu konfirmasi sekolah", tahap 2 "Tiba".
2. Owner :5173 (sebelum merge main) → baris SDN Cibubur 03 "Sopir: tiba di sekolah"; Tinjau → "Tercatat"; sinyal → dua tap → "Ditindaklanjuti" (audit +1). Setelah merge 034ecde, Owner memakai versi Norman; dicek ulang di paragraf berikut.
3. Sekolah :5175 → "Sopir sudah tiba" → terima 118/120 → "Kekurangan 2 dilaporkan ke owner"; hitung Q1-Q4 10/15/30/45 → ringkasan → "Status: Dihitung, siap dijemput sopir".
4. Dapur :5174 → PIN → kirim tanpa foto → galat di tombol; dengan foto → ringkasan → "Bukti terkirim ke owner" + "Perlu verifikasi" (model belum dikonfigurasi).
5. Public :5176 `/?kode=6ad84` → sekolah SMPN 147 Jakarta + tanggal terisi → kirim → "Nomor laporan: 4F2DB2D9".

Setelah merge main (034ecde), backend dimulai ulang dari kode merge. Owner :5173 → kiriman SDN Cibubur 03 2026-12-01
menampilkan chip "Sisa Q4 45%" (dari hitungan sekolah langkah 3), usulan menu AI keyakinan 0.45 "Perlu ditinjau", dan
keputusan "Tindak lanjut: Ompreng diterima kurang 2 dari kiriman (118/120)" (sinyal sekolah langkah 3). Aduan orang tua
dari Public (langkah 5) tampil sebagai keputusan di kiriman SMPN 147 Jakarta.

## 5. Peta flow PDF → aplikasi

| PDF | Flow | Aplikasi | Ditutup di tugas ini |
|---|---|---|---|
| 01-siswa | 52 | sekolah (guru), public (orang tua) | pantangan kode siswa, aduan orang tua + QR |
| 02-sekolah | 66 | sekolah | 1.1-1.6, 2.1-2.5, 3.1-3.3, 4.1-4.6 (sebagian), 6.1, 8.6, 11.2, 11.6 |
| 03-dapur | 53 | dapur | 1.2, 1.4, 2.3-2.6, 4.1-4.4, 7.1, 9.3, 9.4, 11.4 |
| 04-owner | 68 | owner | versi Norman (f902789) + label ramah: 2.1-2.8, 3.1, 5.1-5.4, 6.1, 7.x (label), 8.1-8.7 |
| 05-sopir | 43 | sopir | 1.1-1.5, 2.1-2.5, 3.1-3.4, 4.1-4.7, 5.1-5.3, 6.1-6.3, 8.4, 8.5, 9.2, 9.5, 10.1 |
| 06-medis | 41 | medis | belum |
| 07-admin | 50 | admin | belum |

## 6. Keputusan

- Sopir dipulihkan utuh dari `ede880f` (TSX hanya kerangka); aplikasi lain digabung per fitur karena TSX PR #9 membawa
  tambahan (CCTV, flowGuard, skema).
- "Tiba" di sopir dibuat sebagai sinyal, bukan status, karena custody PR #11 melarang sopir menandai `diterima`.
  Sekolah yang mengonfirmasi jumlah. Tombol "Balikin" di sekolah dihapus: jemput ompreng (`dibalikkan`) milik sopir;
  `test_sekolah_returns_trays_with_backend_status` diperbarui ke aturan ini.
- Owner: saat merge, versi Norman (data nyata) dipilih di atas versi branch ini (data simulasi). Status sopir per kiriman
  (Sopir 5.3) ikut hilang; dicatat di §8.

## 7. Open question

- `Q-FLOW1` — endpoint keputusan owner (simpan pilihan Tinjau ke server + audit). Dampak: kartu "Tercatat" hilang saat muat ulang.
- `Q-FLOW2` — status sinyal "sudah ditindaklanjuti" belum disimpan di tabel `signals` (follow-up hanya menambah audit). Dampak: owner melihat sinyal lama sebagai baru setelah muat ulang.
- `Q-FLOW3` — ambang Kritis/Pantau/Aman per sekolah (PDF 04 9.3) belum ada angkanya (terkait D2). Tidak dikarang.
- `Q-FLOW4` — sumber "Tiba" sopir disimpan di perangkat (localStorage); di HP lain status tiba tidak terlihat sampai sekolah menerima.

## 8. Yang dilewati

- Medis (PDF 06, 41 flow) dan Admin (PDF 07, 50 flow) belum dicocokkan.
- Owner: status sopir per kiriman (Sopir 5.3) dan panel sinyal semua kiriman hilang saat merge dengan versi Norman; sinyal kini per kiriman terpilih.
- Sopir: peta offline (9.1), batas wilayah (9.4). Owner: grafik tren 7 hari (1.4), status Kritis/Pantau/Aman (9.3), laporan harian/pembayaran (10.x).
  Dapur: chef menyetujui hasil (10.1), auto-stop rekaman 9 detik (3.2). Sekolah: koreksi/hapus pantangan di server (belum ada endpoint).
- Uji foto dapur memakai gambar logo (bukan foto ompreng nyata) dan model belum dikonfigurasi, jadi hasil "Perlu verifikasi".
- `verify_docs.py` penuh (pytest semua + mermaid) tidak dijalankan: pytest penuh menghapus DB dev; hanya `--fast`.

## 9. Next step

- [ ] Cocokkan Medis (PDF 06) dan Admin (PDF 07).
- [ ] Endpoint keputusan owner + status tindak lanjut sinyal (Q-FLOW1/2).

## 10. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Sopir urutan rute | `frontend/sopir/src/flow.test.js` › `rute usulan sistem: ...` | kartu sopir tidak mengikuti rute |
| Sopir custody tiba | `frontend/sopir/src/flow.test.js` › `custody: sopir tidak pernah menandai diterima; ...` | sopir menerima sepihak, server menolak 403 |
| Sekolah status | `test_ui_i18n_contracts.py::test_sekolah_returns_trays_with_backend_status` | sekolah mengirim status salah / mengambil peran sopir |
| Tema DESIGN.md | `test_ui_i18n_contracts.py::test_pwa_loads_design_tokens` (7 aplikasi) | semua PWA kembali ke warna bawaan |
| Bahasa ramah | `test_ui_i18n_contracts.py::test_ui_text_has_no_developer_terms`, `::test_ui_text_has_no_em_or_en_dash` | istilah teknis tampil ke pengguna umum |
| EN/ID + jam + footer | `test_ui_i18n_contracts.py::test_pwa_lang_switch_wired`, `::test_pwa_clock_and_footer_used` | pemilih bahasa/jam/footer hilang |
| Skema verdict dapur | — (diuji manual di browser, belum ada test otomatis) | unggah sukses tampil gagal + antrean ganda |
