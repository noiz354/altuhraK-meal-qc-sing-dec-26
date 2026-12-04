# Jalankan frontend sekolah (pengganti siswa) — 2026-12-02

Status: **Berjalan** · Pemilik: OpenCode
Terkait: `frontend/sekolah/` · `PORTS-LOKAL.md` · `docs/frontend/siswa/01-overview.md`

## 1. Tujuan

User meminta "jalankan frontend/siswa". Folder `frontend/siswa` tidak ada di repo
(yang ada: admin, dapur, medis, owner, public, sekolah, sopir); user memilih
jalankan `frontend/sekolah` sebagai yang terdekat (pantangan/alert siswa ditangani di sana).

## 2. Perubahan

| File | Perubahan |
|---|---|
| (tidak ada file diubah) | Hanya menjalankan dev server; work log ini sebagai artefak §7 |

## 3. Bukti

```bash
curl -s -m 5 http://127.0.0.1:8017/v1/health
# {"status":"ok","version":"0.1.0","db":"ok"} — exit 0
export VITE_API_TARGET=http://localhost:8017 && npm run dev -- --host 127.0.0.1 --port 5175
# VITE v6.4.6 ready in 621 ms → http://127.0.0.1:5175/ → curl / → 200 (HTML id, theme #07362A)
```

## 4. Keputusan

- Proxy `/v1` → `http://localhost:8017` via env `VITE_API_TARGET` (sesuai `PORTS-LOKAL.md`),
  bukan default config `http://localhost:8000`.
- Dev server jalan di background (shell ID `sh_234287b8a001M1IUtJ43RZTTmy`,
  timeout 1 jam); dibiarkan hidup untuk sesi ini.

## 5. Open question

- Tidak ada.

## 6. Yang dilewati (wajib bila ada)

- Verifikasi klik manual di browser (tab Terima/Hitung/Antrean): belum dibuka — hanya curl 200 HTML shell Vite.
- `frontend/siswa` sungguhan (kontrak `docs/frontend/siswa/openapi-siswa.yaml`, 12 path planned) tetap belum di-scaffold — butuh keputusan owner (D-SISWA-1: siapa foto).

## 7. Next step

- [ ] Buka http://127.0.0.1:5175/ di browser bila perlu verifikasi visual tab sekolah.
- [ ] Matikan dev server bila sesi selesai (`kill` PID latar).

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Sekolah dev server (jalan lokal) | (tidak ada test; cek manual `curl → 200`) | Guru tidak bisa buka Link Sekolah lokal; backend 8017 tetap jalan, data tidak hilang |
