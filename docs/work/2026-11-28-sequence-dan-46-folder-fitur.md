# Work log — Sequence diagram + 46 folder fitur

Tanggal: 2026-11-28 · Status: **Selesai (layar 01 penuh, 00 + 02–45 stub)**
Pemilik: agen · Terkait: `05-TRACEABILITY.md`, `REFERENCE-UTAMA.md`

## 1. Tujuan

User meminta sequence diagram apa yang perlu dibuat dari matriks 46 layar,
ditambah 1 folder per layar berisi spec, wireframe, end-to-end flow,
acceptance criteria, dan peran AI — mulai dari **layar 01** sebagai contoh nyata.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/SEQUENCE-BUILD-46-LAYAR.md` | BARU — urutan build 46 layar (mermaid sequence + tabel gelombang 1–8) |
| `docs/fitur-layar/_TEMPLATE/README.md` | BARU — template 5 berkas per folder layar |
| `docs/fitur-layar/01-audit-sisa-q1-q4/` (spec, wireframe, flow, acceptance-criteria, ai-role) | BARU — contoh lengkap diisi dari data nyata `mockup/index.html:117-300`, `mockup/app.js:126-175`, `01-FITUR-DAN-LAYAR.md` O01 |
| `docs/fitur-layar/{00,02-45}-*/` (45 folder, masing-masing 5 berkas stub) | BARU — stub terstruktur dari template, status SIMULASI dari `05-TRACEABILITY.md` |
| Folder 44, 45 | ditambah catatan LOCKED P4 (face server) dan P1 (provider alternatif) |

Tidak ada kode diubah.

## 3. Bukti

```bash
.venv/bin/python -m pytest kitchen-qc/tests -q
```

Hasil: **98 passed, 1 skipped in 7.01s**

```bash
python3 scripts/verify_docs.py --fast
```

Hasil: **PASS** — dokumen, link, spec, work log, traceability, flag, ikon, JS

```bash
ls docs/fitur-layar/*/ | wc -l
```

hasil: 47 folder `_TEMPLATE + 00..45` masing-masing 5 berkas

## 4. Keputusan

- Folder per **layar** (nomor = `#screen-NN`), bukan per Feature ID backend,
  karena user memerintahkan dari tabel layar 00–45. Feature ID (F01–F11)
  dicatat sebagai petakan di tiap spec.
- Hanya **layar 01** yang diisi penuh di sesi ini (sesuai "ayo lakukan dari fitur 1").
  45 folder lain stub terstruktur supaya urutan pengerjaan jelas dan tidak
  ada yang mengira kosong = tidak ada.
- Diagram build order memakai nilai demo/effort + dependency (Gel 1 adalah
  endpoint fondasi layar 18–25), bukan urutan nomor layar.

## 5. Open question

- Q-REF-1/Q-REF-2 dari REFERENCE-UTAMA tetap terbuka: apakah UI React dibangun.
- Isi penuh folder 00, 02–45 belum dikerjakan ("TODO" di tiap spec).
- Live verification flow layar 01 di browser (Playwright aliran penuh) belum jalan.

## 6. Yang dilewati

- Menulis 5 dokumen penuh untuk 45 layar lain — sengaja hanya layar 01.
  Alasan: user bilang "dari fitur 1" (satu fitur dulu). Dampak: stub TODO di 45 folder.
- Screenshot browser/performa rendering wireframe 01 — pola/disain diambil dari
  file HTML yang sudah ada, bukan render ulang.
- `verify_docs.py` penuh (pytest + mermaid render) — `--fast` saja yang dijalankan.

## 7. Next step

- [ ] Pilih folder berikutnya (disarankan 02 atau urutan Gel 1: 18–25 fondasi pasok) dan isi penuh 5 berkasnya.
- [ ] Padukan 2 open question Q-REF-1/Q-REF-2 bersama pemilik produk.
- [ ] Jalankan Playwright smoke 7 aliran di `PROMPT-MOCKUP-NO-API.md` §5.

## 8. Dampak per fitur

Tidak menyentuh kode, jadi tidak ada dampak runtime.

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Semua (dokumen saja) | `kitchen-qc/tests` (98 passed, 1 skipped) | Tidak ada jalur runtime berubah; bila sequence diagram menyesatkan, orang bisa membangun fitur dalam urutan salah — dicegah dengan § gelombang + § status di file sequence |
| Layar 01 (O01) | `node --check mockup/app.js` + `verify_docs.py --fast` | Bila acceptance criteria AC-05/AC-08 salah, audit tidak bertambah diam-diam — dikunci dengan tabel state di `flow.md` |
