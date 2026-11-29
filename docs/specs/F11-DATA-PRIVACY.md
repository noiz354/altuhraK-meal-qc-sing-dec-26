# F11 — Data, Retensi & Privasi (live monitor)

> **Feature ID** F11 · **Dokumen** data + privasi · **Versi** v1.0 · **Status** Review · **Diperbarui** 2026-11-27
> **Induk** `specs/F11-live-kitchen-monitor.md` (FR-6, FR-7) · **Aturan** `00-CONSTITUTION.md` P4, `02-DOMAIN-SPEC.md` §5 I4
> **Kontrak tulis** `specs/F11-API-CONTRACT.md` §5 · **Kode** `app/store.py`, `app/live.py`

P4 di proyek ini mengikat: **tanpa wajah siswa, tanpa CCTV di area sekolah, retensi foto 30
hari.** Dokumen ini menjelaskan bagaimana F11 memenuhinya — dan bagian mana yang **tidak**
bisa dipenuhi perangkat lunak, sehingga harus dipenuhi aturan operasional.

## 1. Prinsip yang mengikat

| # | Prinsip | Konsekuensi teknis |
|---|---|---|
| D1 | Frame adalah **foto**, bukan rekaman | satu baris = satu JPEG; tidak ada video tersimpan |
| D2 | Retensi 30 hari, otomatis | job harian menghapus baris + berkas + menulis audit |
| D3 | Kamera hanya di dapur/plating | daftar kamera di env; tidak ada kamera area siswa |
| D4 | Tidak ada biometrik | **tidak ada** deteksi wajah, tidak ada embedding, tidak ada skor orang |
| D5 | Mask bersifat konfigurasi, bukan model | persegi hitam digambar Pillow; tanpa inferensi |
| D6 | Semua akses tercatat | `audit_logs` untuk simpan/hapus; log JSON untuk baca |

### 1.1 Yang tidak boleh dibangun (walaupun repo memungkinkan)

`ORB-HD/deface` (MIT, CPU, jalan tanpa GPU) **layak secara teknis** tetapi **tidak dipakai** di
jalur ini: deteksi wajah di server berarti (a) inferensi lokal di luar provider gateway (P1), dan (b)
memproses biometrik yang justru dilarang P4. Repo itu dicatat di riset sebagai bukti bahwa
blur wajah mungkin tanpa GPU — bukan sebagai izin memakainya. Bila kelak wajah harus
dihilangkan, urutannya: **jangan arahkan kamera ke orang** (D3) → mask persegi (D5) → baru
diskusi model, dengan keputusan tertulis.

## 2. Skema

```sql
CREATE TABLE live_frames (
  id             TEXT PRIMARY KEY,
  camera_id      TEXT NOT NULL,
  source         TEXT NOT NULL CHECK (source IN ('phone','onvif_snapshot','mjpeg_proxy')),
  mode           TEXT NOT NULL CHECK (mode IN ('monitoring','qc')),
  rung           TEXT NOT NULL CHECK (rung IN ('L4','L3','L2','L1','L0a','L0b')),
  bytes          INTEGER NOT NULL CHECK (bytes > 0),
  width          INTEGER NOT NULL CHECK (width > 0),
  height         INTEGER NOT NULL CHECK (height > 0),
  dhash          TEXT NOT NULL,
  masked         INTEGER NOT NULL DEFAULT 0 CHECK (masked IN (0,1)),
  captured_at    TEXT NOT NULL,
  received_at    TEXT NOT NULL,
  record_id      TEXT,
  media_path     TEXT NOT NULL,
  UNIQUE (camera_id, id)
);
CREATE INDEX live_frames_received ON live_frames (received_at);
CREATE INDEX live_frames_camera_time ON live_frames (camera_id, received_at DESC);

CREATE TABLE idempotency_keys (
  key         TEXT PRIMARY KEY,
  record_id   TEXT NOT NULL,
  frame_id    TEXT,
  created_at  TEXT NOT NULL
);
```

Tidak ada kolom: nama orang, wajah, lokasi GPS, audio, `student_id`, `crew_id`. Bila kelak ada
kebutuhan "siapa yang menyalakan kamera", jawabannya `camera_id`, bukan identitas orang.

Postgres (saat migrasi ADR-0004): tipe `TEXT` → `text`, `INTEGER` → `integer`, dan
`captured_at/received_at` → `timestamptz`. Berkas media pindah ke Object Storage (penyedia terkelola belum ditetapkan)
dengan lifecycle 30 hari.

## 3. Jalur tulis (urutan wajib)

```mermaid
flowchart TD
  A["POST /v1/qc/photos"] --> B{"idempotency key dikenal?"}
  B -->|"ya, < 24 jam"| Z["200 body tersimpan<br/>tanpa tulis, tanpa model"]
  B -->|"tidak"| C["precheck: ukuran, format, blur"]
  C --> D{"mask kamera ada?"}
  D -->|"ya"| E["gambar persegi hitam<br/>Pillow, tanpa model"]
  D -->|"tidak"| F["frame apa adanya"]
  E --> G["tulis media/live/.../id.jpg"]
  F --> G
  G --> H["INSERT live_frames"]
  H --> I{"mode"}
  I -->|"monitoring"| J["qc_records: verdict=unassessed<br/>gate=monitoring_only"]
  I -->|"qc"| K["provider gateway Vision (P1) -> AiResult -> qc_records"]
  J --> L["audit_logs: frame_stored"]
  K --> L
  L --> M["INSERT idempotency_keys"]
```

