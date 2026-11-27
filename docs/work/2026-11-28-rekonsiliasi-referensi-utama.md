# Rekonsiliasi Referensi Utama — 2026-11-28

Status: **Selesai** · Pemilik: agen
Terkait: `docs/REFERENCE-UTAMA.md` · `00-CONSTITUTION.md` · `05-TRACEABILITY.md` · `TECH-STACK-TERPASANG.md`

## 1. Tujuan

User meminta semua references (tech stack, UI/UX, prototipe dll) di folder ini
direkonsiliasi — yang terbaik diambil dan dijadikan referensi utama. Hasilnya:
satu dokumen kanonik `docs/REFERENCE-UTAMA.md`, bukan dua sistem desain baru.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/REFERENCE-UTAMA.md` | BARU — peta referensi T1–T6/U1–U8/R1–R3, isi referensi resmi §2, nasib tiap sumber §3, Q-REF-1/Q-REF-2 |
| `docs/work/2026-11-28-rekonsiliasi-referensi-utama.md` | BARU — work log ini |

Tidak ada perubahan kode. Tidak ada dokumen kanonik yang diubah.

## 3. Bukti

```bash
cd /home/norman2/ai-builder-cup-26-hackathon
.venv/bin/python -m pytest kitchen-qc/tests -q
```

Hasil: **98 passed, 1 skipped in 6.83s**

```bash
python3 scripts/verify_docs.py
```

Hasil: **PASS penuh** — dokumen, link, spec, work log, traceability, flag, ikon, JS, pytest (98 passed, 1 skipped), mermaid (56 blok, 0 gagal, 113 SVG).

```bash
grep -n "history.pushState\|location.hash" mockup/app.js | head -5
```

Hasil: hash routing **ada** (`mockup/app.js:48` `history.pushState({screen:k},"",hash)`),
jadi selisih D3 di `PROMPT-MOCKUP-SELARAS.md` **sudah dikerjakan** — dicatat di
REFERENSI-UTAMA §3.

```bash
grep -n "fetch(" mockup/*.js
```

Hasil: `mockup/api-client.js:55,88` saja — file klien opsional, tidak dipanggil alur
demo. Mockup = nol jaringan di alur demo, sesuai `PROMPT-MOCKUP-NO-API.md` §2.1.

```bash
grep -E "#2563EB|#F8FAFC|Fira Sans" mockup/styles.css docs/design-system/mockup.html
```

Hasil: token identik di `mockup/styles.css:3,6,17` dan `design-system/mockup.html:9,11,19`.

```bash
ls docs/inspiration/screenshots/ | wc -l
```

Hasil: **17 PNG**.

## 4. Keputusan

- **Satu referensi utama per bidang, bukan satu file raksasa:** tech stack resmi,
  UI/UX resmi, prototipe resmi, flag resmi — semua menunjuk ke dokumen kanonik
  yang sudah ada (`00-CONSTITUTION.md`, `04-UX-SPEC.md`, `FEATURE-FLAGS.md`).
  REFERENCE-UTAMA adalah indeks + keputusan, bukan dokumen baru ke-10 yang harus
  dibaca sebelum yang lain.
- **`mockup/` dan `docs/inspiration/` dipertahankan sebagai dua folder berbeda**
  dengan tugas berbeda (demo API vs klik-penuh tanpa jaringan). Alternatifnya
  (gabung jadi satu) dicatat sebagai Q-REF-2, bukan diputuskan diam-diam.
- **React/Next/Tailwind tetap terpasang tapi resmi tertunda** (Q-REF-1).
  Karena 98 test bergantung pada FastAPI murni, menambah build step React hari ini
  adalah keputusan product, bukan default.
- **D3 di `PROMPT-MOCKUP-SELARAS.md` dinyatakan sudah dikerjakan** berdasarkan
  bukti `history.pushState` di `mockup/app.js`. S1–S5 (`PROMPT-MOCKUP-NO-API.md` §1B)
  tetap berlaku sampai diperbaiki atau dijelaskan.

## 5. Open question

- `Q-REF-1` — Frontend React dibangun atau tetap prototipe HTML? Keputusan di
  REFERENCE-UTAMA §4. Dampak: `package.json` 529 MB+ tetap menganggur.
- `Q-REF-2` — Dua prototipe digabung atau tetap terpisah dengan token sama?
  Dampak: S3 (segmented control vs bottom nav) tidak bisa ditutup hari ini.

## 6. Yang dilewati

- Menjalankan ulang seluruh screenshot kedua prototipe di browser (butuh Playwright
  penuh). Bukti visual memakai file yang sudah ada di repo, bukan render baru.
- Membaca dua file riset penuh baris-per-baris (`TECH-STACK-NOV2026-RECOMMENDATION.md`,
  `RAW-MEDIA-MEASUREMENTS.md`); isinya diringkas dari T3/R2 dan dicatat sebagai ringkasan.

`python3 scripts/verify_docs.py` penuh **sudah dijalankan** setelah penulisan
REFERENCE-UTAMA: PASS penuh (pytest 98 passed, mermaid 56 blok 0 gagal).

## 7. Next step

- [x] `python3 scripts/verify_docs.py` — PASS penuh (dokumen + link + pytest + mermaid).
- [ ] Putuskan Q-REF-1 dan Q-REF-2 bersama pemilik produk; catat hasilnya di REFERENCE-UTAMA §4.
- [ ] Perbaiki atau beri penjelasan tertulis untuk S1–S5 di `PROMPT-MOCKUP-NO-API.md` §1B.

## 8. Dampak per fitur

Tugas ini tidak menyentuh kode, jadi tidak ada dampak runtime per fitur.

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Semua (dokumen saja) | `kitchen-qc/tests` (98 passed, 1 skipped) | Tidak ada jalur runtime berubah; bila REFERENCE-UTAMA menyesatkan, agent/peny_submit membaca sumber yang salah sebagai kanonik — dicegah dengan §3 nasib tiap sumber |
| Prototipe `docs/inspiration/` | `test_prototype_contracts::*` (dalam 98 test) | Kejelasan tugas vs `mockup/` hilang → prototipe ketiga atau sistem desain kedua bisa dibuat diam-diam |
