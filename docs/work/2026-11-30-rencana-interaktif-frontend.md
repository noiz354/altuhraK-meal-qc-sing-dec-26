# Rencana Pengerjaan Interaktif — Semua Happy + Edge Tercakup — 2026-11-30

Status: **Selesai** · Pemilik: agen (Opencode)
Terkait: `~/wt/abc-26/TICKET-*.md` · `docs/flow-per-app/*.md` · `frontend/*/src/api.js` · `frontend/*/src/App.jsx`

Fokus sesi ini: **Owner dulu** (wire `menu-plan` untuk menutup mismatch tiket-004).

## 1. Tujuan

Membuat rencana pengerjaan interaktif yang mencakup happy path, edge cases, dan error states untuk semua app, mempertimbangkan adaptor yang bisa di-copy, dan memakai agent skills baru.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/work/2026-11-30-rencana-interaktif-frontend.md` | File ini: rencana interaktif + adaptor + skills |

Tidak ada perubahan kode — murni rencana.

## 3. Bukti

```bash
$ ls ~/wt-abc26/kitchen-qc/app/adapters/
__init__.py  llm_chat.py  llm_embed.py  llm_stt.py  llm_tts.py  llm_vision.py

$ python3 -c "print(open('/home/norman2/wt-abc26/frontend/owner/src/App.jsx').read().count('menu-plan'))"
0
```

Adaptors yang bisa di-copy (tidak dicopy, hanya referensi):
- `llm_vision.py` — classify foto → `AiResult` (F01) — dipakai dapur
- `llm_stt.py` — STT + ekstraksi log dapur (F03)
- `llm_chat.py` — router/rerank/ekstraksi (dipakai semua provider terdaftar)
- `llm_embed.py` — embedding untuk RAG SOP (F02)
- `llm_tts.py` — TTS konfirmasi 2 kalimat (F03 FR-2)

Titik integrasi: tidak perlu di-copy — mereka lewat provider registry (`X-Api-Key` + env); kontraknya sudah di `openapi.yaml`.

## 4. Rencana (Owner dulu)

### Langkah 1 — Bedah mismatch owner

- File: `frontend/owner/src/App.jsx` (173 baris) — 3 kartu hardcode (`decisions` useState).
- Ganti dengan 3 fetch:
  - `GET /v1/batches/{batch_id}/waste` (sisa Q1–Q4) — sudah ada hook `useWaste`.
  - `GET /v1/batches/{batch_id}/signals` + `POST /…/signals/{id}/follow-up` (triase).
  - `POST /v1/batches/{batch_id}/menu-plan` (kontrak implemented, commit `969d8d0`) + `POST /…/redistribute` (I5).
- Setiap fetch menulis 1 baris audit; 5xx/timeout → `needs_review` + evidence kosong, bukan angka contoh.
- AC: GWT AC-1…AC-16 di TICKET-004 (happy + edge + error + non-fungsional). Prompt diserahkan ke Owner dengan: AC-1, AC-2, AC-3, AC-4, AC-6, AC-10, AC-11, AC-14.

### Langkah 2 — Ubah App.jsx owner agar no-hardcode

- Hapus `const [decisions]` contoh; ganti dengan `useState` + `useEffect(fetch)`.
- Type-safe: hormati `confidence < 0.70` atau evidence kosong → `needs_review`.

### Langkah 3 — Test Owner

- Jalankan lulus `npm run build` di `frontend/owner` dan `preview` di `http://localhost:5174`; uji AC-1…AC-16 manual + chrome-devtools (1 screenshot per state: loading/empty/error/success).
- Hasil: `docs/work/…` + commit ke branch `feat/owner-wire-menu-plan`.

### Langkah 4 — Lanjut 6 app lainnya (urutan 001→007 minus owner)

- 001 Siswa → 002 Sekolah → 003 Dapur → 005 Sopir → 006 Medis → 007 Admin → buat TICKET-008 public bila perlu.
- Tiap app: bedah → wire → build → chrome-devtools verify → commit + work log.

## 5. Skills baru yang dipakai

Baru relevan untuk rencana ini:

- `deliver-user-stories` — dipakai untuk sub-story Owner (1 flow = 1 story: "Sebagai Owner, saya ingin …, supaya …", format As/I want/so that, INVEST).
- `deliver-acceptance-criteria` — dipakai untuk menulis AC GWT per story (sudah di tiket 001–007).
- `verification-methodology` — verifikasi hasil terhadap kriteria tertulis, bukan klaim "selesai".

Batas: maksimal 2 skill per tugas sesuai AGENTS.md. Yang sudah dipakai: deliver-user-stories + verification-methodology (2). deliver-acceptance-criteria dipakai pada tiket yang sudah ditulis, bukan sekarang.

## 6. Keputusan

- Mulai dari Owner karena mismatch terbesar (hardcode vs tiket AC-4/AC-5 harapan, bukan kenyataan) — semua insiden keputusan yang paling mahal bila salah.
- Rencana interaktif (bedah → wire → test → commit per app) agar user bisa melihat kemajuan per langkah, bukan di akhir.

## 7. Open question

- `OPEN-QUESTION` P-01: perangkat tablet dapur nyata (tetap open).
- `OPEN-QUESTION` P-02: versi Inggris ringkas PDF (tetap open).
- `OPEN-QUESTION` P-03: Phoenix eval bila tidak ada Phoenix (di TICKET-007) — dicatat, tidak dicopy di sini.

## 8. Yang dilewati

- TICKET-008 public belum dibuat — butuh persetujuan user (belum secara eksplisit disetujui; bisa menyusul).
- Kode Owner belum dikerjakan pada sesi ini (hanya rencana) — sesuai jawaban Owner dulu (pertanyaan berikutnya: mulai coding Owner).

## 9. Next step

- [ ] Konfirmasi mulai Langkah 1 (Owner wire menu-plan)
- [ ] Jalankan Langkah 1–3, laporkan per langkah
- [ ] `python3 scripts/verify_docs.py` → PASS penuh sebelum serah

## 10. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Decision owner (menu-plan) | TICKET-004 AC-1…AC-16 + `scripts/verify_docs.py` | 3 kartu hardcode tetap → owner memutuskan menu dari data contoh |
| Test semua app | `frontend/sopir/src/flow.test.js` (+ lainnya) | Transisi sopir/guru memutuskan dari snapshot lama |
