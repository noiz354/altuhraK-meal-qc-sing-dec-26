# 04 — Screen & State Inventory

Template: `screen-state-inventory.md` (Workflow step 5) — hanya state yang dipaksa alur.

| Surface/state ID | Goal/entry | Dependency | Applicable force → state | Recovery/next | Constraint | Contract |
|---|---|---|---|---|---|---|
| SS-01 / `screen-01` | Audit Q1–Q4 | — | First use → kosong: “Belum ada batch” + go | buat batch di 04 | reflow 360px `overflow-x:auto` | IC-01 |
| SS-02 / `screen-01` | Audit | pengambilan data | Memuat → skeleton + `aria-busy` | auto → live (800ms) | hormati reduced-motion | IC-01 |
| SS-03 / `screen-01` | Audit | koneksi | Galat → `Gagal memuat batch` + `Coba lagi` | retry memulihkan | pesan dekat sumber | IC-01 |
| SS-04 / `screen-01` | Quadrant detail | input | Validasi: tanpa foto → error dekat `Ambil foto`; tanpa Q → dekat Q-grid | perbaiki & kirim ulang | fokus ke field error | TF-01 |
| SS-05 / `screen-02` | Triase | sinyal kosong | Kosong → “Tidak ada sinyal masuk” | tunggu webhook/simulasi | — | TF-02 |
| SS-06 / `screen-07` | Antrean | bukti | Pending → `Menunggu sinkron 1/2` | `Sinkron semua` / offline | `role=status` | TF-02 |
| SS-07 / `screen-26-29` | Edu (F02/F07/F09…) | korpus hilang | Unsupported → `OPEN-QUESTION (D3/D13…)` + `Perlu verifikasi` | isi korpus / read-only | tidak invent angka | AI-01 |
| SS-08 / `screen-09` | Dapur QC | dimuat | Streaming → `Menilai foto…` + `aria-busy` | → verdict/gagal | jangan reuse width/height | AI-01 |
| SS-09 / `screen-09` | Dapur | bukti | Complete → foto + `PASS/WARN/FAIL` + confidence/model/prompt/evidence | lanjut ke keputusan | warna+teks+ikon | AI-01 |

## Omission Review
| Potential state | Why not applicable | Risk if wrong | Gate |
|---|---|---|---|
| KTP/SIM verifikasi operator | Tak ada di lingkup; P4 | Klaim biometrik palsu | spec K2 |
| Pembayaran nyata supplier | Stub tanpa payment | Klaim uang hilang | never (mockup only) |
| Dokumen `sisa juli = durasi asli` | Delay adalah rencana/nyata perbedaan hari, bukan durasi total | Salah baca timeline | terminologi di 02 |
