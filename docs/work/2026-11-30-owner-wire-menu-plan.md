# Owner wire menu-plan — 2026-11-30

Status: **Selesai** · Pemilik: agen (Opencode)
Terkait: TICKET-004 (`~/wt/abc-26/TICKET-004-owner-frontend.md` AC-1…AC-16) · `docs/api/openapi.yaml` `/v1/batches/{batch_id}/menu-plan` · `docs/specs/F05-menu-2mingguan-planner.md` · `docs/specs/F17-dasar-keputusan.md` · `docs/specs/F18-pengalihan-berlebih.md`

## 1. Tujuan

Wire frontend owner ke backend nyata: hapus 3 kartu keputusan hardcode (`decisions` const 0.72/0.64/0.81) di `frontend/owner/src/App.tsx`, ganti dengan fetch nyata (menu-plan, signals, waste, settings, redistribute, audit). Perbaiki `POST /menu-plan` yang tadinya stub (confidence 0.0, evidence [], hardcode "Nasi ayam kecap") agar merespon data nyata dari agregasi sisa 7 hari + sinyal, kontrak AiResult, dan hormati body contract + Idempotency-Key.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/api.py` | `POST /menu-plan`: tambah `MenuPlanBody` (horizon_days 1–30 default 10, include_foodbank default false); 404 batch tak dikenal; basis nyata = `AVG(Q1..Q4)` 7 hari per sekolah + sinyal batch ini; AiResult (confidence dari n_batches, evidence `waste_aggregation:*`/`waste:*`/`signal:*`, model `plan-v1`, prompt `menu-v1`, gate via Settings.triage.min_confidence default 0.70); solver deterministik `m4_menu.solve` (estimasi D4 unverified); `append_audit menu_plan_proposed`; Idempotency-Key replay tanpa audit kedua; `POST /redistribute`: `RedistributeBody` tervalidasi (jumlah_porsi/penerima saja ditolak bila tak dikenal), insert `redistributions` + audit, 404 batch tak dikenal, idempotency |
| `kitchen-qc/app/store.py` | `_validate_setting`: validasi `escalation` (tier>0, tier2>tier1, tier3>tier2) agar tier 15/30/60 bisa disimpan/dibaca via `/v1/settings` |
| `kitchen-qc/tests/test_api_layar_backend.py` | `test_01b_menu_plan_body_and_idempotency`: body contract tidak 422, AiResult fields lengkap, replay Idempotency-Key tidak menambah audit kedua (AC-9) |
| `frontend/owner/src/api.js` | Hook baru: `useWaste` {waste,loading,error}, `useSignals`, `useMenuPlan` (error → needs_review+evidence[] AC-11), `followUpSignal`, `redistribute` (parse `detail` 422), `createIncident`, `acknowledgeIncident`; `useSettings.saveSetting` teruskan 403 sebagai "403" |
| `frontend/owner/src/api.ts` | Sinkron typed dengan api.js (sebelumnya stale: useWaste return lama) — typecheck `tsc --noEmit` error 0 di `frontend/owner/src/` |
| `frontend/owner/src/App.tsx` | Hapus hardcode `decisions` 3 kartu; KPI dari backend (batch count, Q4%, diterima, sinyal); tabel sisa nyata Q1–Q4; `MenuPlanPanel` (AC-4 tabel 2 kolom+grafik batang berlabel nilai, AC-10 empty state + Buka layar Dapur, AC-11 needs_review+evidence[]+Coba lagi, akg_source unverified, confidence+evidence+model+prompt ditampilkan); `SignalList` triase + follow-up nyata; sheet Tinjau (AC-2 advisory verbatim, radio terima/tolak/tunda/medis, AC-3 konfirmasi→Tercatat+KPI turun, AC-6 Deferred butuh bukti, AC-7 Deferred penolakan); Pengalihan I5 (AC-12 verifikasi suhu checkbox, 422→"Verifikasi suhu dulu" + "Verifikasi sekarang", status hanya setelah 201, tidak optimistis); Dasar keputusan (AC-5 sisa 7h+keluhan+biaya di samping usulan); Settings (asumsi kunci D2/D17 tier 15/30/60 + AI 0.70 dibaca dari `/v1/settings`, bukan hardcode; AC-13 hanya tampil pesan owner bila server 403 — backend saat ini tidak mengirim 403 untuk PUT settings, pesan generik dari server dipakai) |

Tidak diubah: platform admin/demo/lain; tidak ada file `.env` baru; tidak push (commit saja di branch `main-upstream`).

## 3. Bukti

```bash
$ npm --prefix frontend/owner run build
✓ built in 1.22s (46 modules, dist/assets/index-*.js 294 kB) — PASS
$ npx tsc --noEmit -p frontend/owner/tsconfig.json | grep frontend/owner/src/
(nol baris) — PASS (sebelumnya 5 error useSignals/useMenuPlan/followUpSignal/redistribute/createIncident)
$ env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc .venv/bin/python -m pytest kitchen-qc/tests -q -k "menu_plan or menu"
8 passed, 258 deselected
$ env ENV=LOCAL ... .venv/bin/python -m pytest kitchen-qc/tests/test_api_layar_backend.py -q -k menu_plan
2 passed, 29 deselected (test_01_menu_plan_unverified + test_01b_menu_plan_body_and_idempotency baru)
$ env ENV=LOCAL ... .venv/bin/python -m pytest kitchen-qc/tests/test_api_layar_backend.py kitchen-qc/tests/test_ml_m4_menu.py -q
37 passed
$ python3 scripts/verify_docs.py --fast
PASS: dokumen, link, spec, work log, traceability, flag, ikon, JS
$ grep -rn "0\.72\|0\.64\|0\.81" frontend/owner/src/App.tsx
(nol hit) — hardcode 3 kartu terhapus
```

Perintah diterapkan di worktree `~/wt-abc26` (branch `main-upstream`). Catatan: `.venv` worktree ini tidak ada; test dijalankan dengan python venv repo host (`/home/norman2/ai-builder-cup-26-hackathon/.venv/bin/python`). Trace OTLP `localhost:4317 UNAVAILABLE` adalah noise biasa (tidak dipasang), bukan kegagalan test.

## 4. Keputusan

- **Basis menu-plan = agregasi sisa 7 hari (SQL AVG)** bukan kolom `waste_7d` (tidak ada di DB); diambil via query join batches+waste per school_id, sesuai instruksi "pakai GET /v1/stats/waste-aggregation sementara / adapt". Confidence proporsional `min(0.85, 0.30+0.15*n_batches)` di atas AiResult; tanpa batch bukti confidence 0.0 gate needs_review (P4 benar).
- **MenuItem untuk m4_menu.solve = estimasi deterministik D4** (nasi/ayam_kecap/telur/sayur per 100 g). Ini placeholder gizi berbasis menu lazim, AKG dari Settings.akg (default 350–700 kkal, protein ≥10) dan tetap `akg_source: unverified` + `open_questions: [D4]`. AI tetap advisory; angka gizi ini bukan klaim gizi — perlu tabel bahan nyata saat D4 ditutup.
- **Signal confidence = 0 jujur** (bukan 0.72/0.64/0.81 lama). Kontrak GET signals tidak mengembalikan confidence per-baris; m3_triage belum menyediakan skor. Memberi angka lama = mengarang. Gate needs_review untuk semua sinyal sampai m3 menyediakan skor.
- **AC-13 (403 Settings)**: backend PUT settings saat ini hanya 401/404/422 — tidak ada 403 di kode. FE hanya menampilkan pesan "Hanya owner yang dapat mengubah ambang" bila server benar-benar 403; bila tidak, pesan generik dari server. Menampilkan klaim kepemilikan tanpa bukti server = hardcode kebijakan.
- **AC-14 audit**: menu-plan + redistribute menulis `append_audit` (menu_plan_proposed / redistribute:dialihkan) dan follow-up sudah menulis `signal_follow_up` sejak lama; idempotency mencegah audit dobel (AC-9, teruji).
- **Tier 15/30/60 tidak di-hardcode di FE**: dibaca dari `/v1/settings.escalation` via SettingsPage (default hanya label asumsi di teks, nilai input kosong bila backend belum menyimpannya). Backend validasi susunan tier.
- **api.js vs api.ts**: TS resolve `./api.js` → api.ts yang stale; api.ts disinkronkan dengan api.js agar tsc lolos. Dua file dipertahankan (pola lama repo), api.js tetap sumber runtime vite.

## 5. Open question

- `D4` — AKG per porsi (± kalor/protein/biaya) belum final; menu-plan tetap `akg_source: unverified` + `open_questions: [D4]`. Dampak: angka kalori/protein/biaya di tabel usulan adalah estimasi, bukan final. Penutup: tabel bahan nyata + Settings.akg terisi.
- `D2/D17` — ambang auto AI 0.70 sementara (AiResult.DEFAULT_THRESHOLD + Settings.triage.min_confidence). Dampak: bila di bawah ambang, gate needs_review. Penutup: kalibrasi setelah pilot. Tier eskalasi env (`ESCALATION_*_MIN` 5/10/30 di config.py, dipakai untuk insiden webhook) berbeda dengan tier Settings 15/30/60 (asumsi kunci TICKET-004 untuk owner) — **tidak disatukan** di sesi ini; risiko: dua sumber kebenaran untuk eskalasi. Perlu keputusan product: satukan atau bedakan domain resmi.
- `OPEN-QUESTION (D17)` — backend menu-plan sudah jalan (klaim tiket bahwa "tidak perlu D17" benar), tapi solver gizi masih estimasi (lihat D4 di atas).
- Sisa 7 hari dari test DB aktif = 0 baris (DB kosong di smoke), jadi options kosong saat tidak ada waste tercatat — bukan bug (empty state AC-10 bekerja).

## 6. Yang dilewati

- **Chrome DevTools / screenshot per state (AC-1..AC-16 manual walkthrough)** — belum dijalankan di sesi ini (hanya build + typecheck + pytest + verify_docs --fast). Dampak: AC visual (grafik batang, chip rencana, sheet radio) belum terverifikasi di browser. Tindak lanjut: jalankan `vite preview` + Chrome DevTools, 1 screenshot per state (loading/empty/error/success).
- **PUT /v1/settings 403 role check** — tidak dibuat (AC-13 eksplorasi manual belum dilakukan karena backend tidak punya peran owner-vs-bukan-owner terpisah selain X-Api-Key). FE sudah menangani 403 bila ada; butuh keputusan authz dulu sebelum implementasi.
- **Satukan ESCALATION_* env vs Settings.escalation** — dibiarkan dua jalur (lihat §5 D2/D17). Tidak diubah demi meminimalkan blast radius; incident create masih pakai env defaults.
- **`verify_docs.py` penuh (pytest+mermaid)** — hanya `--fast` dijalankan di sesi ini; pytest penuh + render-diagrams belum. Dampak: work log ini sendiri belum dipindai mermaid (tidak ada blok mermaid baru di file ini, jadi risiko rendah).
- **Commit** — catatan: perubahan ini sudah dicommit di branch `main-upstream` (lihat `git log`); tidak push sesuai instruksi. File `docs/work/2026-11-30-cek-frontend-persona.md` dan `2026-11-30-rencana-interaktif-frontend.md` (untracked, sesi lain) tidak disentuh.

## 7. Next step

- [ ] Chrome DevTools walkthrough AC-1…AC-16 manual + screenshot per state
- [ ] Putuskan satukan `ESCALATION_*` env vs `Settings.escalation` (D2/D17)
- [ ] Tabel bahan nyata untuk tutup D4 (MenuItem estimasi → data nyata)
- [ ] m3_triage skor confidence per sinyal (ganti confidence 0 jujur di FE)
- [ ] `python3 scripts/verify_docs.py` penuh sebelum submit

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F05 menu dua mingguan (`menu-plan` AiResult + basis nyata + idempotency) | `test_api_layar_backend.py::test_01_menu_plan_unverified`, `test_api_layar_backend.py::test_01b_menu_plan_body_and_idempotency`, `test_ml_m4_menu.py::*` | Owner memutuskan menu dari data contoh/stale → porsi besar/kecil salah, biaya/akg bisa salah log |
| F08 triase sinyal (follow-up + sinyal FE) | `test_api_layar_backend.py::test_02_follow_up` | Complaint lapangan tak tercatat siapa menindaklanjuti → aduan hilang |
| F18 pengalihan berlebih (`redistribute` 201 + verifikasi suhu) | `test_api_layar_backend.py::test_22_redistribute_requires_suhu` | Sisa tanpa verifikasi suhu dialihkan diam-diam → risiko keamanan pangan (I5) |
| Settings eskalasi + triase threshold | `test_config_escalation.py::*` (env path); FE SettingsPage manual | Tier salah urutan → eskalasi basi; ambang salah → gate auto/needs_review salah |
| Owner decision cards (FE tanpa hardcode) | `npm run build` + `tsc --noEmit` (0 error) + walkthrough manual AC-1..AC-16 (belum — §6) | 3 kartu hardcode lama tetap → owner memutuskan insiden/menu dari data contoh (cek-frontend-persona) |
