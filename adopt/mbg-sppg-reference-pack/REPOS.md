# MBG-SPPG Complete School-Meal Kitchen Platform References
Scouted on **2026-11-29**. Scope: complete/near-complete references for an MBG-SPPG kitchen platform.

**Penting:** Clone belum dijalankan di sandbox Gemini (quota habis, hanya web access). Yang disimpan di sini adalah referensi evaluasi — bukan hasil clone. Untuk clone, jalankan perintah di bawah dari terminal WSL2.

## Clone commands

```bash
mkdir -p adopt/mbg-sppg-reference-pack/repos adopt/mbg-sppg-reference-pack/articles
cd adopt/mbg-sppg-reference-pack/repos
git clone --depth 1 https://github.com/motion-universe/mbghub.git
git clone --depth 1 https://github.com/Tantrayoga/datathon-ui-2026.git
git clone --depth 1 https://github.com/adityjk/project-mbg.git
git clone --depth 1 https://github.com/mrbrightsides/safeserve.git
git clone --depth 1 https://github.com/vignesh-nagarajan-vn/SchoolPulse-AI.git
```

## Feature rubric (F01–F45)

| ID | Feature |
|---|---|
| F01 | Auth/RBAC |
| F02 | Yayasan/foundation/org management |
| F03 | SPPG branch/kitchen management |
| F04 | Staff/roles/attendance |
| F05 | School/student/beneficiary data |
| F06 | Student health/diet/special-needs data |
| F07 | Notifications |
| F08 | Reports/export |
| F09 | Audit/activity log |
| F10 | Menu today |
| F11 | Menu calendar / smart plan |
| F12 | Recipe/template/category management |
| F13 | Nutrition/AKG/compliance scoring |
| F14 | Production batch/process tracking |
| F15 | Packing/ready-to-send status |
| F16 | Delivery/dispatch workflow |
| F17 | School receipt/confirmation |
| F18 | Portion/attendance/served-count forecasting |
| F19 | Supplier profile |
| F20 | Product catalog |
| F21 | Supplier scoring/recommendation |
| F22 | Purchase request |
| F23 | PO/order approval |
| F24 | Shopping/belanja transaction |
| F25 | Cost/HPP/invoice-like records |
| F26 | Inventory/stock opname |
| F27 | Vehicles/assets/payroll |
| F28 | Food/photo image analysis |
| F29 | Tray/leftover/waste scan |
| F30 | CCTV/live gallery |
| F31 | CV/YOLO/advisory vision analytics |
| F32 | IoT/cold-chain/sensor telemetry |
| F33 | Incident/symptom/outbreak reporting |
| F34 | RAG/grounded knowledge assistant |
| F35 | Voice assistant |
| F36 | LLM/VLM/Gemini/other AI gateway |
| F37 | Confidence score |
| F38 | Evidence tuple: image/data + timestamp + answer |
| F39 | Immutable/hash/blockchain-style ledger |
| F40 | Dashboard/KPIs |
| F41 | Map/geo view |
| F42 | Risk/anomaly/advisory scoring |
| F43 | Evaluation/backtest/tests |
| F44 | Docker/container |
| F45 | Offline/fallback/migration path |

## Accepted / cloned candidates

| Candidate | URL | License | Stars | Type | Stack | Features covered | AI model used | Evidence output | Dashboard | Dockerfile | Decision |
|---|---|---:|---:|---|---|---|---|---|---|---|---|---|
| **MBGHub** | https://github.com/motion-universe/mbghub | LGPL-3.0 | 0 | Repo | Next.js 16, React 19, TypeScript, Supabase Auth/Postgres, PostGIS-aware supplier scoring, Recharts, Leaflet | F01–F05, F09–F17, F19–F27, F40–F41, F45 | No LLM/VLM; PostGIS supplier recommendation scoring | Auditable procurement → order → delivery → confirmation; weaker on AI confidence/evidence | Yes, role dashboards (admin/foundation/branch/supplier/school/supervisor) | No root Dockerfile | **ACCEPT #1.** Best complete MBG-SPPG operating-model repo |
| **SisaNol / datathon-ui-2026** | https://github.com/Tantrayoga/datathon-ui-2026 | MIT | 0 | Repo | Python, FastAPI, React/Vite, OpenCV, gradient boosting, PuLP/scipy | F10, F13, F18, F28–F29, F37–F38, F40, F42–F43, F45 | Quantile GBM/newsvendor, consumption GBMs, OpenCV tray scan; no LLM required | Strong evidence: tray photo, fill %, real-vs-synthetic flags, held-out eval | Yes, operator/analyst console | No | **ACCEPT #2.** Best MBG-specific AI/data-science kitchen reference |
| **project-mbg** | https://github.com/adityjk/project-mbg | `?` (README ISC) | 0 | Repo | Node.js/Express, React/Vite, TypeScript, PostgreSQL, Multer, Google Generative AI SDK | F01, F05, F08, F10, F13, F28, F36–F38, F40, partial F44 | Gemini 1.5/2.5 Flash image analysis | Food photo → nutrition analysis; evidence chain advisory | Yes | No Dockerfile; `docker-compose.yml` for DB | **ACCEPT #3.** Closest small full-stack MBG app with PG + food photo AI + reports |
| **SafeServe MBG** | https://github.com/mrbrightsides/safeserve | MIT | 0 | Repo | React 19, TypeScript, Tailwind, Recharts, Gemini API, mocked blockchain hashes | F19, F23-ish, F30/F31 advisory, F32–F33, F36–F42 | Gemini 3.1 Flash/Pro, response schema, search grounding | Reasoning chains, structured JSON, mocked immutable ledger, risk heatmaps | Yes | No | **ACCEPT #4.** Strong advisory pattern for AI governance, food-safety triage, structured output |
| **SchoolPulse AI** | https://github.com/vignesh-nagarajan-vn/SchoolPulse-AI | MIT | 3 | Repo | FastAPI, Next.js, SQLite, scikit-learn, TensorFlow/Keras, OpenCV, TF-IDF RAG, OpenAI-compatible Gemma, ElevenLabs voice | F18, F28, F32, F34–F38, F40, F42–F43, F45 | Random Forest, Linear Regression, EfficientNet-B0, Gemma via OpenAI-compatible, TF-IDF RAG | Action cards with confidence/evidence, Grad-CAM, human verification, grounded voice | Yes | No | **ACCEPT #5.** Cross-domain pattern source (voice + RAG + confidence/evidence) |

