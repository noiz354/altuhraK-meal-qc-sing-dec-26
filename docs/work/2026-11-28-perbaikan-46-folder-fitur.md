# Perbaikan 46 folder fitur — dari stub generik menjadi ekspektasi akhir

Tanggal: 2026-11-28 · Status: **Selesai**
Pemilik: agen · Terkait: `05-TRACEABILITY.md`, `REFERENCE-UTAMA.md`

## 1. Tujuan

User menilai 46 folder `docs/fitur-layar/` terlalu generik: isinya
"seperti mockup saat ini" (data lokal, `S.audit`, `localStorage`). Yang harus
diisi adalah **tujuan akhir (ekspektasi hasil akhir di mana user menggunakan
aplikasinya)**, sedangkan mockup adalah **titik awal sementara** agar coding agent
bisa melihat hasil sementara sementara sebelum backend nyata ada.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/fitur-layar/{00..45}-*/spec.md` (46 file) | Ditulis ulang: § "Kondisi akhir yang diharapkan" (final user experience) sebagai bagian utama; mockup menjadi § "Titik awal (mockup sementara)" kecil. Field: layar `#screen-NN`, feature ID, aktor, tujuan akhir. §4 Batasan konstitusi P1/P4/P5 + pola A1/A3/A4 sekarang eksplisit per folder |
| `docs/fitur-layar/{00..45}-*/wireframe.md` (46 file) | Ditulis ulang ke komposisi final-state (App bar → area utama → bar aksi → audit trail) + prinsip final-state yang mengikat (token, target sentuh 44 px, fokus 2px, sheet konfirmasi, advisory, bahasa id-ID, motion 200–250 ms) |
| `docs/fitur-layar/{00..45}-*/flow.md` (46 file) | Sequence diagram ditulis ulang untuk aplikasi JADI: `Frontend (jadi) → Backend FastAPI → DB + Audit → aivokey`; ditambah tabel "Perbedaan dengan mockup saat ini" (sumber data, audit, antrean, AI, jaringan) per layar |
| `docs/fitur-layar/{00..45}-*/acceptance-criteria.md` (46 file) | Header menjadi "AC (Final-State)"; kolom Given/When/Then dipertahankan dengan nilai eksak; ditambah tabel verifikasi "Mockup vs Final" |
| `docs/fitur-layar/{00..45}-*/ai-role.md` (46 file) | Parameter `model + peran + lokasi pemanggilan backend + gate needs_review`; untuk layar tanpa AI ditegaskan "TIDAK ADA — murni input manusia", untuk LOCKED (44/45) penolakan berbasis P4/P1 |
| `docs/work/2026-11-28-sequence-dan-46-folder-fitur.md` | Bertambah § "Perbaikan 2026-11-28 malam" |
| `docs/SEQUENCE-BUILD-46-LAYAR.md` | Bertambah catatan framing final-state di header |

Tidak ada kode diubah.

## 3. Bukti

```bash
.venv/bin/python -m pytest kitchen-qc/tests -q
```

Hasil: **98 passed, 1 skipped**

```bash
python3 scripts/verify_docs.py --fast
```

Hasil: **PASS** — dokumen, link, spec, work log, traceability, flag, ikon, JS

Per Folder sekarang merujuk baris nyata `mockup/index.html` + `mockup/app.js` +
`demo-data.js` per layar (bukan `…` generik).

## 4. Keputusan

- Folder berisi **ekspektasi akhir** (final user experience dengan backend nyata).
  Mockup sekarang bagian kecil "titik awal" di tiap spec.
- Untuk layar yang memang tidak memakai AI (kebanyakan form, antrean, rantai),
  `ai-role.md` menegaskan "TIDAK ADA" — bukan dikosongkan.
- Untuk 44/45 (LOCKED), isinya adalah penolakan beralasan berbasis Konstitusi
  (P4 untuk face server, P1 untuk provider alternatif), bukan rencana build.

## 5. Open question

- Playwright smoke aliran 0–6 (`PROMPT-MOCKUP-NO-API.md` §5) belum dijalankan — dicatat sebagai next step.
- Keterbacaan path `mockup/app.js` di `spec.md` adalah **titik awal**; setelah backend ada, path itu digantikan endpoint nyata.

## 6. Yang dilewati

- Menulis ulang sequence diagram utama di `SEQUENCE-BUILD-46-LAYAR.md` baris per baris —
  hanya header yang diperbarui dengan framing final-state. Dampak: diagram lama masih dapat dibaca; pemetaan mockup->final ada di tiap folder `flow.md`.
- Render ulang screenshot wireframe per layar — pola diambil dari `mockup/index.html` yang sudah ada.
- `verify_docs.py` penuh (mermaid render) — hanya `--fast` yang dijalankan.

## 7. Next step

- [ ] Jalankan Playwright smoke aliran penuh §5 `PROMPT-MOCKUP-NO-API.md` (alur 0–6).
- [ ] Pilih layar prioritas berikutnya (disarankan 09 QC foto — satu-satunya yang BUILD) dan validasi AC-nya terhadap backend nyata.

## 8. Dampak per fitur

Tidak menyentuh kode, jadi tidak ada dampak runtime.

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Semua (dokumen saja) | `kitchen-qc/tests` (98 passed, 1 skipped) | Tidak ada jalur runtime berubah; framing final-state kini terdokumentasi agar coding agent tidak menyamakan mockup dengan produk jadi |
| Layar 01 (O01) | `node --check mockup/app.js` + `verify_docs.py --fast` | AC-5 soal sheet/konfirmasi adalah jangkar; bila framing salah, sheet dianggap fitur final padahal hanya pola A1 perilaku |
