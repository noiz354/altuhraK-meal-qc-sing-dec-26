# F11 — Client Adaptation Spec (tangga rung + antrean offline)

> **Feature ID** F11 · **Dokumen** algoritma klien · **Versi** v1.0 · **Status** Review · **Diperbarui** 2026-11-27
> **Induk** `specs/F11-live-kitchen-monitor.md` (FR-1, FR-2, FR-3) · **Kontrak** `specs/F11-API-CONTRACT.md`
> **Implementasi acuan (server, diuji)** `app/ml/m9_live_ladder.py` · **Klien** `docs/inspiration/live-ladder.js`
> **Test** `test_ml_m9_live_ladder.py` (Python = otoritas angka), klien hanya menyalin

Prinsip: **satu sumber angka** di server (`/v1/qc/live/policy`). Klien tidak menyimpan tabel
rung, tidak menyimpan ambang; klien hanya mengukur, memilih dari tabel, dan mengirim.

## 1. Rumus anggaran

```
uplink_Bps = uplink_kbps * 1000 / 8
budget_bytes(uplink_kbps, interval_s) = int(0.30 * uplink_Bps * interval_s)
```

Arti 0,30: frame boleh memakai **30%** kapasitas uplink. Sisa 70% untuk trafik lain di HP
yang sama (WhatsApp kru, sinkronisasi lain) dan untuk variasi antar-frame.

| Rung | uplink (kbps) | interval (s) | long_edge | q | est_bytes | median | budget_bytes | dari anggaran |
|---|---|---|---|---|---|---|---|---|
| L4 | 800 | 5 | 960 | 60 | 129 874 | 72 671 | 150 000 | 87% |
| L3 | 256 | 10 | 640 | 75 | 80 326 | 57 887 | 96 000 | 84% |
| L2 | 128 | 20 | 640 | 70 | 72 334 | 51 933 | 96 000 | 75% |
| L1 | 64 | 20 | 480 | 60 | 33 773 | 25 081 | 48 000 | 70% |
| L0a | 32 | 20 | 320 | 55 | 13 815 | 11 847 | 24 000 | 58% |

`est_bytes` = **maksimum** terukur (4 foto fixture, 20 kasus), bukan median. Alasannya: satu
frame di atas anggaran = satu `413` + satu penurunan rung, jadi yang harus masuk anggaran adalah
kasus terburuk, bukan rata-rata. Median ditampilkan untuk menunjukkan sebaran (0,4–0,6× dari maks).

Angka ini **menggantikan asumsi 50 KB/frame** di draf pertama. Asumsi itu meleset untuk dua
alasan: (a) L4 pada 1280 px q80 terukur **326 289 B** pada foto dapur — 2,2× anggaran, jadi L4
diturunkan ke 960 px q60; (b) L2 q70 terukur **72 334 B**, melewati anggaran 72 000 B saat
interval 15 dtk, sehingga interval L2 dan L1 dinaikkan ke 20 dtk (bukan kualitasnya yang
diturunkan — 3 frame/menit masih cukup untuk memantau).

## 2. Memilih rung

```python
RUNGS = [("L0b", 0, 0), ("L0a", 32, 20), ("L1", 64, 20),
         ("L2", 128, 20), ("L3", 256, 10), ("L4", 800, 5)]   # urut: murah -> mahal
IDS = [r[0] for r in RUNGS]

def pick(uplink_kbps: float) -> str:
    """Rung tertinggi yang min_kbps-nya <= uplink."""
    out = "L0b"
    for rid, min_kbps, _ in RUNGS:
        if uplink_kbps >= min_kbps:
            out = rid
    return out

def choose_rung(uplink_kbps: float, current: str | None = None,
                fails: int = 0, oks: int = 0) -> str:
    want = pick(uplink_kbps)
    if current is None:
        return want                                   # start: langsung ke posisi jaringan
    i, w = IDS.index(current), IDS.index(want)
    if fails >= 2:
        return IDS[max(i - 1, 0)]                      # turun satu, tidak pernah dua
    if oks >= 3 and w > i:
        return IDS[i + 1]                              # naik satu, tidak pernah dua
    return current
```

Aturan yang mengikat (bukan saran):

