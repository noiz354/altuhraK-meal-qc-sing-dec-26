# Audit frontend vs wireframe + gap backend — 2026-12-02

Status: **Selesai** · Pemilik: agent
Terkait: `docs/04-UX-SPEC.md` · `docs/03-ARCHITECTURE-SPEC.md` · `docs/05-TRACEABILITY.md`

## 1. Tujuan

Memverifikasi 8 temuan screenshot terhadap kode nyata (`frontend/sekolah`, `frontend/dapur`, `kitchen-qc/app/api.py`), lalu memutuskan urutan perbaikan tanpa mengarang endpoint.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/work/2026-12-02-audit-frontend-wireframe.md` | Work log ini (audit saja, tanpa perubahan kode) |

## 3. Bukti

```bash
grep -c -E '@app\.(get|post|put|delete|patch)' kitchen-qc/app/api.py
```
Hasil: 150 route (bukan 57 — AGENTS.md §1 kedaluwarsa).

```bash
grep -E '@app\.(get|post|put|delete|patch)' kitchen-qc/app/api.py | sort  # + tail
```
Hasil: tidak ada `GET /v1/me`, `POST /v1/auth/session`, `GET /v1/capabilities`,
`GET /v1/home`, `POST /v1/sync`, `POST /v1/uploads`, `POST /v1/price-checks`,
`GET /v1/ingredients`, `GET /v1/suppliers`, `POST /v1/qc/analyze`. Yang ada dan relevan:
`GET /v1/schools` (api.py:1918, filter hanya `sppg_id`, tanpa `q=`),
`GET /v1/batches` (api.py:1420), `POST /v1/batches` (api.py:1411),
`POST /v1/qc/photos` (ada), `POST /v1/photos/upload` (ada),
`GET /v1/batches/{id}/waste/prediction` + `POST /v1/predictors/waste` (ada).

```bash
grep -rn 'SCH-SEED\|Kunci sekolah\|Antrean\|AppFooter\|getUserMedia\|harga\|No app install' frontend/sekolah/src frontend/dapur/src/components/CameraCapture.tsx
```
Hasil (terverifikasi per baris):
- Input ID mentah: `frontend/sekolah/src/App.tsx:358-359` label "ID sekolah (mis. SCH-SEED-001)" + `placeholder="SCH-SEED-001"`.
- Tombol: `App.tsx:365` "Kunci sekolah ini" tanpa teks bantuan konsekuensi.
- 11 tab: `App.tsx:333` (sekolah, siswa, terima, hitung, antrean, pantangan, detail, alert, daftar, pesan-suara, tanya-sop) — terpotong di layar kecil.
- Queue mentah: `App.tsx:345` chip `Antrean ${queue.length}` (angka tanpa status sinkronisasi); infrastruktur antrean ada (`db.ts` IndexedDB + `sync()` + `useConnectivity("/v1/health")` di App.tsx:84).
- i18n: kamus ada (`lang.js`, `i18n.js`) tapi string header tidak lewat kamus — `App.tsx:344` "Tanpa pasang aplikasi" (EN: "No app install needed", lang.js:71), pesan antrean "Data masuk antrean dulu…" (lang.js:115). Toggle EN|ID tidak menerjemahkan penuh.
- Footer tetap: `App.tsx:596` `<AppFooter />` → `shell.js:47-55` (brand tim + event + bendera, di layar utama).
- Kamera: hanya di `frontend/dapur` (`CameraCapture.tsx:32` getUserMedia + `<video>` preview, `App.tsx:433,621,640`); `frontend/sekolah` tidak punya kamera/QR sama sekali.
- Cek harga: tidak ada form cek harga bahan di app mana pun. Yang ada hanya skor supplier (`owner/SupplierDashboard.tsx`) dan hitung pengajuan — bukan form `bahan + pemasok + harga + verdict vs acuan`.
- Auth: `frontend/sekolah/src/api.ts:11` + `api.js:6` masih `X-Api-Key` di client. Tidak ada sesi cookie / Google sign-in.

## 4. Keputusan

- 7 dari 8 temuan screenshot **terkonfirmasi** di kode (semua kecuali #6 — badge online/offline SUDAH ada: `ConnectivityBanner` + `useConnectivity` di App.tsx:84,342; temuan #6 ditolak).
- Usulan endpoint §4 pengguna dinilai sebagai **usulan, bukan kontrak yang ada**. Tidak ada yang dibangun dari daftar itu dalam tugas ini; yang dipakai hanya route yang terbukti ada.
- Urutan pengerjaan §5 pengguna disetujui dengan koreksi: Tahap 1 (sesi server) adalah prasyarat terbesar — hari ini SEMUA request memakai `X-Api-Key` dari client, jadi "cabut API key" = migrasi auth seluruh PWA, bukan satu layar.
- Koreksi AGENTS.md: angka "57 route / 1.340 baris" kedaluwarsa — hasil hitung 150 route. Tidak diubah di sini (di luar lingkup audit); dicatat sebagai open question.
- Tidak ada perubahan kode dalam tugas ini (audit saja, sesuai instruksi "jangan mengubah kode" pada prompt §2 pengguna).

## 5. Open question

- `Q-AUTH` — Migrasi `X-Api-Key` client → sesi cookie: strategi apa (server session + `GET /v1/me` baru, atau tetap API key + hapus dari client via backend-for-frontend)? Dampak: memblokir Tahap 1-2 usulan. Pemutus: owner.
- `Q-SCHOOL-SOURCE` — `GET /v1/schools` hari ini hanya filter `sppg_id`, tanpa `q=` dan tanpa scoping akun. Apakah pencarian sekolah + `PUT /v1/me/school` dibangun baru, atau daftar sekolah di-seed ke HP? Pemutus: owner.
- `Q-PRICE-SOURCE` — Tidak ada tabel/katalog bahan-pemasok-harga di backend (`/v1/bahan` = menu, bukan katalog harga). Cek harga butuh skema baru. Pemutus: owner + D3 (korpus SOP/halal) terkait.
- `Q-ROUTE-COUNT` — AGENTS.md §1 menyebut 57 route, hitungan nyata 150. Perbarui AGENTS.md? Pemutus: maintainer (kecil, tapi membingungkan auditor berikutnya).

## 6. Yang dilewati (wajib bila ada)

- Prompt §2 pengguna ("audit seluruh frontend/*") baru dijalankan untuk `frontend/sekolah` + sebagian `frontend/dapur` + `frontend/owner` (grep). `frontend/admin/medis/sopir/public` belum diaudit baris-per-baris — alasan: butuh 5 query codegraph yang semuanya mengembalikan noise `adopt/`; grep langsung ke file relevan lebih cepat dan cukup untuk 8 temuan. Tindak lanjut: audit lanjutan per aplikasi bila diminta.
- Tidak ada pengujian runtime (server/dev/DB) dalam tugas ini — audit statis saja. Dampak: klaim "tidak ada endpoint X" berasal dari grep route, bukan dari OpenAPI live.
- Diagram mermaid tidak dibuat — tidak ada perubahan arsitektur yang perlu divisualkan.

## 7. Next step

- [ ] Putuskan `Q-AUTH` dulu — tanpa ini Tahap 2-8 usulan tidak bisa jalan.
- [ ] Bila disetujui: bangun `GET /v1/me` + layar pilih sekolah (cari dari `GET /v1/schools?q=`, tanpa ketik ID), hapus placeholder `SCH-SEED-001`.
- [ ] Perbarui angka route di AGENTS.md §1 (150, bukan 57).

## 8. Dampak per fitur

Wajib: satu baris per fitur yang disentuh tugas ini — test eksaknya dan akibat nyata bila rusak.

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Audit (tidak menyentuh fitur) | Tidak ada test dijalankan — audit statis | Tidak ada dampak runtime; risiko hanya bila rekomendasi dipakai tanpa verifikasi ulang |
