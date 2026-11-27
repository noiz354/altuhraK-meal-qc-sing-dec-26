# Public — Link Publik / Orang Tua (Browser)

Status: **Spec** · Aktor: Orang tua (`docs/01-PRODUCT-SPEC.md:35`).
Perangkat: browser apa pun. Bentuk: **halaman form aduan** lewat tautan/QR publik —
bukan aplikasi (`docs/01-PRODUCT-SPEC.md:24-25`).

## Layar

| Layar | Tujuan | AC lulus |
|---|---|---|
| Form aduan | Kirim laporan gejala/keluhan | Kategori + severity terlihat setelah kirim |
| Konfirmasi aduan | Bukti laporan tercatat | `record_id` + status antrean |

## Endpoint yang dipakai

`POST /v1/batches/{id}/signals`, `POST /v1/batches/{id}/incidents`,
`POST /v1/batches/{id}/signals/{id}/follow-up`.

## Tech stack (folder ini)

| Lapisan | Pilih | Alasan |
|---|---|---|
| Framework | **PWA React 19 + Vite** — satu halaman form | Tanpa login; browser lama tetap buka |
| QoL | Form 2 field (gejala+lokasi), kirim 1 tap; tanpa daftar | Risiko akses = username/password |
| Aksesibilitas | Label Indonesia; status selalu teks+warna | P4 WCAG; `00-MASTER.md` token |
| Storage | Tanpa IndexedDB persisten; antrean hanya saat submit | Form satu kali pakai |

## Batasan

- Tanpa akun = tanpa PII anak; sinyal sumber "orang tua" (`02-DOMAIN-SPEC.md §5 SIGNAL`).
- Triase kanal F08 (cluster ≥3 gejala sama dalam 24 jam → outbreak sospeksi).

## Lokasi referensi

- Aktor: `docs/01-PRODUCT-SPEC.md:35` · scope `docs/01-PRODUCT-SPEC.md:24-25`
- Layar terkait: `design-system/01-FITUR-DAN-LAYAR.md:304` (X01 alert+eskalasi)
- Fitur: F08 PARTIAL (`specs/F08-complaint-triage.md:3`); F10 eval untuk kualitas triase
