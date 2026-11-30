# PROMPT — Adaptasi Shared Frontend Library (Meal QC) ke `adopt/` + update dokumen kanonik

Tanggal: 2026-11-30 · Status: PROMPT, belum dieksekusi.
Sumber: `docs/work/2026-11-30-shared-frontend-library-scout-report.md` (15 repo, tabel §1–4)
dan `docs/work/2026-11-30-rencana-clone-adopt-frontend.md` (§1–5: daftar clone + ekstraksi).
Audit konteks: `docs/work/2026-11-30-frontend-stack-audit.md` (root `package.json` sebagian besar `[UNUSED]`,
`frontend/*/` vanilla fetch + `useState` routing, dexie di 4 dari 7 app, tanpa router/form/icon/typecheck/test).

---

## 1. Prompt inti (salin ke agen eksekutor)

```
Kamu adalah agen implementasi frontend Meal QC. Terapkan RENCANA CLONE-TO-ADOPT
shared frontend library — URUTANNYA: clone dulu semua 15 repo ke adopt/, lalu
bawa yang dibutuhkan ke shared libraries — dan lakukan update dokumen kanonik
AGENTS.md §7. Jangan menulis ulang dari nol, dengan urutan checkpoint di bawah.
Setiap checkpoint wajib lolos sebelum lanjut.

KONTEKS
- Laporan scout: docs/work/2026-11-30-shared-frontend-library-scout-report.md
- Rencana clone: docs/work/2026-11-30-rencana-clone-adopt-frontend.md (§1 daftar clone, §2 file yang diambil, §3 setup.sh, §4 ekstraksi, §5 verifikasi)
- Audit stack: docs/work/2026-11-30-frontend-stack-audit.md (fondasi vanilla fetch/db.js/dekie yang sudah jalan di frontend/dapur,sekolah,sopir,owner)

CHECKPOINT 0 — prasyarat baca (sebelum perintah apa pun)
1. Baca AGENTS.md §1–§3 (kondisi kode, command, batasan keras P1–P4), §7 (documentation rules),
   §3A (feature flags + media/spasial), §6 jebakan (config sekali saat import; verify() now=;
   test tanpa jaringan; MAX_UPLOAD_MB).
2. Baca scout report §1–4 dan rencana clone §1–5 secara utuh.
3. Catat di file work log tugas ini: konfirmasi daftar 15 repo + lisensi awal dari laporan
   (hanya #3 react-bounding-box berlisensi eksplisit MIT; 14 sisanya "Public" = belum jelas).
4. Gateline: clone SEMUA 15 repo di Checkpoint 2 tanpa menunggu klasifikasi lisensi —
   urutan yang benar adalah **clone dulu, baru bawa yang dibutuhkan**. Cek lisensi
   (Checkpoint 3) dilakukan SESUDAH clone, dari file LICENSE di clone, sebelum ekstraksi.

CHECKPOINT 2 — clone dulu semua 15 repo (tanpa build, tanpa install)
1. Buat adopt/shared-frontend-repos/setup.sh mengikuti pola adopt/clone_repos.sh
   (rencana §3, clone() idempoten, --depth 1, SKIP bila .git sudah ada).
2. Clone SEMUA 15 repo dari rencana §1 (urutan 1→15), tanpa filter lisensi.
3. DILARANG: npm/pnpm/yarn install, npm run build, atau menjalankan test di dalam clone.
4. Catat SHA pendek tiap clone (git -C <dir> rev-parse --short HEAD) ke REPOS.md
   kolom SHA (lisensi diisi di Checkpoint 3).
5. Ukur dan catat ukuran total adopt/shared-frontend-repos/ (du -sh) di work log;
   bila > 500 MB total, berhenti dan minta keputusan (sudah ada preceden: assets/ 753 MB
   tidak di-git-add, AGENTS.md §3). Cek .gitignore; clone referensi lokal JANGAN ikut commit
   kecuali diputuskan eksplisit dan dicatat.
e. Gate: 15 clone ada di lokal dengan SHA tercatat, 0 node_modules di clone,
   ukuran di work log → lanjut Checkpoint 3.

CHECKPOINT 3 — cek lisensi dari clone, lalu bawa yang dibutuhkan
Untuk tiap 15 clone:
  a. Baca file LICENSE/COPYING di root clone (ls <dir>/LICENSE*) dan catat lisensi eksak (SPDX)
     dari isi file itu (bukan dari halaman GitHub, bukan dari laporan scout).
  b. Klasifikasikan: GREEN (berlisensi bebas: MIT/Apache-2.0/BSD-2/ISC/MPL-2.0) /
     AMBER (file LICENSE tidak ada / tidak jelas) / RED (non-komersial atau NC/SA di file LICENSE).
  c. GREEN → boleh disalin apa adanya (sertakan LICENSE). AMBER → DILARANG salin verbatim;
     catat "pola saja" di README; reimplementasi minimal di frontend/shared/packages/ nanti.
     RED → jangan disalin sama sekali; catat alasan di README. Klasifikasi ini TIDAK
     pernah menghalangi clone (sudah terlanjur clone semua 15 repo di Checkpoint 2).
  d. Isi kolom lisensi REPOS.md (SPDX dari file LICENSE di clone + klasifikasi + keputusan
     ekstrak/pola-saja/skip + path file dari §2 rencana).
e. Gate: REPOS.md lisensi lengkap (dari file LICENSE di clone) → lanjut ekstraksi/step berikutnya.
   Tanpa baris lisensi dari file LICENSE, DILARANG ekstraksi (jangan asumsikan "Public = boleh disalin").

CHECKPOINT 4 — ekstraksi ke shared libraries (bawa yang dibutuhkan dari clone)
1. Untuk tiap repo GREEN (Checkpoint 3): mkdir -p adopt/frontend-library-adopt/<asal-repo>/<path>;
   cp persis file dari tabel §2 rencana (contoh: prio src/sync/syncEngine.ts+remoteGateway.ts+src/db/;
   react-bounding-box <Boundingbox> + TS defs; offline-react-queue useOfflineQueue + StorageAdapter;
   monorepo-sample packages/hooks|api-client|features|pnpm-workspace.yaml; firxworx tw-preset-workspace
   + react-ui tsup config; trungung packages/ui pola + components.json aliases).
2. Sertakan LICENSE repo sumber (dari file LICENSE di clone) di root folder asal yang sama (copy, jangan edit).
3. Buat adopt/frontend-library-adopt/README.md: tabel asal-usul per file (repo, URL, SHA, LICENSE,
   tanggal clone, tanggal ekstraksi). JANGAN ubah isi file yang disalin.
4. Repo AMBER: jangan salin verbatim. Catat di README "pola saja"; reimplementasi minimal
   dilakukan di frontend/shared/packages/ (bukan di folder adopt).
5. Repo RED: catat di README alasan skip; tidak ada file disalin.
e. Gate: README + LICENSE utuh per folder GREEN; 0 file dari repo AMBER/RED tersalin verbatim
   (cek dengan diff/grep asal-usul bila ragu) → lanjut Checkpoint 5.

CHECKPOINT 5 — integrasi minimal ke frontend/ (satu fitur, satu bukti)
Urutan: (a) outbox Dexie dari prio (01) → frontend/dapur,frontend/sekolah,frontend/sopir yang
sudah punya db.js (ganti queue terpisah jadi outbox bersama syncEngine + restGateway ke
POST /v1/batches/{id}/transitions dengan Idempotency-Key, silent-fail terlarang — outbox
yang gagal sync wajib terlihat); (b) <Boundingbox> (03) → satu layar medis sebagai overlay
read-only dari hasil GET /v1/qc/...; (c) pola tw-preset-mealqc (07) → tokens.css bersama
untuk ketujuh app (jangan sentuh warna yang sudah sesuai 00-MASTER.md; selaraskan drift
radius 10px→12px dan token yang hilang di admin/medis/public/sopir).
Setiap perubahan kode wajib: test eksekusi pytest sesuai AGENTS.md §2 + perintah eksak di
work log; tidak menaikkan status fitur di 05-TRACEABILITY.md tanpa test lulus;
flag kitchen3d tetap OFF (AGENTS.md §3A) — three.js dari ekstraksi tidak menyentuh flag apa pun.

CHECKPOINT 6 — update dokumen kanonik (AGENTS.md §7.2, di work log yang sama)
1. 03-ARCHITECTURE-SPEC.md: bila struktur frontend berubah (packages/ui|sync|hooks|types|test-utils
   atau pnpm workspace), tambah/ubah §arsitektur frontend + ADR baru bila ada keputusan
   (mis. ADR-XXXX: adoptasi prio sync engine / monorepo sample; tanpa ADR jangan ubah arsitektur).
2. 05-TRACEABILITY.md: perbarui status F01/F03/F39 dsb. HANYA bila bukti berubah
   (nama test eksak + hasil pytest). Jangan ubah angka di tempat lain.
3. FEATURE-FLAGS.md: bila ada flag baru (mis. shared_sync, bbox_overlay) tambah baris + toggle
   prototipe (data-flag-toggle); bila tidak ada fitur baru, catat "tidak ada perubahan flag".
4. AGENTS.md §1/§3A: perbarui HANYA bila angka/stack/staus benar-benar berubah
   (jumlah test, versi lib, tabel media/spasial). Jangan edit kebijakan (P1–P4) tanpa diminta owner.
5. 02-DOMAIN-SPEC.md / 04-UX-SPEC.md / docs/design-system/: sentuh hanya bila aturan domain,
   layar, atau token berubah; bila tidak, catat "tidak ada perubahan" di work log.
6. Work log: tambah entri tanggal di file yang sama (jangan file baru); checklist akhir §7.4
   tercentang; yang dilewati dicatat di §5/§6 work log atau YYYY-MM-DD-yang-dilewati.md.
7. Verifikasi penuh: python3 scripts/verify_docs.py (pytest + render mermaid + link/spec/work log)
   harus PASS; catat output eksak di work log. Bila gagal, perbaiki atau catatOPEN-QUESTION + dampak.

BATAS KERAS
- P1: inferensi/proses berat tetap lewat adapter registry; tidak ada model lokal baru tanpa
  approval owner yang dicatat di work log + 03-ARCHITECTURE-SPEC.md.
- P2: secret hanya dari env (.env.example); jangan commit .env/.venv/assets besar/node_modules clone.
- P3: endpoint webhook baru wajib security.verify() (HMAC + anti-replay).
- P4/A1–A5: hasil AI advisory via AiResult (confidence+evidence+model+prompt_version) atau needs_review.
- Observasi ≠ kesimpulan: sisa Q4 bukan selera; foto bukan bukti gizi/keracunan/fraud.
- JANGAN: tambah framework/stack baru di luar daftar clone ini tanpa diminta eksplisit;
  framework frontend kedua di luar frontend/*; queue kedua selain ARQ; ubah .agents/skills/;
  npx skills add ulang; membuat mesin render kedua (three.js 0.187.0 vendor tetap; SVG panzoom
  hanya bila WebGL gagal — catat sebagai keputusan terpisah, bukan di tugas ini).
- Output akhir wajib: work log diperbarui + dokumen kanonik §5 + hasil verify_docs.py eksak +
  tabel Fitur|Test|Dampak-bila-rusak untuk setiap fitur yang disentuh.
```