Urutan ini penting: **mask sebelum simpan**, bukan sesudah. Tidak boleh ada satu detik pun
berkas tidak-ter-mask ada di disk, karena job lain (thumbnail, ekspor) bisa mengambilnya.

## 4. Retensi

| Hal | Nilai | Sumber |
|---|---|---|
| Umur frame | 30 hari | P4 + `LIVE_RETENTION_DAYS` |
| Pemicu | job harian (cron/harian saat start) | FR-6 |
| Yang dihapus | baris `live_frames`, berkas `media_path`, `idempotency_keys` yang lebih tua | FR-6 |
| Yang **tidak** dihapus | `qc_records` + `audit_logs` (bukti keputusan, bukan foto) | `02-DOMAIN-SPEC.md` §7 |
| Bukti | satu baris audit `frame_purged` per frame | FR-6 |
| Idempoten | run kedua = 0 baris audit baru | FR-6 AC |

Pengecualian yang harus disadari: bila `record_id` tertaut (frame menjadi bukti keputusan QC),
foto aslinya ikut terhapus pada hari ke-30. Yang tersisa adalah `qc_records` (verdict,
confidence, evidence, dhash). Bila audit hukum membutuhkan foto lebih lama, itu **perubahan
konstitusi**, bukan pengecualian diam-diam — catat sebagai `Q-F11-10`.

## 5. Mask (pengganti face blur)

```json
"QC_CAMERAS": {
  "cctv1": {
    "url": "http://10.0.0.11/onvif-http/snapshot",
    "user": "viewer", "pass": "…",
    "source": "onvif_snapshot",
    "mask": [[0, 0, 1920, 300], [0, 780, 1920, 300]]
  }
}
```

| Aturan | Nilai | Alasan |
|---|---|---|
| Koordinat | piksel pada frame **asal** | tidak bergantung resize |
| Bentuk | persegi penuh, isi hitam `#000000` | tidak bisa di-unblur; blur bisa dibalik sebagian |
| Diterapkan | sebelum simpan dan sebelum kirim ke model | satu varian frame saja |
| Batas | total luas ≤ 50% frame | di atas itu QC mustahil; start gagal (`RuntimeError`) |
| Validasi | `x,y ≥ 0`, `w,h > 0`, `x+w ≤ lebar`, `y+h ≤ tinggi` | salah → `RuntimeError` saat start, bukan 500 saat request |

Mask **tidak** menggantikan aturan framing. Mask adalah jaring pengaman untuk area yang tidak
bisa dihindari (lorong, pintu); kamera tetap tidak boleh diarahkan ke area siswa.

## 6. Akses & audit

| Aksi | Dicatat | Isi |
|---|---|---|
| Simpan frame | `audit_logs` `frame_stored` | `record_id`, `camera_id` |
| Qc dari frame | `audit_logs` `qc_result_created` (sudah ada) | `record_id` |
| Hapus (retensi) | `audit_logs` `frame_purged` | `record_id` = id frame |
| Baca frame | log JSON `live_frame_served` | `camera_id`, `bytes`, `latency_ms`, `x_api_key_id` |
| Baca daftar frame | log JSON `live_frames_listed` | `camera_id`, `from`, `to`, `count` |

`x_api_key_id`: karena auth sekarang satu kunci global (`QC_API_KEY`), nilainya adalah
`sha256(key)[:8]` — cukup untuk membedakan pemakai tanpa menyimpan rahasia, dan **tidak**
mengklaim identitas orang. RBAC per pengguna adalah `A6`/gap terpisah, bukan bagian F11.

**Yang tidak dicatat:** URL kamera lengkap (bisa memuat user/pass), isi gambar, koordinat.

## 7. Hak subjek & penghapusan

- Permintaan "hapus frame saya" dari kru: `DELETE` per `camera_id` + rentang waktu, dieksekusi
  manual oleh admin (belum ada endpoint — `Q-F11-11`), dengan bukti `frame_purged`.
- Tidak ada data pribadi yang bisa ditelusuri ke siswa: frame tidak menyimpan wajah secara
  sengaja, tetapi **bisa** memuat orang yang lewat. Karena itu (a) retensi 30 hari, (b) mask,
  (c) akses hanya kunci API, (d) label "pemantauan" di UI.

## 8. Risiko residual (jujur)

| Risiko | Mengapa belum tertutup | Mitigasi sekarang |
|---|---|---|
| Orang (bukan siswa) terlihat di frame | tidak ada deteksi orang | mask + framing + retensi 30 hari |
| Satu kunci API untuk semua | belum ada RBAC | `x_api_key_id` di log; RBAC = gap A6 |
| Frame dipakai sebagai bukti hukum | frame monitoring bukan bukti QC | label `monitoring_only`, `gate` tidak pernah `auto` |
| Berkas yatim bila crash setelah tulis media | tulis media lalu DB | job retensi memindai media tanpa baris (orphan sweep) saat run harian |
| HP kru memotret area terlarang | tidak bisa dikontrol server | instruksi pemasangan + mask; audit frame |

## 9. Open question

| ID | Pertanyaan | Dampak |
|---|---|---|
| `Q-F11-10` | Apakah foto bukti QC boleh ikut terhapus hari ke-30? | bila tidak, butuh kelas retensi berbeda → amandemen P4 |
| `Q-F11-11` | Siapa berwenang menghapus frame lebih awal, dan lewat apa? | tanpa ini, permintaan penghapusan manual = operasi DB langsung |
| `Q-F11-12` | Apakah `masked=1` wajib untuk semua kamera CCTV? | bila ya, validasi start menolak kamera tanpa mask |
