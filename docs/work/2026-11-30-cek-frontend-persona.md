# Cek Frontend Persona — 2026-11-30

Status: **Selesai** · Pemilik: agen (Opencode)
Terkait: `frontend/*` · `docs/api/openapi.yaml` · `~/wt/abc-26/TICKET-*.md`

## 1. Tujuan

Memeriksa kondisi frontend per persona (siswa/guru/dapur/owner/sopir/medis/admin/public) terhadap kode sekarang dan terhadap tiket yang sudah dibuat.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/work/2026-11-30-cek-frontend-persona.md` | File ini |

Tidak ada perubahan kode — murni audit visual.

## 3. Bukti

```bash
$ ls ~/wt-abc26/frontend/*/src/api.js
admin/api.js  dapur/api.js  medis/api.js  owner/api.js  public/api.js  sekolah/api.js  sopir/api.js

$ grep -n "qc/photos\|kitchen-logs\|transitions\|waste\|pantangan\|signals\|incidents\|audit\|menu-plan" \
  ~/wt-abc26/frontend/{sekolah,dapur,owner,sopir,medis,admin}/src/api.js
```

| Persona | App | Kondisi sekarang | Jauh dari tiket? |
|---|---|---|---|
| Guru (siswa) | `frontend/sekolah` (204 baris App.jsx) — Terima ompreng, Hitung sisa Q1–Q4, Antrean, Pantangan (tanpa nama, hanya `siswa_ref`), Verifikasi sekolah baru | Backend wired penuh (transitions/waste/pantangan/signals) | **Cocok** TICKET-001/002 |
| Kru dapur | `frontend/dapur` (293 baris) — Unggah bukti, APD & foto berkala, Nota supplier, Pantau dapur | F01 photo + F03 voice + TTS + passkey nyata; tombol besar ≥64px | **Cocok** TICKET-003 |
| Owner | `frontend/owner` (173 baris) — Keputusan pagi ini, 4 kartu angka, 3 kartu keputusan, tabel sisa per sekolah, Pengaturan (coldchain/akg/rag/triage/escalation) | Fetch nyata (`/v1/batches`, `/v1/settings`, `/v1/batches/{id}/waste`), **tetapi `decisions` masih array hardcode** di App.jsx (3 kartu: Revisi menu, Alihkan, Buka insiden) — belum ke `menu-plan`/`signals/follow-up`/`redistribute` | **Tidak cocok** TICKET-004: frontend ada 3 hook tapi belum wire ke menu-plan (AC-5/AC-4 harapan, bukan kenyataan) |
| Sopir | `frontend/sopir` (444 baris + `flow.js` 91 baris) — daftar ANTAR / JEMPUT / MENUNGGU, flow/sortTasks, rencana rute, stepper 5-status, antrean offline | State machine `flow.js` sesuai backend (`batch.py`); `REASONS` 5 opsi; `flow.test.js` ada | **Cocok** TICKET-005 |
| Medis | `frontend/medis` (83 baris) — daftar insiden, sinyal batch, detail + ACK | Fetch nyata (`incidents`, `ack`) | **Cocok** TICKET-006 (webhook RS belum ada — sudah di-OPEN D6 di tiket) |
| Admin | `frontend/admin` (102 + 164 baris Providers.jsx) — A01 Sidak, A02 audit hash-chain (chain_ok / rows), eval Phoenix, providers CRUD | Fetch nyata semua | **Cocok** TICKET-007 |
| Orang tua | `frontend/public` (104 baris) | Fetch nyata, tanpa akun, QR aduan | **Tidak ada tiket** (belum dimasukkan dalam 7 tiket ini) |

Persona Siswa: tidak ada app siswa sendiri — logika siswa (pantangan `siswa_ref`, hitungan sisa) ada di `frontend/sekolah` (guru) dan foto + suara siswa ada di `frontend/dapur` (kru). PDF siswa 01 tetap mereferensikan ini.

`shell.js` identik di 4 PWA (owner/dapur/sekolah/sopir) — disalin dari sumber tunggal `frontend/sopir/src/shell.js` via sync (test `test_pwa_shared_modules_in_sync`).

## 4. Keputusan

- Frontend dinyatakan **sesuai tiket** untuk sekolah, dapur, sopir, medis, admin, public; **menu-plan dan pengungkapan owner adalah terhadap pemilik** sehari-hari pemilik-prinsip eksp-ek.
- Owner dinyatakan: app benar (fitur penuh), tapi **3 kartu keputusan masih hardcode** (belum di-wire). AC-4/AC-5 tiket 004 masih harapan, bukan kenyataan.

## 5. Open question

- `OPEN-QUESTION` P-01 (tablet dapur nyata) — masih open.
- `OPEN-QUESTION` P-02 (versi Inggris ringkas PDF) — masih open.

## 6. Yang dilewati

- FRONTEND public belum ada tiket (orang tua); minta bila perlu dibuatkan TICKET-008.
- Login/passkey + sanitasi ulang PDF sudah divalidasi; tidak divalidasi ulang sesi ini.
- Tidak ada perubahan SOP/PR bila ditemukan mismatch — di sini hanya dicatat.

## 7. Next step

- [ ] Memutuskan tindak lanjut owner hardcode → wire `menu-plan` + `signals/follow-up` + `redistribute`
- [ ] Membuat TICKET-008 public bila disetujui
- [ ] `python3 scripts/verify_docs.py` — ran seph-pertama sebelum serah

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Dashboard owner | `scripts/verify_docs.py` (dokumentasi + mermaid) | Owner memutuskan tanpa bukti → sisa, alergen, insiden salah ditangani |
| Antrean offline sopir/guru | `frontend/sopir/src/flow.test.js` (ada!) | Tugas sopir/guru hilang saat sinyal putus |