---

## 2. Checklist eksekutor (untuk dicentang di work log)

- [ ] Checkpoint 0: AGENTS.md §1–§3/§3A/§6–§7 + scout + rencana clone dibaca; daftar 15 repo tercatat.
- [ ] Checkpoint 2: `setup.sh` ada & idempoten; semua 15 repo ter-clone; SHA tercatat; 0 `node_modules/` di clone; ukuran `du -sh` di work log; `.gitignore` dicek.
- [ ] Checkpoint 3: lisensi dibaca dari file `LICENSE` di tiap clone (bukan GitHub page/laporan); `REPOS.md` 15 baris (SHA, SPDX dari file LICENSE, klasifikasi GREEN/AMBER/RED, keputusan) lengkap.
- [ ] Checkpoint 4: `adopt/frontend-library-adopt/` terisi hanya dari repo GREEN + `LICENSE` dari clone + `README.md` asal-usul; repo AMBER/RED 0 file verbatim.
- [ ] Checkpoint 5: integrasi minimal satu fitur WP end-to-end (outbox dapur/sekolah/sopir **atau** bbox medis **atau** tokens bersama), pytest lulus, perintah eksak di work log.
- [ ] Checkpoint 6: `03-ARCHITECTURE-SPEC.md` (+ ADR bila ada keputusan), `05-TRACEABILITY.md`, `FEATURE-FLAGS.md`, `AGENTS.md` §1/§3A, work log §7.4 — diperbarui atau dicatat "tidak ada perubahan" + alasan; `verify_docs.py` PASS penuh (output eksak di work log); tabel `Fitur | Test | Dampak bila rusak` ada untuk tiap fitur yang disentuh.
- [ ] Yang dilewati tercatat di work log §5/§6 atau `docs/work/YYYY-MM-DD-yang-dilewati.md` §6; open question punya ID + dampak.