1. **Turun** satu rung setelah `fails >= 2` berurutan, segera.
2. **Naik** satu rung hanya setelah `oks >= 3` berurutan **dan** rung tujuan masih di atas rung
   sekarang. Tidak ada jalan naik lain — termasuk bila jaringan tiba-tiba membaik.
3. Tidak pernah melompat dua rung dalam satu transisi, ke atas maupun ke bawah.
4. `L0b` adalah lantai: `fails` tidak menurunkan di bawahnya.

### 2.1 Vektor uji (wajib lulus persis, hasil dijalankan)

| # | uplink | current | fails | oks | hasil |
|---|---|---|---|---|---|
| 1 | 800 | — | 0 | 0 | `L4` |
| 2 | 799 | — | 0 | 0 | `L3` |
| 3 | 256 | — | 0 | 0 | `L3` |
| 4 | 255 | — | 0 | 0 | `L2` |
| 5 | 127 | — | 0 | 0 | `L1` |
| 6 | 63 | — | 0 | 0 | `L0a` |
| 7 | 31 | — | 0 | 0 | `L0b` |
| 8 | 0 | — | 0 | 0 | `L0b` |
| 9 | 900 | `L2` | 0 | 0 | `L2` |
| 10 | 900 | `L2` | 0 | 2 | `L2` |
| 11 | 900 | `L2` | 0 | 3 | `L3` |
| 12 | 900 | `L0b` | 0 | 3 | `L0a` |
| 13 | 10 | `L3` | 1 | 0 | `L3` |
| 14 | 10 | `L3` | 2 | 0 | `L2` |
| 15 | 10 | `L0b` | 5 | 0 | `L0b` |

Vektor 9–12 adalah inti histeresis: uplink 900 kbps **tidak** membuat `L2` melompat ke `L4`
(9), tetap `L2` setelah 2 sukses (10), naik **satu** ke `L3` setelah 3 sukses (11), dan dari
`L0b` naik satu ke `L0a` (12). Vektor 13–15: turun hanya setelah 2 gagal, dan `L0b` tidak bisa
turun lagi.

## 3. Mengukur uplink

`navigator.connection.downlink` **tidak** dipakai sebagai keputusan — itu tebakan downlink,
bukan uplink. Urutan yang dipakai:

1. **Tebakan awal** (hanya untuk frame pertama): `effectiveType` →
   `4g`=800, `3g`=128, `2g`=32, `slow-2g`=16 kbps. Bila API tidak ada → **128 kbps**.
2. **Pengukuran sebenarnya**: `t = performance.now()` sebelum `fetch`, sesudah `await response.blob()`;
   `uplink_kbps = (bytes * 8) / ((t2 - t1) / 1000) / 1000`.
3. **EMA** supaya tidak berayun: `ema = 0.3 * sample + 0.7 * ema` (sample pertama = ema).
4. **Batas ukur**: bila durasi < 200 ms, pakai `max(ema, 8_000)` kbps — bukan angka tak hingga.
   Bila timeout lewat `interval_s + 10` dtk → hitung sebagai **gagal**.

Pengukuran diulang **setiap 10 frame sukses**, dan **segera** setelah 2 kegagalan.

## 4. Siklus capture (satu beat)

```
setiap interval_s:
  if rung == "L0b" or navigator.onLine == false: enqueue(); return
  if queue.pending >= 1: flush_queue()        # antrean lebih dulu, jangan menumpuk
  blob = canvas.toBlob("image/jpeg", rung.quality, long_edge=rung.long_edge)
  try:
      r = POST /v1/qc/photos  (mode=monitoring, camera_id, rung, captured_at, Idempotency-Key=uuid)
      oks += 1; fails = 0; ukur(); simpan sampel
  except timeout or 5xx or network:
      fails += 1; oks = 0; enqueue(blob, key)   # key SAMA dengan yang dipakai di percobaan
  except 429:
      # server minta jeda: bukan kegagalan jaringan, rung tidak berubah
      skip_beat()
  except 413:
      turun satu rung segera                    # frame terlalu besar untuk jalur live
```

Tiga aturan yang mudah salah:

- **`Idempotency-Key` dibuat sekali per frame**, sebelum percobaan pertama, dan dipakai ulang
  di semua retry. Membuat key baru saat retry = dua frame di server.
