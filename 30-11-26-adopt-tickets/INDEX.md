# Index Tiket Adopt × Meal QC — 2026-11-30

Sumber: `docs/work/2026-11-30-adopt-tickets.md` (15 baris Matrix C)
Folder ini (`./30-11-26-adopt-tickets/`) adalah hasil pecahan per task — bukan ringkasan 1 file.
Setiap tiket memakai urutan skill: `deliver-user-stories` → `epic-breakdown-advisor` → `deliver-acceptance-criteria` → `deliver-edge-cases` → `verification-methodology`.

| ID | Sumber adopt/* | Fitur Matrix B | Status | Layer | File |
|---|---|---|---|---|---|
| AT-01 | Daily-Nutritions-Calculator | F05 Menu planner | PARTIAL | FE | [AT-01.md](AT-01.md) |
| AT-02 | Text2SQL | F07 NL-to-SQL | SPEC_ONLY | BE+ML | [AT-02.md](AT-02.md) |
| AT-03 | Transport_Temparature_Alert | F06 Cold chain | PARTIAL | BE+FE | [AT-03.md](AT-03.md) |
| AT-04 | Voice_Module | F03/F41 Voice+TTS | PARTIAL | BE+ML | [AT-04.md](AT-04.md) |
| AT-05 | clinic-cold-chain | F06 Cold chain | PARTIAL | BE+FE | [AT-05.md](AT-05.md) |
| AT-06 | dokudata | F04/F20/F26 Nota&OCR | PARTIAL | BE+ML | [AT-06.md](AT-06.md) |
| AT-07 | yolo + adopt/cctv-v2 + kitchen-gallery-cctv | F01/F11/F37 CCTV | PARTIAL/FLAG | BE+ML+FE | [AT-07.md](AT-07.md) |
| AT-08 | yolo-cctv-vlm | F01/F11/F37 VLM | PARTIAL/FLAG | ML+FE | [AT-08.md](AT-08.md) |
| AT-09 | frontend-library-adopt | F23/F42/F03/F37 offline/media | PARTIAL/FLAG | FE | [AT-09.md](AT-09.md) |
| AT-10 | kitchen-rag-repos | F02 RAG + F10 Platform | PARTIAL | BE+ML | [AT-10.md](AT-10.md) |
| AT-11 | mbg-sppg-reference-pack | F12–F30/F40 backbone+AI | BUILD/PARTIAL | FE+BE+ML | [AT-11.md](AT-11.md) |
| AT-12 | supplier-opt-repos | F19 Evaluasi supplier | BUILD | BE+ML | [AT-12.md](AT-12.md) |
| AT-13 | meal-waste-repos | F22/F17/F29 waste | BUILD/PARTIAL | BE+ML | [AT-13.md](AT-13.md) |
| AT-14 | clones (uber/netflix) | F43 Passkey | FLAG | FE+BE | [AT-14.md](AT-14.md) |
| AT-15 | gcp-sppg-cloud-refs | F36/F10 Platform | DILARANG | BE | [AT-15.md](AT-15.md) |

## Urutan kerjakan

AT-10 → AT-14 → AT-01/03/04/06/08 → AT-02/05/11/12/13 → AT-07/09 → AT-15 (tutup tanpa kode).

## Aturan mengikat (semua tiket)

- P1: inferensi hanya lewat `kitchen-qc/app/adapters/` (gateway OpenAI-compatible, env). Model lokal hanya dengan approval owner + catat di work log + ADR.
- P4/A1–A5: `AiResult` (confidence+evidence+model+prompt_version); tanpa evidence → `needs_review`. Observasi ≠ kesimpulan.
- Flag OFF default (`docs/FEATURE-FLAGS.md`); ON wajib label "Eksperimen · data simulasi".
- Status fitur hanya naik via `docs/05-TRACEABILITY.md` dengan test eksak.
- Selalu: `pytest` + `python3 scripts/verify_docs.py` + work log `docs/work/2026-11-30-<slug>.md` (Template §1–§8).
- Larangan: framework/stack baru tanpa diminta; webhook tanpa `verify()`; salin verbatim repo berlisensi non-bebas (LGPL/AGPL).