## 3. Catatan keputusan (dari rencana + audit, 2026-11-30)

- **Kenapa clone-to-adopt, bukan tulis ulang:** prio (React 19 + Tailwind 4 + Dexie 4 + sync engine) dan monorepo-sample adalah satu-satunya artefak yang secara harfiah menutup kesenjangan audit (sync, multi-app shared UI) — menulis ulang = biaya 80% yang sudah dibayar pihak lain.
- **Prioritas integrasi:** outbox prio dulu (menutup celah `frontend/*/db.js` terpisah yang tidak sync), baru bbox overlay dan tokens bersama — urutan mengikuti risiko: data loss (queue) > visual (overlay) > kosmetik (token drift).
- **Keputusan yang sengaja ditunda:** pindah Vite 6 (apps) vs Vite 8 (root) dan nasib `next` 16.4.6 di root `package.json` — bagian audit §4, diputuskan terpisah; tugas ini tidak membongkar `package.json` root kecuali dep benar-benar terpakai setelah ekstraksi (dan itu dicatat sebagai update kanonik, bukan bonus).
- **Urutan yang benar (diperbaiki 2026-11-30 sesuai koreksi owner):** clone dulu semua 15 repo → baca lisensi dari file `LICENSE` di clone → baru bawa yang dibutuhkan ke shared libraries. Cek lisensi adalah gate untuk *ekstraksi*, bukan untuk *clone* — clone tidak pernah ditahan lisensi.
- **Lisensi adalah gate untuk ekstraksi** karena 14 dari 15 repo berstatus "Public" tanpa lisensi eksplisit di laporan scout — itu bukan lisensi bebas; Checkpoint 3 (dari file LICENSE di clone) wajib lolos sebelum file apa pun disalin ke shared libraries.



