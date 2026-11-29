# FNN — <Nama Fitur>

> **Feature ID** FNN · **Spec** v0.1 · **Spec status** Draft · **Impl** SPEC_ONLY
> **Owner** TBD · **Diperbarui** YYYY-MM-DD · **Layar** <O01/SC02/D01/…>
> **Endpoint** `<METHOD /path>` · **Modul** `app/ml/mN_*.py`
> **Test** `<file test>` · **Golden set** <n kasus / belum>
> **Bergantung pada** <D-n, fitur lain>

## 1. Masalah & sasaran
<1 paragraf; ukuran keberhasilan>

## 2. Cerita pengguna
- Sebagai <aktor>, saya ingin <tujuan> agar <manfaat>.

## 3. Fungsional & acceptance criteria
- FR-1: <perilaku>
  - Given <kondisi eksak>, When <aksi>, Then <hasil eksak>.
- FR-2: <perilaku>
  - Given …, When …, Then … (nilai belum ada → `OPEN-QUESTION (D<n>)`).

## 4. Data model
`tabel(field tipe constraint, …)`

## 5. Antarmuka
- `METHOD /path` → kode status + bentuk respons.
- Event/webhook (bila ada) + signature.

## 6. Pemetaan provider gateway (ADR-0010)
<model/endpoint persis; P1>

## 7. Non-goals
- …

## 8. Open question
- `D<n>` / `Q-*` — pertanyaan, dampak, siapa yang memutuskan.

## 9. Verifikasi
- Golden set <n> kasus; metrik <…>.
- Test otomatis: <file>.
- Bukti demo: <path/screenshot>.

## 10. Pecahan tugas
- [ ] …
