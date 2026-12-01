# 04 — UX Spec: Meal QC

Status: **Draft baseline** · Versi 1.0 · Diperbarui 2026-11-27
Sumber kanonik: `design-system/00-MASTER.md` (token/komponen), `design-system/01-FITUR-DAN-LAYAR.md`
(16 layar + AC), `research/RAW-MEDIA-MEASUREMENTS.md` (bukti visual), `inspiration/` (prototipe).

Dokumen ini adalah **kontrak UX**: aturan yang mengikat implementasi. Detail visual ada di
design system; jangan menyalin token ke tempat lain.

## 1. Prinsip

1. **Bukti dulu, baru dekorasi.** Layout mengikuti alur audit → triase → keputusan.
2. **Satu tindakan utama per layar**, tombol besar (≥44 px; Dapur 64 px untuk tangan basah).
3. **AI advisory** selalu berlabel; confidence + evidence terlihat; `needs_review` bukan kegagalan.
4. **Status tidak pernah hanya warna** — selalu teks/ikon (P4, WCAG).
5. **Offline terlihat**: antrean tidak disembunyikan di menu.
6. **Tanpa PII siswa**: pseudonim `siswa_ref`, foto frame talam.

## 2. Token (kanonik)

| Peran | Hex | Catatan |
|---|---|---|
| Primary | `#0B5D45` | 7,88:1 di putih ✓ — tema banner 2026-11-29 |
| Accent / CTA (neon banner) | `#4ADE80` | 8,5:1 dengan `#052E1F` ✓ — hanya isi tombol / aksen di permukaan gelap |
| Accent ink | `#0E6B4F` | 6,49:1 di putih ✓ — teks/garis aksen di permukaan terang |
| Brand gelap (header/sidebar) | `#07362A` → `#031E18` | putih 13,37:1 ✓ |
| Foreground | `#16302A` | 13,39:1 di `#F6FAF8` ✓ |
| Muted foreground | `#4B635B` | 6,49:1 di putih ✓ |
| Background / Card | `#F6FAF8` / `#FFFFFF` | |
| Border | `#DCE6E1` | garis, bukan teks |

Sumber dan pengukuran: `docs/research/REFERENSI-UI-UX-BANNER.md` §2; tabel lengkap `design-system/00-MASTER.md` §3.
| Destructive | `#DC2626` | 4,83:1 di putih ✓ |
| FAIL text | `#B91C1C` | **koreksi** dari `#DC2626` (3,95:1 gagal) |
| Hint/placeholder | `#64748B` | **koreksi** dari `#94A3B8` (2,56:1 gagal) |
| PASS / WARN / INFO | `#DCFCE7`+`#15803D` / `#FEF3C7`+`#B45309` / `#E0F2FE`+`#1E293B` | semua ≥4,5:1 |

Aturan: hex mentah dilarang di komponen; pakai token. Aksen hanya untuk fill/ikon/garis —
bukan teks kecil (lihat §7).

## 3. Tipografi

Fira Sans (UI) + Fira Code (mono), dimuat lokal (bukan CDN). Fallback: Inter/system.

| Peran | Ukuran/bobot |
|---|---|
| H1 layar | 24/700 |
| H2 seksi | 16/600 |
| H3 | 15/700 |
| Body | 14/400, line-height 1.5 |
| Label | 12/600 |
| Hint/advisory | 12/400, `#64748B` |
| Mono | 13/600 (ID, hash, metrik) |

Bukti pengukuran referensi: body 11,5–13,7 pt setara; judul showcase 39–45 pt; rasio judul:body
3–5×. Token di atas sengaja lebih besar dari referensi karena dipakai di dapur terang.
**Angka metrik memakai mono** agar kolom sejajar.

## 4. Layar

Namespace: `O` owner, `SC` sekolah, `D` dapur, `A` auditor, `X` lintas.
Kode `F01–F10` **hanya** untuk fitur.

```mermaid
flowchart LR
  subgraph Owner
    O1["O01 Audit Q1–Q4"] --> O2["O02 Triase sinyal"] --> O3["O03 Keputusan menu"]
  end
  subgraph Sekolah
    SC1["SC01 Terima"] --> SC2["SC02 Hitung sisa"] --> SC3["SC03 Balikin"]
    SC4["SC04 Antrean offline"] ~~~ SC5["SC05 Pantangan"] ~~~ SC6["SC06 Onboarding"]
  end
  subgraph Dapur
    D1["D01 QC foto"] --> D2["D02 Foto ulang"]
    D3["D03 APD/timelapse"] ~~~ D4["D04 Nota OCR"]
    D5["D05 Live pantau"]
  end
  O1 -.-> D1
  SC2 -.-> O1
  X1["X01 Alert + eskalasi"] -.-> O2
```

