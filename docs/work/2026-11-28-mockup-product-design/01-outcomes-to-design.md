# 01 — Outcomes to Design

Template: `outcomes-to-design.md` (Workflow step 1).

## Inputs
| ID | Evidence link | Limitation | Outcome & Scope | Role |
|---|---|---|---|---|
| E-F01 | `specs/F01-vision-qc-sentinel.md`, `kitchen-qc/app/ai_contract.py:AIResult` | Hanya foto→verdict; tanpa identity | O-01: Dapur mengirim foto dan menerima `verdict/gate/evidence/model/prompt_version` advisory | Dapur |
| E-F02 | `specs/F02-sop-halal…`, `05-TRACEABILITY:F02=PArtial` | Tanpa korpus | O-02: Cari rujukan SOP/halal (stub) | Dapur |
| E-F03 | `specs/F03-voice-kitchen-log`, `adapters/aivokey_stt.py` | TTS belum | O-03: Catat voice note + triase sinyal | Lapangan/Owner |
| E-F04 | `specs/F04-invoice-ocr` | Tanpa pipeline | O-04: Foto nota → tabel yang bisa dikoreksi | Supplier/Dapur |
| E-F11 | `specs/F11-live…`, `ADR-0005` | Tanpa kamera nyata | O-11: Live tile simulasi | Owner/Dapur |
| E-CONS | `AGENTS.md` (P3,P4,A1-A5), `03-ARCHITECTURE-SPEC.md` | Konstrain hero flow | O-P: Aman (audit, HMAC, expiry, advisory) + tanpa jaringan + localStorage | Semua |

## Design Trace
| Outcome | IA decision | Task/contract IDs | Pattern & evidence | A11y routing | Open decision |
|---|---|---|---|---|---|
| O-01 | Navigasi `01..03` Owner + `09..10` Dapur + nav langsung via hash; 1 BUILD lain stub | TF-01, TF-03, SS-01..03, IC-01, AI-01 | 2×2 quadrant (memindai), 2-tap triase (cegah tutup tak sengaja), sheet keputusan (konfirmasi berat) | `web-accessibility` untuk aria/kontras (token `00-MASTER.md`) | N eskalasi, ambang suhu |
| O-02 | Stub khusus layar 26 (tidak campur F01) | TF-08, SS-07 | Chip OPEN-QUESTION D3, hasil kosong explisit | notice/consent routing ke `web-accessibility` | D3: korpus |
| O-04 | Tabel nota terpisah per layar (11 vs 24) | TF-04 | Koreksi per baris, total tidak final sampai dikonfirmasi | — | VLM provider |
| O-P | Banner `Mode simulasi` permanen, topbar audit, offline row `Menunggu sinkron` | AI-01, SS-07, TF-02 | Queue `web-pwa-offline-first` (retry, dedup key lokal) | — | — |

## Review
- Setiap perilaku menelusur ke evidence atau `SPEC_ONLY` berlabel — ya.
- Setiap outcome punya bukti selesai yang dapat diamati (audit tertulis, chip, badge) — ya.
- Persona/jobs opsional yang mengubah keputusan — tidak ada (tidak diciptakan).
