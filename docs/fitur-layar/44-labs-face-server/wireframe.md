# Wireframe Final — Layar 44 — Labs Face recognition server

> Ekspektasi akhir: komposisi komponen final yang harus dipertahankan saat coding. Mockup di `mockup/index.html` `#44-labs-face-server` adalah titik awal sementara — struktur boleh berubah, prinsip ini tetap.

```mermaid
flowchart TB
    subgraph head["App bar + chip status"]
        H["Judul: Labs Face recognition server"]
        C["Chip: status / mode simulasi / advisory"]
    end
    subgraph main["Area utama (final-state)"]
        M["Konten inti layar"]
        D["Data real dari backend"]
    end
    subgraph aksi["Bar aksi"]
        B["Tombol primer 44px + sheet konfirmasi"]
    end
    subgraph audit["Audit trail"]
        A["pushAudit per aksi berat"]
    end
    head --> main --> aksi --> audit
```

## Prinsip final-state yang mengikat

| Prinsip | Keterangan |
|---|---|
| Token | `00-MASTER.md` — primary `#2563EB`, accent `#EA580C`, fg `#1E293B`, bg `#F8FAFC`, FAIL-teks `#B91C1C`, hint `#64748B` |
| Target sentuh | >= 44 px (48 dp Android, 24 CSS px web) |
| Fokus | `outline 2px var(--ring)`, offset 2px — `outline:none` dilarang |
| Feedback | Setiap aksi berat -> sheet konfirmasi (A1); toast hanya untuk ringan |
| Status tidak hanya warna | Chip selalu teks + ikon/bentuk |
| Bahasa | id-ID; istilah teknis Inggris boleh |
| Motion | 200-250 ms; hormati `prefers-reduced-motion` |
| Advisory | Setiap hasil AI menampilkan kalimat advisory verbatim |

## Responsive

| Lebar | Susunan |
|---|---|
| 1440 px | grid multi-kolom |
| 390 px | satu kolom; tombol CTA full-width; tidak ada horizontal overflow |