| Layar | Tujuan | Status kode |
|---|---|---|
| O01–O03 | Audit sisa, triase sinyal, keputusan menu | PARTIAL (prototipe; API hanya F01) |
| SC01–SC06 | Siklus ompreng, antrean, pantangan, onboarding | MISSING |
| D01–D02 | QC foto + retake | **BUILD** (API F01) |
| D03–D04 | APD/timelapse, nota OCR | MISSING |
| D05 | Live pantau dapur (rung, antrean, burst 60 dtk) | MISSING — spec F11 (`specs/F11-CLIENT-ADAPTATION.md` §6, 7 state) |
| A01–A02 | Sidak, verifikasi rantai audit | PARTIAL (hash chain ada, UI belum) |
| X01 | Alert + eskalasi | MISSING (ambang N OPEN) |

Detail komponen + AC per layar: `design-system/01-FITUR-DAN-LAYAR.md`. Jangan menduplikasi AC
di sini; perubahan AC dilakukan di file itu dan dicatat di `05-TRACEABILITY.md`.

**Wireframe 17 layar (low-fi, satu kartu per layar):** `design-system/wireframes.html`.
Isinya struktur + keadaan wajib + satu aksi utama per layar; angka dan label diambil dari
file AC di atas, bukan dikarang. Wireframe **bukan** visual final — warna/token tetap di
`design-system/00-MASTER.md`.

## 5. State wajib

| Keadaan | Aturan | Bukti |
|---|---|---|
| Kosong | ikon + satu kalimat + satu aksi | 8.36.12 state, design system §6.12 |
| Memuat | skeleton + `aria-busy="true"`, bukan spinner | 8.36.06 skeleton |
| Galat | pesan dekat sumber + `Coba lagi` | 8.36.06 input error |
| `needs_review` | chip “Perlu verifikasi” + alasan gate; aksi owner tetap aktif | `ai_contract.gate()` |
| Offline | chip `MENUNGGU SINKRON`/`SINKRON`/`GAGAL`, antrean terlihat, retry 2× | design system §6.8; IndexedDB |
| Retake | alasan spesifik (`blur`, gelap, resolusi) + satu tindakan | D02 |
| Pemantauan | label **"Pemantauan — bukan bukti QC"** + chip rung (`L4`…`L0b`); tombol "Analisis frame ini" hanya bila long edge ≥ 480 | F11 FR-7; I11 |

### 5.1 State D05 (live pantau)

| State | Teks | Aksi |
|---|---|---|
| Belum aktif | "Belum ada kamera" | Pilih kamera |
| Mengukur | "Mengukur jaringan…" | — |
| Aktif `L4`–`L0a` | "Pemantauan · `L2` · tiap 20 dtk" | Hentikan |
| Tertunda `L0b` | "Menunggu sinyal · N frame di antrean" | Lihat antrean |
| Kamera gagal | "Kamera tidak terjangkau" | Coba lagi (hitung mundur) |
| Burst MJPEG | "Lihat langsung · 60 dtk" + hitungan | Hentikan |
| `monitoring_only` | "Pemantauan — bukan bukti QC" | Analisis frame ini (bila resolusi cukup) |

### 5.2 Autentikasi staf (passkey)

| Aspek | Aturan |
|---|---|
| Metode | PIN perangkat (fallback) + **passkey WebAuthn** (Face ID/fingerprint) |
| Friksi | Satu tombol besar “Buka dengan wajah/jari” (≥64 px), tanpa mengetik |
| Privasi | Template biometrik tetap di perangkat; server hanya public key. **Tidak ada** foto/wajah di server |
| Keamanan | Sesi per perangkat; revoke credential saat kehilangan; audit login |
| Ditolak | Face recognition di server (ADR-0007, P4), model wajah lokal (P1) |
| Demo | Flag `passkey_login` OFF; layar kunci Dapur mensimulasikan 0,9 dtk |

## 6. Motion & aksesibilitas