- **`429` bukan kegagalan** (jangan turunkan rung) dan **`413` bukan kegagalan jaringan**
  (turunkan rung segera, karena artinya frame terlalu besar).
- **Antrean didahulukan** dari frame baru; kalau tidak, antrean tumbuh selamanya di sinyal buruk.

## 5. Antrean offline (IndexedDB)

`localStorage` **dilarang**: tidak bisa menyimpan `Blob`, dibatasi ~5 MB, dan sinkron.

```js
// db: "mealqc.live", version 1
// store: "frames", keyPath "id", index "status" (queued|sending), index "captured_at"
{
  id: "8f0c…",              // uuid4, juga dipakai sebagai Idempotency-Key
  blob: Blob,               // JPEG hasil canvas.toBlob
  camera_id: "phone-crew-1",
  mode: "monitoring",
  rung: "L1",
  captured_at: "2026-11-27T05:02:11+07:00",
  bytes: 30211,
  attempts: 0,
  last_error: null
}
```

| Aturan | Nilai |
|---|---|
| Urutan flush | `captured_at` naik (FIFO), **satu** yang in-flight |
| Backoff | 2, 4, 8, 16, 30 dtk (maks 30), reset setelah sukses |
| Pemicu flush | `online`, `visibilitychange` → visible, setiap beat, dan setiap 30 dtk |
| Batas antrean | 300 frame (≈ 9 MB pada 30 KB); lebih dari itu **buang yang tertua** |
| Penghapusan | hanya setelah server menjawab 200 dengan `id` yang sama (dicek) |
| Retensi lokal | hapus entri `captured_at` > 30 hari (P4 di perangkat) |
| Saat browser ditutup | antrean tetap ada; flush berikutnya saat dibuka |

Antrean **tidak** dipakai untuk `mode=qc`: foto QC harus diambil ulang bila gagal, karena
foto lama bukan bukti keadaan sekarang.

## 6. Perilaku saat tab tidak terlihat

Browser men-throttle timer di tab background (Chrome: ≥ 1 menit). Konsekuensi jujur: **kamera
HP tidak bisa jadi pemantau kontinu dari tab browser**. Aturan:

- `document.hidden` → interval × 3 dan kirim 1 frame setiap 3 beat (hemat kuota, hindari timer
  yang tak akurat).
- Layar D05 menampilkan "Pemantauan berhenti saat tab tidak aktif" + tombol
  **"Jadikan layar tetap menyala"** (hanya saat terlihat).
- Untuk pemantauan terus-menerus, jalurnya adalah CCTV (server yang menarik), **bukan** HP kru.
  Ini alasan FR-4 ada.

## 7. Tombol "Analisis frame ini" (monitoring → qc)

- `mode=monitoring` **tidak** memanggil model (FR-3). Bila owner ingin verdict dari frame itu:
  POST ulang frame yang sama dengan `mode=qc`, `camera_id` sama, dan
  `Idempotency-Key = "qc-" + frame_id`.
- Syarat: long edge ≥ 480 **dan** short edge ≥ 360 (FR-3); bila lebih kecil tombol **tidak
  ditampilkan** (bukan ditampilkan lalu gagal 422).
- Hasil masuk ke `qc_records` dan ditautkan ke `live_frames.record_id` yang sama.

## 8. Angka yang harus dicatat di setiap frame

Supaya bisa diaudit tanpa menebak: `rung`, `bytes`, `width`, `height`, `captured_at`,
`uplink_kbps` (klien, dicatat di log lokal), dan `attempts`. Tanpa `rung` + `bytes` tidak
mungkin membuktikan klaim kuota di §3.1 spec induk.

## 9. Open question

| ID | Pertanyaan | Dampak |
|---|---|---|
| `Q-F11-1` | Uplink nyata di SPPG | rung awal & lantai `L0b` |
| `Q-F11-2` | Ukuran JPEG nyata per rung | L4 (96% anggaran) bisa langsung turun |
| `Q-F11-8` | Apakah kru mau membiarkan tab terbuka? | bila tidak, HP kru hanya untuk sesi pendek; CCTV jadi satu-satunya jalur kontinu |
| `Q-F11-9` | Batas 300 frame di antrean cukup untuk 1 hari tanpa sinyal? | 300 × 30 KB = 9 MB; pada L1 15 dtk = 75 menit offline |
