# Spec PWA per Permukaan — 2026-11-28

Status: **Selesai** · Terkait: `docs/01-PRODUCT-SPEC.md` (§2 aktor), `docs/research/TECH-STACK-NOV2026-RECOMMENDATION.md`, `docs/design-system/01-FITUR-DAN-LAYAR.md`, `docs/05-TRACEABILITY.md`

## 1. Tujuan

Tulis spec setiap permukaan PWA (7 folder `frontend/{owner,dapur,sekolah,public,sopir,admin,medis}`) Lengkap dengan layar, aktor, endpoint, dan tech stack folder tersebut, agar frontend bisa dibangun per folder tanpa menebak referensinya.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/README.md` | Indeks 7 permukaan + stack bersama |
| `frontend/owner/README.md` | Spec Web Owner: O01–O03, endpoint batch/waste/signals, React+PWA stack |
| `frontend/dapur/README.md` | Spec Aplikasi Dapur: D01–D05, endpoint qc/photos/voice/tts/invoices/live, Dexie+Workbox |
| `frontend/sekolah/README.md` | Spec Link Sekolah: SC01–SC06, endpoint schools/pantangan/onboarding, tanpa install |
| `frontend/public/README.md` | Spec Link Publik: form aduan ortu, endpoint signals/incidents |
| `frontend/sopir/README.md` | Spec Aplikasi Sopir: status antar/jemput ala GoJek (S05/S06), geofence 100m |
| `frontend/admin/README.md` | Spec Web Admin: A01–A02, endpoint inspection/audit/eval |
| `frontend/medis/README.md` | Spec Portal Medis: daftar insiden + eskalasi, F08 |
| `docs/work/2026-11-28-spec-pwa-per-permukaan.md` | Work log ini |

## 3. Bukti

```bash
timeout 180 env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5434/mealqc .venv/bin/python -m pytest kitchen-qc/tests -q
```

Hasil: `174 passed, 1 skipped, 2 warnings` (24.37s). Tidak ada penambahan test karena spec bukan kode; backend yang diklaim di spec sudah covered test yang ada.

## 4. Keputusan

- Satu stack untuk semua: **PWA React 19 + Vite + Dexie + Workbox** (tech-stack §5, skor 5). Alasan: bundle ringan untuk HP Android murah; Next.js ditolak (SSR berat di perangkat entry-level).
- Per-folder perbedaan hanya layar + endpoint, bukan framework — satu Vite config bisa dipakai bersama bila perlu (multi-page atau multi-entry).
- Sopir: PWA ala GoJek (tanpa peta berbayar, geolokasi manual + geofence 100m dari `config.GEOFENCE_M`), bukan ride-hailing utuh.
- Siswa tetap tanpa aplikasi (P4) — tidak ada folder `frontend/siswa`.

## 5. Open question

- D2 ambang confidence — butuh diputuskan sebelum O01/D01 bisa klaim "recognition rate".
- D13 read-only policy F07 — mengunci kapan web admin bisa NL-to-SQL (saat ini SPEC_ONLY).

## 6. Yang dilewati

- Kode frontend PWA itu sendiri (beyond spec) — butuh diputuskan: klon repo baru vs monorepo folder `frontend/{per}`; bila monorepo, tambah Vite workspace.
- Verifikasi render di perangkat fisik (HP/tablet) — butuh device lab.
- Diagram mermaid untuk arsitektur PWA (belum digambar; cukup tabel).

## 7. Next step

- [ ] Pilih struktur monorepo vs repo terpisah untuk PWA
- [ ] Scaffold Vite + vite-plugin-pwa untuk folder pertama (owner)

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F01 Vision QC | `kitchen-qc/tests/test_api_f01.py::test_good_photo_is_saved_and_audited` | D01 tidak menerima verdict/evidence |
| F02 SOP RAG | `kitchen-qc/tests/test_api_f02_f10_phoenix.py::test_copilot_ask_no_evidence_when_tidak_ada_kutipan` | O01/O03 tanpa sitasi valid |
| F03 Voice log | `kitchen-qc/tests/test_api_f03_voice.py::test_voice_writes_audit_chain` | Dapur tidak bisa voice note; antrean STT kacau |
| F10 Platform eval | `kitchen-qc/tests/test_phoenix_eval.py::test_run_local_eval_metrics_exact` | Eval rilis tanpa angka; admin tidak bisa gate |
| F11 Live | `kitchen-qc/tests/test_ml_m9_live_ladder.py` | D05 tangga rung tidak bisa dipilih konsisten |
| Aplikasi Dapur (D01-D02) | `kitchen-qc/tests/test_prototype_contracts.py::test_every_lab_flag_has_a_toggle` | Kamera/encoder WAV di Dapur tidak terdaftar di flag |