- Motion 2/10: hover 150–200 ms, sheet 250 ms `cubic-bezier(.2,0,0,1)`, baris baru 300 ms.
- `prefers-reduced-motion` mematikan animasi.
- Target sentuh ≥44 px (web 24 px minimum), jarak ≥8 px; Dapur 64 px.
- Focus ring 2 px `--ring` (`#0B5D45`; di area gelap `--accent`), offset 2 px; dilarang `outline:none`.
- Ikon Phosphor (kanonik); SVG, bukan emoji; dekoratif `aria-hidden`.
- Badge async: `role="status" aria-atomic="true"` + teks bermakna.

## 7. Kontras — aturan adopsi

Dari `research/RAW-MEDIA-MEASUREMENTS.md`:

- Token kita lolos AA: primary 5,17 · success 5,02 · warning 5,02 · destructive 4,83.
- Aksen referensi (foto/ilustrasi) 1.787/2.922 area < 4,5:1 → **jangan** dipakai sebagai teks.
- Elemen UI datar 78/101 lolos 4,5:1; gradien 365/611 pada stop terbaik.
- Aturan: aksen hanya fill/ikon; teks kecil selalu token netral.

## 8. Pola A1–A5 (bukti 37 video)

| Pola | Bukti | Penerapan |
|---|---|---|
| A1 Sheet + aksi + sukses | 8.32.59, 8.34.34 (1), 8.36.14 | konfirmasi capture/keputusan, layar sukses |
| A2 State komponen | 8.36.06 (2), 8.36.06, 8.36.11, 8.36.12 (2) | default/focus/error/disabled, skeleton, toast |
| A3 Ringkasan dulu | 8.36.32 (2), 8.35.39 | alert → KPI → tren → tabel → audit |
| A4 60/30/10 | 8.35.05 | netral dominan, satu aksen |
| A5 Motion hemat | 8.36.49 | stagger 80–120 ms, reduced-motion |

## 9. Prototipe

`inspiration/` adalah prototipe UX (3 peran + Labs) untuk demo lomba. **Diselaraskan 2026-11-27**
dengan token §2: Fira Sans/Code dimuat lokal, `--primary #2563EB`, `--accent #EA580C` (CTA
“Tinjau keputusan”), `--fg #1E293B`, `--bg #F8FAFC`, FAIL `#B91C1C`, hint `#64748B`.
**2026-11-29:** token §2 diganti tema banner. Yang sudah memakai tema baru: `mockup/`, `frontend/{owner,dapur,sekolah,sopir}`.

**2026-11-30:** ketujuh PWA (`frontend/{admin,dapur,medis,owner,public,sekolah,sopir}`) memakai token DESIGN.md v1.0.0 (`docs/design-system/DESIGN.md`, OKLCH emerald gelap, target sentuh 48px, badge bracketed). Mockup tetap tema banner sampai diputuskan (Q1 di `docs/work/2026-11-30-design-md-pwa.md` §5).
`inspiration/` **belum** dimigrasi (masih palet lama).

- Screenshot bukti: `inspiration/screenshots/` (owner, dapur, lapangan, Labs, state).
− Fitur lab selalu tampil (feature flag dihapus 2026-12-01); data simulasi wajib dilabeli sebagai simulasi di UI.

## 10. Open questions UX

| ID | Pertanyaan | Memblokir |
|---|---|---|
| Q-UX1 | Ambang eskalasi N menit (alert → Kepala SPPG) | X01, stepper |
| Q-UX2 | `ompreng_id` manual vs turunan `(sekolah, tanggal, urut)` | SC01, SC03 |
| Q-UX3 | Retensi voice note (samakan 30 hari?) | D01/F03 |
| Q-UX4 | Apakah layar SC05 boleh menyimpan pseudonim alergi | SC05, P4 |

## 11. Checklist serah (ringkas)

1. Tidak ada emoji ikon; semua SVG.
2. Semua target ≥44 px (Dapur 64 px).
3. Focus ring terlihat; keyboard bisa mencapai semua aksi.
4. Kontras ≥4,5:1 untuk teks; status + teks/ikon.
5. Label field terlihat; tidak placeholder-only.
6. `prefers-reduced-motion` dihormati.
7. Tabel lebar `overflow-x:auto` pada 360 px.
8. Font tidak dari CDN.
9. Bahasa id-ID; istilah teknis boleh Inggris.
10. Strip advisory tampil di setiap hasil AI.

Checklist lengkap: `design-system/00-MASTER.md` §9.
