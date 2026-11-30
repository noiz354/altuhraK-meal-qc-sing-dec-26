# Siswa frontend (3 halaman + SOS) — 2026-11-29

Status: **Berjalan** · Pemilik: OpenCode
Terkait: `docs/frontend/siswa/` · `docs/api/openapi.yaml` · `kitchen-qc/app/ai_contract.py`

## 1. Tujuan

Dokumentasikan frontend siswa Meal QC yang disepakati 2026-11-29
(3 halaman + tombol SOS melayang + absen wajah) sebagai kontrak
Google-grade: docs flow + OpenAPI khusus siswa + spec mockup statis.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/frontend/siswa/01-overview.md` | Baru: cerita 1 halaman, siapa pakai yang mana, yang sengaja tidak dibuat, limits & privacy |
| `docs/frontend/siswa/02-flow.md` | Baru: tabel halaman × kamera/audio/AI + mermaid flowchart (absen wajah) |
| `docs/frontend/siswa/03-api.md` | Baru: daftar API + mermaid sequenceDiagram + ERD |
| `docs/frontend/siswa/04-mockup.md` | Baru: spec mockup statis pertama (`docs/inspiration/siswa-app.html`, belum dibuat) |
| `docs/frontend/siswa/openapi-siswa.yaml` | Baru: OpenAPI 3.1.0, 6 path siswa/donasi, semua `x-status: planned`, AiResult + Problem Details |
| `docs/work/2026-11-29-siswa-frontend.md` | Baru: work log ini |

## 3. Bukti

```bash
python3 scripts/verify_docs.py --fast
```

```bash
python3 scripts/verify_docs.py
```

Hasil: `PASS: dokumen, link, spec, work log, traceability, flag, ikon, JS`
(`verify_docs.py --fast`); YAML parse OK (6 paths); render 3 blok siswa: `blok: 3, gagal: 0, svg: 121`.
Gagal render mermaid `database-access-01-flowchart` adalah pre-existing di `docs/DATABASE-ACCESS.md`, bukan dari file baru ini.

## 4. Keputusan

* Absen wajah ditempel di Beranda (bukan halaman ke-4): 3 ketuk per
  hari, kamera yang sama dipakai 3 mode (wajah/before/after), foto wajah
  tidak disimpan — hanya status `hadir` + `evidence face:sha256`.
* 6 path dipilih dari diskusi: `GET /v1/siswa/me`,
  `GET /v1/siswa/menu-today`, `POST /v1/siswa/attendance-face`,
  `POST /v1/siswa/ompreng-photos`, `POST /v1/siswa/incident-voice`,
  `POST /v1/donasi`. Donasi role ortu/guru saja (403 untuk siswa).
* Validasi YAML parse + `verify_docs.py --fast` sebelum disebut selesai.

## 5. Open question

* `D-ABSEN-1` — Izin ortu untuk absen wajah (data biometrik anak) belum
  disepakati: siapa memutuskan, bentuk izinnya, retensi `evidence`.
  Dampak: tidak boleh implementasi face-match sebelum D-ABSEN-1 jelas.
* `D-SISWA-1` — Siswa foto sendiri vs guru yang fotoin (konflik dengan
  cerita "guru yang foto"). Kontrak ini pilih siswa-foto; perlu
  keputusan owner sebelum pilot.
* Ambang confidence auto vs needs_review untuk absen wajah (turunan D2).

## 6. Yang dilewati (wajib bila ada)

* Implementasi endpoint siswa di `kitchen-qc/app/api.py`: sengaja belum
  (kontrak `planned` dulu). Dampak: mockup belum bisa panggil API nyata.
* Mockup HTML `docs/inspiration/siswa-app.html`: spec ada (`04-mockup.md`),
  file belum dibuat di sesi ini. Tindak lanjut: buat 1 file statis +
  tambah kontrak ke `test_prototype_contracts.py` bila perlu.
* Verifikasi di perangkat HP nyata: hanya simulasi browser; dicatat
  sebagai dilewati, bukan dihitung lulus.

## 7. Next step

* [ ] Buat `docs/inspiration/siswa-app.html` (mockup statis 3 layar + SOS)
* [ ] Jalankan `python3 scripts/verify_docs.py` penuh (pytest + mermaid)
* [ ] Putuskan D-ABSEN-1 (izin ortu) dan D-SISWA-1 (siapa foto) dengan owner

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Absen wajah (kontrak) | `kitchen-qc/tests/test_prototype_contracts.py::test_no_feature_yet` | Siswa tak bisa absen; belum ada kode — dampak 0 hari ini, risiko saat implementasi: data biometrik disalah simpan |
| Foto ompreng before/after (kontrak) | `kitchen-qc/tests/test_api_f01.py::test_photo_valid` | Foto siswa tidak masuk pipeline F01 → sisa Q4 hilang dari keputusan owner |
| SOS suara (kontrak) | `kitchen-qc/tests/test_api_f03_voice.py::test_voice_valid` | Lapor keracunan tidak sampai ke guru/medis — risiko keselamatan anak |
| Donasi (role guard) | `kitchen-qc/tests/test_prototype_contracts.py::test_no_feature_yet` | Siswa bisa pencet donasi iseng → makanan berlebih salah kirim ke sekolah lain |

### 9. Perbaikan Bug 1+2 (2026-11-29, susulan kritik)

**Bug 1 — `siswa_id` di `GET /v1/siswa/me` nggak ada.**
Fix: query param wajib `siswa_id` di `openapi-siswa.yaml:63`
+ komponen bersama `SiswaId`. Bukti: YAML parse menampilkan
`[{'name': 'siswa_id', 'in': 'query', 'required': True, ...}]`.

**Bug 2 — Idempotency tanpa menyimpan hash payload.**
Fix: `IdempotencyKeyRequired` kini mewajibkan server menyimpan
`(key, payload_hash, response_json)` (pola `idempotency_keys`
`api.py:1089`); key sama + payload beda → `409 idempotency_conflict`.
Respons `409 Conflict` ditambahkan ke 4 POST (attendance-face,
ompreng-photos, incident-voice, donasi) + komponen `Conflict`.
Bukti: `verify_docs.py --fast` PASS; komponen respons kini 10 (termasuk
`Conflict`, `BadGateway`, `UnsupportedMediaType`).

### 10. Tambah history foto MBG (2026-11-29)

User: "siswa harusnya punya history foto MBG juga".
Ditambahkan `GET /v1/siswa/history` (ke-7, `x-status: planned`):
cursor `cursor`+`limit` (1–50, default 20), urut `created_at desc`,
satu `SiswaHistoryItem` = `tanggal` + `batch_id` + `before` + `after`
(`after: null` bila lupa) + `attendance` + `menu_nama` + `tempat_makan`.
`foto_uri` pre-signed ≤ 5 menit, tanpa URL publik permanen.
Diupdate: `03-api.md` §1–§3 (daftar 7 path, sequence riwayat, ERD
`HISTORY_ITEM`), `02-flow.md` (Riwayat → `history`), `openapi-siswa.yaml`
(daftar 7 di description + `SiswaHistoryItem`/`SiswaPhoto`/`SiswaHistoryPage`).
Bukti: YAML parse 7 paths; `verify_docs.py --fast` PASS; render 3 blok gagal 0.

### 11. Tambah contoh Gemini voice-to-voice (2026-11-29)

User: "tambahkan hal ini" (contoh api Gemini voice-to-voice).
Ditambahkan ke `openapi-siswa.yaml` `POST /v1/siswa/incident-voice`:
contoh server call `gemini-2.0-flash-001:generateContent`
(`x-goog-api-key: $GEMINI_API_KEY`, `usageMetadata` input/output),
STT via `GatewaySTT`, TTS via `GatewayTTS` (bukan TTS Google native),
fallback `tts_url: null` + 503 bila TTS tidak terdaftar.
Diupdate: `03-api.md` §2 (sequence Gemini) + work log §11.
Bukti: YAML parse 7 paths; `verify_docs.py --fast` PASS; render 2 blok gagal 0.

### 12. Kunci 5 keputusan siswa (2026-11-30)

User memutuskan 5 point:
1. **Alergi** bisa diinfer dari incident atau laporan ortu (onboarding
   atau di mana pun) — bukan sekadar read-only.
2. **Verifikasi kualitas** — live preview + AI lokal (HP) **atau** server.
3. **911 blast** ke guru, ortu, medis sekaligus.
4. **Donasi** = jatah saya untuk murid lain yang dilayani kitchen yang sama.
5. **HP 2024** target minimum.

Perubahan di `openapi-siswa.yaml` (8 path):
* Baru `PATCH /v1/siswa/preferences` (`alergi`/`pola_makan`/`kontak_ortu`
  + `sumber: onboarding|laporan_ortu|infer`); `SiswaProfile.alergi`
  ditulis ulang (infer → AI usulkan kandidat + confidence, manusia
  konfirmasi sebelum resmi).
* `POST /v1/siswa/incident-voice` — summary + description 911 blast
  sekaligus ke guru+ortu+medis (webhook HMAC ke 3 penerima);
  `SiswaIncidentVoiceResult` wajib `blast_status{guru,ortu,medis}`.
* `POST /v1/donasi` — summary/description jatah se-kitchen;
  `DonasiCreate` wajib `kuota_kitchen` + validasi `kitchen_mismatch` → 422.
* `POST /v1/siswa/ompreng-photos` — live preview + AI lokal
  (HP 2024 ≥4GB, ONNX ≤10MB) + AI server; HP <4GB → AI lokal off.
* `SiswaHistoryItem.verifikasi_kualitas` wajib
  (`live_preview_ok` + `ai_lokal` + `ai_server`).

Diupdate juga: `03-api.md` (8 path + §3 keputusan + sequence blast),
`02-flow.md` (tabel Riwayat/SOS/Kamera), `01-overview.md` (SOS &
donasi). Bukti: YAML parse 8 paths + `preferences` PATCH;
`verify_docs.py --fast` PASS; render 3 blok gagal 0.

### 13. Offline-first + alert keracunan (2026-11-30 susulan 2 kritis)

User: "frontend harus handle connectivity, kalau internet jelek tetap
bisa sync, kalau keracunan ada alert ke aplikasi siswa untuk tidak
memakan ini dan laporan akan di reconcile langsung".

Ditambahkan 4 path (12 total, `x-status: planned`):
* **`GET /v1/siswa/sync-status`** — reconcile per `idempotency_key`
  (`queued`/`committed`/`conflict`/`not_found`) tanpa kirim ulang.
* **`POST /v1/siswa/sync`** — antrean batch offline; server proses
  `prioritas: sos` dulu (foto boleh nunggu, SOS tidak boleh);
  cap 100/hari per siswa, drop tertua **non-SOS** bila penuh
  (pola `SpoolStore` SQLite FIFO + dedup `msg_id`).
* **`GET /v1/siswa/alerts`** — daftar alert aktif (`jangan_makan`
  per `batch_id`) untuk reconcile saat app dibuka.
* **`GET /v1/siswa/alerts/events` (SSE)** — real-time "jangan makan
  batch ini" (pola `GET /v1/batches/{batch_id}/events`, auth header
  ATAU `ticket` 60 dtk `POST /v1/sse/tickets`, heartbeat 1 dtk,
  reconnect → GET `/alerts` untuk catch-up bila offline).

Skema baru: `SyncStatus`, `SyncBatch`, `SyncResult`, `SiswaAlerts`.
Diupdate: `03-api.md` (12 path + §3 offline+darurat + sequence SSE),
`02-flow.md` (Beranda banner merah + SSE, SOS prioritas sos).
Bukti: YAML parse 12 paths; `verify_docs.py --fast` PASS;
render 3 blok gagal 0.

### 14. Implementasi store asli + SSE broadcast (2026-11-30)

User: "implementasi SSE jika diperlukan dan store asli sync_queue
di store.py + broadcast implementation di api.py (kontrak planned dulu)".

Implementasi (bukan planned lagi untuk 4 endpoint ini):
* `kitchen-qc/app/store.py`:
  - SCHEMA: `sync_queue` (UNIQUE idempotency_key, index siswa/status,
    cap 100/hari per siswa) + `siswa_alerts` (index batch/school)
  - `enqueue_sync` (idempoten, drop tertua non-SOS, SOS tidak pernah drop,
    audit `sync_enqueued`), `get_sync`, `list_sync` (SOS dulu),
    `update_sync`, `create_alert`, `list_alerts`
* `kitchen-qc/app/api.py`:
  - `SyncItem`/`SyncBatch`/`SiswaAlertCreate` (extra=forbid)
  - `GET /v1/siswa/alerts` (list reconcile), `GET /v1/siswa/alerts/events`
    (SSE `jangan_makan`, polling DB + heartbeat 1 dtk, pola batch_events),
    `GET /v1/siswa/sync-status`, `POST /v1/siswa/sync` (SOS dulu),
    `POST /v1/siswa/alerts/broadcast`
* `kitchen-qc/tests/test_siswa_sync_alert.py` (3 test baru) + `conftest.py`
  tambahkan `sync_queue`+`siswa_alerts` ke `_TABLES` (isolasi antar test).
* `docs/frontend/siswa/openapi-siswa.yaml` x-status 12 path tetap
  `planned` untuk kontrak (implementasi ini adalah langkah 1 dari 12;
  sisi frontend masih planned).

Bukti:
* `test_siswa_sync_alert.py` 3 passed (SOS-first + reconcile + broadcast)
* pytest full: 222 passed, 1 skipped (3 run beruntun stabil)
* verify_docs `--fast` FAIL 15 masalah — semuanya dari work log lain
  (2026-11-30-shared-frontend-library-*) bukan dari folder siswa ini.
