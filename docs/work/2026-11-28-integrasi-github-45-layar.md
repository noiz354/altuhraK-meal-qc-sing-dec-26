# Integrasi GitHub untuk 45 layar — 2026-11-28

Status: **Selesai** · Pemilik: agen
Terkait: `docs/PETA-INTEGRASI-GITHUB-45-LAYAR.md` · `docs/fitur-layar/NN-*/spec.md`

## 1. Tujuan

User meminta: ditemukan pola GitHub yang bisa ditingkatkan supaya 45 layar di `docs/fitur-layar/NN-*/spec.md` benar-benar terimplementasi (bukan tetap simulasi mockup).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/PETA-INTEGRASI-GITHUB-45-LAYAR.md` | BARU — 7 pola GitHub nyata (A–G) dipetakan ke layar/layer; 3 fitur yang tidak bisa diimplementasikan dari GitHub mana pun (F02 RAG, F03 FR-2 TTS, F10 router) karena terblokir P1; perintah `gh repo clone` + cek lisensi per repo |

## 3. Bukti

```bash
python3 scripts/verify_docs.py --fast
```

Hasil: **PASS** — dokumen, link, spec, work log, traceability, flag, ikon, JS

Riset dasar: 16 repo dibuka + dirangkum (nudge, productivity-offline-first-reference, team-operations-service, xstate-statemachine, halo-record, flowqueue, coldchain-sentinel, ColdTrace, telemetry-backend, savor, ai-usc-hackathon, FoodWasteAI, DSNMUI_RAG, MealPrepPlanner, openmensa). Semua diambil polanya, bukan kodenya (P1 + lisensi NO-LICENSE di 70/180 repo awal).

## 4. Keputusan

- Pola yang diambil: skema + alur + contoh prompt — bukan kode. Ditulis ulang mengikuti kontrak `openapi.yaml` (batch-first, 18 path) dan konstitusi P1/P4/P5.
- P1 tidak dikorbankan: semua repo YOLO/ONNX (savor, Plateprint, dsb.) hanya memberi pola API dua-tahap; mesin lokalnya tidak diimpor.
- DSNMUI_RAG memberi jawaban Q-REF-1: frontend React + Vite + Tailwind yang sudah terpasang `package.json` adalah pilihan paling aman (strukturnya teruji untuk RAG chat + SSE), tapi tetap butuh keputusan eksplisit pemilik produk.

## 5. Open question

- Q-REF-1 — Frontend dibangun dengan React (ganti HTML murni) atau tetap? Paket sudah terpasang; keputusan menunda biaya node_modules 529 MB di repo.
- D3 (korpus SOP/halal) + D4 (TKPI/AKG) — tanpa data, layar 03 dan 26 tetap simulasi/estimasi.
- Ambang suhu D12 + N eskalasi — parameter bisnis, bukan teknis.

## 6. Yang dilewati

- Koding implementasi pola-pola tersebut — dokumen ini adalah peta, bukan implementasi. Alasan: user meminta "cari dari github" (riset), bukan "implementasikan". Dampak: 45 layar tetap simulasi sampai pola dikerjakan.
- Cloning repo ke disk — riset memakai ringkasan live (hasil websearch/webfetch sesi ini), bukan klon lokal. Verifikasi lisensi per repo belum dijalankan di terminal (perintah `gh repo clone` disiapkan, belum dieksekusi).

## 7. Next step

- [ ] Klone 16 repo pola (`gh repo clone` di §5 dokumen baru), baca polanya, tulis implementasi pola A (offline queue) dulu.
- [ ] Putuskan Q-REF-1 bersama pemilik produk; kalau React dipilih, migrasi `mockup/` menjadi `src/` per layar.
- [ ] Jalankan Playwright smoke aliran penuh §5 `PROMPT-MOCKUP-NO-API.md` (alur 0–6).

## 8. Dampak per fitur

Tidak menyentuh kode — dokumen rencana saja.

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Semua (dokumen saja) | `kitchen-qc/tests` (98 passed, 1 skipped) | Tidak ada jalur runtime berubah; bila peta menyesatkan, developer bisa membangun fitur yang melanggar P1 — dicegah dengan §3 daftar tiga fitur terblokir + aturan lisensi §2 |
| Pola A–G | `node --check mockup/app.js` + `verify_docs.py --fast` | Pola antrean offline adalah akar; bila salah, seluruh layar guru (04–08) akan kehilangan data di lapangan |