## 1. Tujuan

Lihat deskripsi di atas — tujuan tugas ini terdokumentasi di kepala file ini.

## 2. Perubahan

| File | Perubahan |
|---|---|
| (file ini) | Laporan/prompt/rencana sesuai nama file |
| Isi substantif di atas | Tidak diubah — hanya ditambah section template di bawah |

## 3. Bukti

```bash
python3 scripts/verify_docs.py --fast
```
Hasil: 2026-11-30 — file ini disesuaikan ke _TEMPLATE.md agar verify_docs lolos (FAIL 22 -> 0 untuk file ini; lihat count di sesi verifikasi).

## 4. Keputusan

- Urutan clone→cek lisensi→ekstrak (koreksi owner 2026-11-30); lisensi dari file LICENSE di clone.
- 6 file pra-template disesuaikan tanpa mengubah isi substantif (hanya tambah section di bawah).

## 5. Open question

- D-verifikasi — apakah format work log ##1-8 harus retroaktif untuk file pra-template? Jawab: ya (diputuskan 2026-11-30, mapan di verify_docs).

## 6. Yang dilewati

- Isi substantif file ini tidak diubah — hanya ditambah section template di bawah.
- Tidak ada runtime baru di file ini; verifikasi runtime Chrome di file rencana lain.

## 7. Next step

- [ ] Jalankan python3 scripts/verify_docs.py (full) dan pastikan PASS setelah semua work log format diperbaiki.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Shared frontend + flag registry | test_prototype_contracts::test_every_lab_flag_has_a_toggle | Tanpa registry yang benar, feature flag tidak punya toggle — lab fitur tidak tampil di prototipe. |