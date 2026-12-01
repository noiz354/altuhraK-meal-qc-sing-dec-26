# 06 — SDD Process

Status: **Draft baseline** · Versi 1.0 · Diperbarui 2026-11-27
Berlaku untuk semua dokumen di `docs/`.

## 1. Hierarki & otoritas

Bila dua dokumen bertentangan, yang lebih atas menang:

1. `00-CONSTITUTION.md` — prinsip P1–P6 (amandemen eksplisit).
2. `02-DOMAIN-SPEC.md` — invarian I1–I10.
3. `01-PRODUCT-SPEC.md` — lingkup, metrik, non-goals.
4. `03-ARCHITECTURE-SPEC.md` — kontrak, keamanan, data.
5. `04-UX-SPEC.md` + `design-system/` — UX yang mengikat.
6. `specs/F01..F11` — perilaku per fitur + AC.
7. `FEATURE-FLAGS.md` — eksperimen.
8. `research/` — bukti/riset (tidak mengikat).
9. `archive/` — sejarah (tidak boleh jadi acuan).

Konflik tidak diselesaikan diam-diam: catat di `05-TRACEABILITY.md` §5.

## 2. Status

| Status | Arti | Syarat |
|---|---|---|
| Draft | ditulis, belum direview | — |
| Review | sedang dibaca pemilik produk/teknis | — |
| Approved | disetujui untuk dibangun | AC eksak, data, non-goals, open Q |
| Build | sedang diimplementasikan | test mulai ada |
| Verified | AC lulus + bukti | test + golden set + traceability |
| Deprecated | digantikan | link pengganti |

Status spec dan status implementasi **berbeda**. Spec F02 bisa `Approved` sementara
implementasi `PARTIAL`. Keduanya dicatat di `05-TRACEABILITY.md`.

## 3. Anatomi spec fitur

Gunakan `specs/_TEMPLATE.md`. Wajib ada:

1. Metadata: ID, versi, status, owner, layar, endpoint, test, dependensi.
2. Masalah & sasaran (1 paragraf, terukur).
3. Cerita pengguna (aktor + tujuan).
4. Fungsional + **AC Given/When/Then dengan nilai eksak** (P5).
5. Data model (field, tipe, constraint).
6. Antarmuka (endpoint/event, kode status).
7. Pemetaan penyedia (provider terdaftar, kemampuan, dan model persis dari registry).
8. Non-goals.
9. Open question (`D<n>`/`Q-*`) + dampak.
10. Verifikasi (golden set, test, metrik).
11. Pecahan tugas (checklist).

Tanpa AC eksak, spec tidak boleh `Approved`.

## 4. Definition of Ready (DoR)

- [ ] Masalah & aktor jelas; ada bukti (riset/requirement).
- [ ] AC memakai nilai eksak (angka, kode status, field) atau `OPEN-QUESTION`.
- [ ] Data model + kontrak API ditulis.
- [ ] Non-goals eksplisit.
- [ ] Dependensi & open question tercatat.
- [ ] Layar/komponen UX yang terlibat disebut.
- [ ] Rencana test + golden set (≥20) ditulis.

## 5. Definition of Done (DoD)

- [ ] Semua AC lulus; test otomatis ada dan lulus.
- [ ] Golden set ≥20 kasus (P5) dievaluasi; hasil dicatat.
- [ ] Tidak ada test yang menyentuh jaringan.
- [ ] Tanpa evidence → `needs_review` (invariant I2).
- [ ] Strip advisory tampil (I3).
- [ ] Tidak ada PII/wajah siswa (I4).
- [ ] Baris traceability + status diperbarui.
- [ ] Tidak ada open question yang memblokir rilis.
- [ ] Yang dilewati tercatat di md: work log §6 “Yang dilewati” diisi (atau
  “Tidak ada — semua langkah terverifikasi di §3”), dan/atau baris di
  `docs/work/YYYY-MM-DD-yang-dilewati.md` §6.
- [ ] Dokumentasi UX/arsitektur diperbarui bila berubah.

