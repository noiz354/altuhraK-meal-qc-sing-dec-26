# Live preview dapur (HP siaran → owner pantau) — 2026-12-02

Status: **Selesai** · Komponen `LivePreviewDapur` di tab Pantau dapur
Terkait: `POST /v1/qc/photos` mode=monitoring · `test_dapur_live_preview.py`

## 1. Masalah kemarin

Tab live dapur saya sisipi `<LivePreviewDapur />` tapi komponennya **tidak ada** → tsc error `TS2304`, tab pecah. Perintah restart kemarin jalan di atas kode rusak.

## 2. Perbaikan

| File | Perubahan |
|---|---|
| `frontend/dapur/src/components/LivePreviewDapur.tsx` | Baru: video lokal + `getUserMedia` + kirim JPEG 480px tiap 10 dtk via `mode=monitoring`, `camera_id=cctv` |
| `frontend/dapur/src/App.tsx` | Import + render di tab live (sebelum policy/frames/DapurLiveCctv) |
| `kitchen-qc/tests/test_dapur_live_preview.py` | Baru: 2 test kontrak |

Kontrak backend dipatuhi: JPEG ≤300KB (resize 480px q0.7), interval 10 dtk > batas 429 (5 dtk), tanpa inference/verdict (monitoring_only).

## 3. Bukti

- `npx tsc` dapur bersih (selain error lama `kitchen3d.ts @ts-expect-error`, tidak tersentuh).
- 6 passed (`live_preview` + `nav` + `discover`).

## 4. Perintah (backend :8017 jalan)

```bash
# 1. Backend (bila belum): :8017 + QC_CAMERAS terisi cctv
# 2. Dapur:
cd /home/norman2/ai-builder-cup-26-hackathon/frontend/dapur
VITE_API_TARGET=http://127.0.0.1:8017 npm run dev -- --host 127.0.0.1 --port 5174
# buka http://localhost:5174 → tab Pantau → Mulai siaran → izinkan kamera

# 3. Owner (terminal lain):
cd /home/norman2/ai-builder-cup-26-hackathon/frontend/owner
VITE_API_TARGET=http://127.0.0.1:8017 npm run dev -- --host 127.0.0.1 --port 5173
# buka http://localhost:5173 → Pantau dapur → Muat kamera → klik cctv (badge Live)

# 4. Verifikasi CLI:
curl -s -H "X-Api-Key: dev-admin-token" http://127.0.0.1:8017/v1/cameras/discover | grep -o '"status":"live"'
```

## 5. Keputusan

- **Frame via HP browser, bukan RTSP server.** Alasan: browser tidak bisa publish RTSP; pola yang tersedia = MediaRecorder/upload (video klip) dan POST monitoring (frame). RTSP/MediaMTX tetap untuk kamera IP tetap.
- **Interval 10 dtk.** Alasan: aman dari 429 (5 dtk) + hemat baterai/kuota HP dapur.
- **Default camera_id=cctv.** Alasan: itu ID yang terdaftar + di-discover owner; ganti prop bila dapur punya ID sendiri.

## 6. Yang dilewati

- Uji kamera nyata (butuh perangkat + izin browser) — hanya kontrak + tsc.
- Badge Live owner baru hijau setelah frame pertama masuk + `save_cctv_snapshot` rutin (Q-DISC-1).

## 7. Next step

- [x] Komponen + tab live + 2 test
- [ ] Uji di HP dapur nyata (kamera + sinyal)
- [ ] Q-DISC-1: snapshot rutin agar badge Live jujur

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Live preview dapur | `test_dapur_live_preview.py` (2 passed) | Tab live pecah (TS2304) / owner tak dapat frame |

## 9. Siaran persisten lintas tab (2026-12-02 sore)

Masalah: `LivePreviewDapur` dirender di dalam `{tab === "live"}` → pindah tab = unmount = stream mati + interval berhenti.

Perbaikan: state/stream/interval diangkat ke hook `useLiveBroadcast` di level App (tidak ikut unmount); `LivePreviewDapur` jadi presenter murni terima `broadcast`. Tab Kamera tampilkan status `Siaran jalan · N frame` + ID form dipakai sebagai camera_id.

Bukti: tsc bersih, 5 passed (preview 3 + nav 2).
