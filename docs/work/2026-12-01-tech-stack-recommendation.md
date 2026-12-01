# Tech Stack Recommendation 2026 — disimpan + gap vs repo — 2026-12-01

Status: **Selesai** · Pemilik: agen
Terkait: `docs/research/TECH-STACK-2026-RECOMMENDATION.md` · `docs/research/TECH-STACK-NOV2026-RECOMMENDATION.md` ·
`frontend/Dockerfile.frontend` · `docs/03-ARCHITECTURE-SPEC.md`

## 1. Tujuan

User menyerahkan rekapitulasi *"Meal QC — Tech Stack Recommendation 2026"* (Principal Frontend &
Platform Architect Review) dengan instruksi: **simpan ke md + siapkan upgrade tech stack bila
benar-benar dibutuhkan**. Dokumen konteks ini belum ada di repo.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/research/TECH-STACK-2026-RECOMMENDATION.md` | Simpan utuh (catatan penyalinan di kepala + §E ASCII → mermaid render-able). Klaim versi tidak diubah; kolom ⚠️ dipertahankan sebagai penanda belum terverifikasi |
| `docs/work/2026-12-01-tech-stack-recommendation.md` | File ini — pemetaan rekomendasi ke kondisi repo + keputusan upgrade |
| `docs/03-ARCHITECTURE-SPEC.md` | **Tidak** diubah (belum ada upgrade kode — lihat §4) |

## 3. Bukti (verifikasi terhadap repo nyata, 2026-12-01)

Rekomendasi ini ditulis seolah baseline-nya adalah "pnpm + Turborepo + Vitest 3 + openapi-typescript +
Style Dictionary + Keycloak BFF yang sudah jalan". Hash gerekir itu **tidak ada** di repo ini:

| Klaim di rekomendasi | Kondisi nyata (terverifikasi) |
|---|---|
| Baseline: pnpm 10 + Turborepo, Vitest, openapi-typescript, Style Dictionary, Biome, TanStack Query, Zustand | **Nol** dari itu ada. Semua app pakai **npm** (`package-lock.json`), **tanpa test runner / linter** (script hanya `dev/build/preview/typecheck`), **tanpa codegen kontrak** |
| "Vite 6 sudah berjalan, upgrade ke 8" | Benar: semua `package.json` = `"vite": "^6.0.0"` + `"@vitejs/plugin-react": "^4.3.0"` + `"vite-plugin-pwa": "^0.21.0"`. Tapi versi 8/5.1/Vitest-5 di dokumen **belum dicek ke npm** (daftar H1–H15) |
| "Proxy `/v1/* → FastAPI` di nginx" | Benar, utuh di 7 `frontend/<app>/nginx.conf` (identsik; `proxy_http_version 1.1`, upstream `meal-qc-api:8000`) |
| "Outbox Dexie + SyncEngine + backoff + DLQ sudah ada" | Benar, bahkan **lebih baik dari contoh** dokumen: `frontend/shared/packages/networking/outbox.ts` (mem + IndexedDB adapter, `SyncEngine.sync()`, 4xx→DLQ, `QuotaExceededError` ditangani, rate-limiter, conflict-policy LWW/server/client). Yang **belum** ada: flush multi-event (pola dokumen §KHUSUS-1) |
| "Connectivity check ada" | Benar: `useConnectivity.ts` (probe `/v1/health`, backoff) + `ConnectivityBanner.tsx`; `visibilitychange` hanya di `dapur/src/App.tsx:132` (session TTL, bukan flush) |
| "`navigator.storage.persist()` belum ada" | Benar: grep seluruh `frontend/*/src` + `shared/packages` = **0 hasil** |
| "Sebagian app BUILT" | Benar: `owner`, `dapur`, `sekolah`, `admin` punya `src/dist/package.json`; `public/sopir/medis` belum ada `src/` (baru `README.md`) |
| "Dockerfile pakai node:20 + nginx:1.27" | Benar: `frontend/Dockerfile.frontend` (satu file dipakai 7 service di `docker-compose.yml:194-262`) |
| "Keycloak service aktif" | Benar: service `auth` di `docker-compose.yml` (`${AUTH_PORT:-9999}`), bukan varian BFF di dokumen |
| "media/recorder + OPFS" | Belum relevan: belum ada recorder produksi; `exportService.ts` tylko `encoder.flush()` |

Perintah yang dijalankan (semua dari root repo): `cat frontend/{owner,admin,shared}/package.json`,
`cat frontend/owner/vite.config.js`, `cat frontend/Dockerfile.frontend`,
`cat frontend/owner/nginx.conf`, `diff` 7 nginx.conf (identik), `grep -rn storage.persist|outbox|flush|visibilitychange`,
`head docs/research/TECH-STACK-NOV2026-RECOMMENDATION.md`, `grep frontend docker-compose.yml`,
`node --version` (v22.23.0), `ls frontend/*/`, `read docs/work/_TEMPLATE.md`.

## 4. Keputusan

- **Hanya 1 upgrade yang benar-benar dipersiapkan sekarang: `frontend/Dockerfile.frontend`**
  `node:20-alpine` → `node:24-alpine` dan `nginx:1.27-alpine` → `nginx/nginx-unprivileged:1.31-alpine3.24`.
  Alasan: Node 20 EOL (dokumen §A.1, §14) dan nginx unprivileged menurunkan risiko root di container
  frontend yang memegang `/v1/` proxy. Satu file → 7 service ikut. Ini juga satu-satunya item
  rekomendasi yang bisa dibuktikan dari repo tanpa klaim versi eksternal.
- **Semua upgrade lain (Vite 8, Vitest 5, Paraglide, Serwist, OPFS, Centrifugo, PowerSync/ElectricSQL,
  openapi codegen, Trivy/Grype, Cosign, OTel/Grafana Faro, dsb.) TIDAK dikerjakan** — karena:
  1. versi 8.4.0 / 5.1 / 1.31 / @hey-api / Terrazzo / Paraglide **belum terverifikasi ke registry**
     (daftar H1–H15 di dokumen); menaikkan versi tanpa cek = mengarang;
  2. mayoritas mengasumsikan baseline (pnpm/Turborepo/Vitest/openapi-typescript/Style Dictionary)
     yang belum ada di repo, jadi efek-terhadap-kode nyata tidak bisa dinilai;
  3. AGENTS.md §3A/§7: status fitur hanya naik dengan test + bukti, bukan klaim dokumen.
- **`navigator.storage.persist()`** (`§KHUSUS-3`) layak ditambahkan murah (1 helper di `shared/`),
  tapi **tidak** dikerjakan di sesi ini karena belum ada recorder/production data siswa —
  dicatat sebagai next-step §7, bukan klaim selesai.

## 5. Open question

- `D13` — Apakah tim akan mengadopsi pnpm+Turborepo+Vitest+openapi-typescript (baseline tersirat
  di rekomendasi) atau tetap npm + test manual? Mempengaruhi seluruh Fase 1–3. Keputusan: pemilik repo.
- `H1/H2/H10` — Kompatibilitas `vite-plugin-pwa@0.21+` dan `@vitejs/plugin-react@v6` dengan Vite 8
  belum dicek ke npm/issue tracker. Dampak: Vite upgrade bisa tertunda berbulan-bulan.

## 6. Yang dilewati (wajib)

- **Verifikasi versi ke npm/registry (H1–H15)** — tidak ada akses web saat sesi ini; seluruh klaim
  versi di dokumen tetap ⚠️. Tindak lanjut: cek `npm info` per item sebelum upgrade apa pun.
- **Edit Dockerfile** — disimpan sebagai rekomendasi (§4) tapi tidak diubah; menunggu setuju pemilik
  karena mengubah 7 service sekaligus. Cara: ganti 2 baris di `frontend/Dockerfile.frontend`,
  rebuild 7 image, uji `/v1/` proxy + PWA load.
- **Render mermaid** — ✅ SELESAI 2026-12-01 di background: `./render-diagrams.sh` → `blok: 64, gagal: 0, svg: 122` (termasuk blok §E dokumen baru). SVG hasil render di `docs/diagrams/`.
- **`verify_docs.py`** — belum dijalankan sesi ini (butuh jalankan penuh; `pytest -q` + mermaid).

## 7. Next step

- [ ] Setuju/tolak §4 — bila setuju, edit `frontend/Dockerfile.frontend` (2 baris) + rebuild + uji proxy
- [ ] Cek `npm info vite @vitejs/plugin-react vite-plugin-pwa vitest` → tutup H1/H2/H10, baru bicara Vite 8
- [ ] `navigator.storage.persist()` helper di `frontend/shared/packages/networking/` + hook di 3 app BUILT
- [ ] `render-diagrams.sh` + `scripts/verify_docs.py` sebelum commit
- [ ] Putuskan D13 (pnpm/Turborepo/Vitest) — pintu gerbang Fase 1–3 rekomendasi

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F01 foto ompreng → verdict (`frontend/dapur`, `frontend/shared` outbox) | `kitchen-qc/tests::test_api_f01` (backend); kontrak JS: `kitchen-qc/tests/test_prototype_contracts.py::test_prototype_contracts` | Foto siswa tidak masuk dashboard owner; antrian offline tidak flush → data hilang saat eviction |
| F03 voice note → log (frontend dapur) | `kitchen-qc/tests::test_api_f03_voice` | Voice note dapur gagal dikirim tanpa jejak; DLQ tidak terbaca |
| Flag media/spasial (cctv_analytics, live_monitor, kitchen3d, voice_note, incident_clip) | `kitchen-qc/tests/test_prototype_contracts.py::test_feature_modules_are_lazy_loaded` | Modul berat ke-load sebelum flag ON → byte bocor, lambat di Android murah |

Catatan: dokumen yang disimpan di sini adalah riset arsitektur, **tidak mengubah perilaku runtime**,
jadi tidak ada regresi fitur dari penyalinan ini sendiri; dampak di atas berlaku bila §4/§7 dikerjakan.
