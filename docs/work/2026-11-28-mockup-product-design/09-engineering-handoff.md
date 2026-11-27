# 09 — Engineering Handoff

Template: `engineering-handoff.md` (Workflow step 9).

## Scope & Evidence
- **Scope:** 30 layar mockup tanpa API — `mockup/index.html` + `mockup/app.js` + `mockup/styles.css` + `mockup/demo-data.js` (30 layar: 25 prompt + 5 premium F01 map & validasi alur).
- **Trace:** `01-outcomes-to-design.md`, IA `02`, flows `03`, states `04`, contracts `05`+`06`, patterns `07`.
- **Kontrak:** Mockup = `vanilla JS + localStorage hash routing + setTimeout simulasi`; produksi = `05-TRACEABILITY: POST /v1/qc/photos, HMAC/M_i, chain` (belum di mockup).
- **Keterbatasan usable:** desk review + snapshot chrome-devtools (bukan lab usability); a11y depth diarahkan ke `web-accessibility`.

## Dependencies & Risks
| Risk | Owner | Contract needed | Fallback | Verification |
|---|---|---|---|---|
| `fetch` tanpa sengaja | FE | `rg fetch(` harus 0 sebelum serah | tahan serah | `verify_docs.py` + `node --check` |
| CDN/font leak | FE | hosting sendiri `assets/fonts/*.woff2` | rollback ke sistem | `rg fonts.googleapis` = 0 |
| Audit hilang saat reload | FE | `localStorage mealqc.mockup.v1` | re-seed dari `demo-data.js` | devtools `localStorage` ada |
| Korpus F02 belum ada disangka jalan | PM | chip `OPEN-QUESTION (D3)` pada stub layar 26 | edukasi stub `SPEC_ONLY` | buka 26 tertera SPEC_ONLY |

## Observable Acceptance Criteria
| ID | Given | When | Then (observable) | Evidence boundary |
|---|---|---|---|---|
| AC-01 | 01 dimuat | — | Banner `Mode simulasi` tetap terlihat di atas viewport | snapshot a11y #7 |
| AC-02 | Dapur pilih Q2 + pasang foto | Tekan `Kirim bukti` | Chip verdict + confidence/model/prompt/evidence + string advisory, bukan hanya warna | DOM `#audit-list-01` bertambah |
| AC-03 | evidence kosong | — | Gate `Perlu verifikasi` (needs_review) bukan auto | AI-01 §Unsupported |
| AC-04 | Sinyal ada 1 baris | 2-tap `Tindak lanjut` | 1st tap → `Tap lagi`, 2nd → baris jadi `Selesai` | RF-2 |
| AC-05 | Antrean `Menunggu 1/2` | Tekan `Sinkron semua` | Satu per satu → `Sinkron 2/2` + `role=status "sinkron"` + audit bertambah | RF-3 |
| AC-06 | Rantai dimuat | `Pakai rantai putus` + `Verifikasi ulang` | `FAIL — Rantai terputus di baris 5` | RF-4 |
| AC-07 | Alert level 1 tampil | Tekan `Konfirmasi — hentikan eskalasi` | `Eskalasi dihentikan` + tombol disabled + entri audit | RF-5 |
| AC-08 | Reload di sembarang layar | F5 | Layar aktif & isi field bertahan (hash + LS) | — |
| AC-09 | Layar 26/27 (F02/F07 SPEC_ONLY) | `Cari`/`Jalankan` tanpa korpus/DB | Pesan `belum ada korpus/DB` + audit stub, bukan angka palsu | EDU |

## Unresolved Decisions
| Decision | Owner | Impact | Gate |
|---|---|---|---|
| N menit eskalasi | PM/SPPG | stepper tidak bisa okr | ketika traceability menetapkan N |
| Ambang suhu cold-chain | Ops | chip D12 tetap OPEN-QUESTION | ketika F06 spec final |