Untuk lomba, DoD minimum: AC demo lulus, test lulus, tidak ada klaim FAKE yang
disembunyikan. Status tetap `Verified` hanya untuk yang benar-benar diuji.

## 6. Perubahan

1. **Spec fitur**: edit file di `specs/`, naikkan versi, catat perubahan di commit/PR.
2. **Konstitusi**: butuh amandemen tertulis + alasan; tambahkan baris di §Daftar perubahan.
3. **Arsitektur**: buat ADR baru (`adr/NNNN-*.md`) sebelum mengubah kontrak.
4. **UX/token**: perubahan di `design-system/` + catat dampak di `04-UX-SPEC.md`.
5. **Traceability**: setiap perubahan status/endpoint/test wajib memperbarui `05-TRACEABILITY.md`.
6. **Fitur lab baru**: tidak ada flag — catat status di `05-TRACEABILITY.md` dan pastikan modul berat lewat `import()` lazy (lihat AGENTS.md §3A).
7. **Work log**: setiap tugas menulis `docs/work/YYYY-MM-DD-<slug>.md` (template tersedia);
   jawaban chat bukan dokumentasi.

## 7. Bukti & kejujuran

- Angka harus punya sumber (test, pengukuran, dokumen). Tanpa sumber → `OPEN-QUESTION`.
- Dilarang menaikkan status karena “hampir jalan”; `PARTIAL` tetap `PARTIAL`.
- `FAKE`/seed wajib berlabel “data simulasi”.
- Klaim arsip tidak boleh dipakai sebagai klaim produk.
- **Yang dilewati wajib dicatat** (aturan `AGENTS.md` §7): tiap kalimat “saya lewati /
  tidak sempat / belum diverifikasi / hanya simulasi” di jawaban chat harus punya baris
  di work log §6 atau register `yang-dilewati.md`. Tanpa baris di md, klaim “selesai”
  tidak sah — checker `verify_docs.py` menolak work log tanpa §“Yang dilewati”.

## 8. Review checklist

- [ ] AC bisa dieksekusi tanpa tafsir.
- [ ] Endpoint/kode status cocok dengan `03-ARCHITECTURE-SPEC.md`.
- [ ] Layar cocok dengan `design-system/` (token, state, target sentuh).
- [ ] Open question punya ID + dampak.
- [ ] Traceability diperbarui.
- [ ] Yang dilewati tercatat (work log §6 / `yang-dilewati.md`); tidak ada
  “selesai” tanpa baris yang dilewati.
- [ ] Tidak ada duplikasi dokumen baru; pakai file yang ada.

## 9. Struktur folder

```
docs/
  00-CONSTITUTION.md         prinsip
  01-PRODUCT-SPEC.md         apa/untuk siapa
  02-DOMAIN-SPEC.md          entitas/invarian
  03-ARCHITECTURE-SPEC.md    kontrak/keamanan/data
  04-UX-SPEC.md              UX yang mengikat
  05-TRACEABILITY.md         status + bukti + drift
  06-SDD-PROCESS.md          file ini
  (feature flag dihapus 2026-12-01 — registry tidak ada)
  work/                      work log per tugas (YYYY-MM-DD-slug)
  specs/                     F01–F11 + SEQUENCES + template
  adr/                       keputusan arsitektur
  design-system/             token/komponen/16 layar
  research/                  riset + pengukuran + prompt
  archive/                   dokumen lama (read-only)
  inspiration/               prototipe demo
  diagrams/                  SVG hasil render
  raw/                       media mentah
```

## 10. Perintah verifikasi

```bash
.venv/bin/python -m pytest kitchen-qc/tests -q
./render-diagrams.sh
python3 scripts/verify_docs.py        # penuh
python3 scripts/verify_docs.py --fast # tanpa pytest/mermaid
node --check docs/inspiration/app.js
python3 -m http.server 8765   # buka /docs/inspiration/
```

## 11. Peran

| Peran | Tanggung jawab |
|---|---|
| Product owner | `01`, prioritas, flag |
| Tech lead | `02`/`03`, ADR, kontrak |
| Design lead | `04`, `design-system/` |
| QA | golden set, AC, `05` |
| Semua | kejujuran status + open question |
