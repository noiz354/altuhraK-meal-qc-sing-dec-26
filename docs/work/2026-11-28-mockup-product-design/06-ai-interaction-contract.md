# 06 — AI Interaction Contract (F01 QC)

Template: `ai-interaction-contract.md` (Workflow step 9a).

## Identity & authority
- Surface: `mockup/index.html#09` + `screen-01` (gate); Task: TF-01
- Role: Dapur pengirim, Owner verifikator; Gate owner = manusia (advisory).
- Evidence: `specs/F01-vision-qc-sentinel.md`, `ai_contract.py:AiResult(confidence, evidence, model, prompt_version)` → tanpa evidence = `needs_review`.
- AI role: **recommend / rank** (bukan execute). Tinjauan manusia wajib.
- Prohibited: donasi otomatis, vonis final, klaim tamper-proof di luar deteksi.
- Version: mockup `setTimeout` simulasi; produksi = `aivokey` (baru tampil di kontrak produksi, bukan mockup).

## Context & grounding
| Input/source | Permission | Freshness | Missing/stale → behavior | What person can inspect |
|---|---|---|---|---|
| Foto ompreng | file lokal saja | now | blur/gelap → `retake-guide` (bx/gelap) | preview + panduan konkret |
| Sisa juli 7 hari | demo `demo-data.js` | static | tampil sebagai `rencana` bukan deadline | chip `OPEN-QUESTION` saat asumsi |
| SOP korpus (F02) | belum ada | — | `OPEN-QUESTION (D3)` — tidak menjawab | taut dummy + audit stub |

## Output & control
| State | What is shown | User action | Persist/side effect | Recovery |
|---|---|---|---|---|
| Pending/streaming | “Menilai foto…”, `aria-busy` | tunggu/cancel | — | timeout → gagal → `Coba lagi` |
| Complete | Foto + PASS/WARN/FAIL + confidence + evidence + model + `prompt_version` + `Hasil AI bersifat advisory` | Lanjut ke `Tetapkan rencana` / koreksi | audit + enqueue | reload hash tetap |
| Unsupported/uncertain | Chip `Perlu verifikasi` + `OPEN-QUESTION (D…)` + `evidence=∅ → needs_review` | minta bukti tambahan | tidak auto-final | isi evidence / uji ulang |
| Failed/blocked | Inline error dekat sumber (foto/Q) | perbaiki field | — | fokus ke field |
| Corrected/committed | Audit bertuliskan `Keputusan dicatat (menu/incident)` + chip `Eskalasi dihentikan` | tutup panel | localStorage | Esc mengembalikan fokus |

## Feedback & handoff
- Escalasi X01: trigger = tidak ACK dalam N, tujuan = K → D, ringkasan eskalasi dialihkan antar peran; orang memeriksa ringkasan.
- Feedback: `accepted/edited/rejected/corrected/eskalated` minimal; notice “data simulasi” selalu terlihat; retensi 30 hari sebagai UI note — bukan backend di mockup.

## Change fixtures
| Fixture | Change under test | Expected | Evidence | Verdict |
|---|---|---|---|---|
| Foto normal | prompt F01 vNext | verdict + evidence + advisory tampil | audit | passed (sim) |
| evidence kosong | gate A4 | `needs_review` bukan auto | chip | passed (sim) |
| blur | precheck | `retake` `bx` guidance | guide text | passed |
| Sinyal 0 | triase kosong | empty state + no-op | screen | passed |
| Rantai putus | hash mismatch | baris ditandai | table | passed |

## Open decisions
| Decision | Options | Owner | Gate |
|---|---|---|---|
| Ambang auto vs needs_review (D2) | fixed vs adaptive | ML | spec F01 |
| Ambang suhu rantai dingin (D12) | label vs angka | Ops | informasi audit |