## Article / documentation references

| Candidate | URL | Type | Features covered | AI model | Decision |
|---|---|---|---|---|---|
| **MBG Monitoring Documentation PDF** | https://mbgmonitoring.id/docs/MBG-Monitoring-Documentation.pdf | Documentation | F03–F04, F10–F17, F19–F30, F40, likely F38 via CCTV/attendance/photos | AI not specified | **ACCEPT as article/reference.** Best description of working MBG-SPPG platform with CCTV gallery + audit |
| **Project AURION — AI CCTV kitchen SOP** | https://aurion.semai.id/usecases/pub-meal-kitchen-sop-cctv-monitoring/ | Article | F30–F31, F42 advisory | No named deployed model; YOLO/RF-DETR/SAM candidates | **ACCEPT as advisory reference only.** |

## Rejected

| Candidate | URL | Reject reason |
|---|---|---|
| **GiziIQ** (`satryayogapratama-ux/giziiq`) | https://github.com/satryayogapratama-ux/giziiq | License non-OSI (MIT + Commons Clause) |
| **SIMA Bahan Baku MBG** (`riefproject/MBG_002_2A_Arief`) | https://github.com/riefproject/MBG_002_2A_Arief | No AI-in/judgment-out |
| **MBG Realtime Dashboard** (`DimasMP3/mbg-realtime-dashboard-monitoring`) | https://github.com/DimasMP3/mbg-realtime-dashboard-monitoring | Beneficiary dashboard only |
| **SajiAman** (`myudak/GEMASTIK`) | https://github.com/myudak/GEMASTIK | Proposal/PDF, not runnable |
| **AI CCTV generic repos** | e.g. `Agentic_AI_CCTV`, `camIA`, `IBVAP` | Not kitchen/MBG-specific |

## Recommendation

1. **MBGHub — operational backbone.** Foundations, branches, suppliers, schools, menus, purchase requests, orders, deliveries, confirmations, stock, staff, payroll, assets, analytics, geo-aware supplier scoring.
2. **SisaNol — AI kitchen-data layer.** Portion forecasting, waste/EDN/NDR, tray photo scan, evaluation, real-vs-synthetic disclosure.
3. **project-mbg — small full-stack Gemini + PostgreSQL example.** Food-photo upload, Gemini nutrition analysis, reports, roles, dashboard, Postgres. Caveat license `?`.
4. **SafeServe — AI governance & structured reasoning UX.** Gemini risk triage, reasoning chains, structured JSON, food safety, vendor governance, mocked immutable evidence.
5. **SchoolPulse AI — cross-domain pattern source.** Voice, RAG, confidence/evidence action cards, Grad-CAM, live sensor/photo food-waste, OpenAI-compatible LLM endpoint. SQLite, not MBG-specific.
6. **MBG Monitoring docs — product reference.** Menu planning, production, CCTV, attendance photos, procurement, supplier/PO records, delivery, transaction histories. Not clonable source code.

## Final clone set (to run)

```text
adopt/mbg-sppg-reference-pack/
  REPOS.md  (this file)
  repos/
    mbghub/
    datathon-ui-2026/
    project-mbg/
    safeserve/
    SchoolPulse-AI/
  articles/
    MBG-Monitoring-Documentation.url
    AURION-AI-CCTV-kitchen-SOP.url
```

No single open-source repo satisfies all 45+ target features. The best architecture is a **reference merge**, not a code merge.
