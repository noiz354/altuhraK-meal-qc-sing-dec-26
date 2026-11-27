# 05 — Interface Contracts (Workflow step 6)

Template: `interface-contract.md` — netral framework, diamati.

## IC-01 — Layar & antrean (01..08, 15)

| Element/content | Control/aria | Validation/timing | Transition/persist/side | Permission/recovery | Responsive/inclusive |
|---|---|---|---|---|---|
| Q-grid Q1–Q4 | `role=radiogroup` + radio `aria-checked`, arrow nav | pilih Q sebelum kirim; error dekat grid | seleksi lokal; `pushAudit` saat tandai | Batal/Escape kembali fokus | 2×2 grid, 44px tap |
| Tombol `Tandai perlu revisi`/`Tetapkan rencana` | `button` 44px, focus ring terlihat | aktif bila prasyarat terpenuhi | `audit-list-01` + queue enqueue | interupsi → hash re-entry | kontras ≥4.5:1 |
| Antrean row | `role=status aria-live=polite` `N menunggu` | — | `localStorage` saja; retry → SINKRON | `Coba lagi` 44px | teks+bentuk, bukan warna saja |
| Nota tabel | `overflow-x:auto`, kolom angka mono kanan | `Perlu dicek` per field | draft lokal; total tidak final | Koreksi per baris | zebra, header --muted |

## IC-02 — Oven/retake/rantai/alert (09..14)
- Foto: dashed area + preview + `needs_review` chip saat evidence kosong.
- Rantai: `record_id` mono, `prev_hash` 12+…, `Verifikasi ulang` idempotent.

## AI-01 — QC foto (F01)

Lihat `06-ai-interaction-contract.md` (state pending/failed/needs_review/complete + pengendalian ketidakpastian).
