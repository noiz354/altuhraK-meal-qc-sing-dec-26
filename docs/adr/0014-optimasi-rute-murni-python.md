# Optimasi rute antar & jemput ompreng tanpa dependensi baru — 2026-11-30

Status: **Accepted** · Tanggal: 2026-11-30 · Sumber: riset 13 §4 (VRP) dan §9.6 (pilihan solver)

## Konteks

Riset 13 §4 meminta urutan stop dari solver untuk sopir: kapasitas kendaraan, batas jam makan
yang sama untuk banyak sekolah, dan jemput ompreng (backhaul) di fase 2. §9.6 menyisakan
keputusan dependensi: OR-Tools atau PyVRP. Keduanya belum terpasang di `requirements.txt`, dan
AGENTS.md §3 melarang menambah stack tanpa diminta. Data koordinat juga belum ada sama sekali.

## Keputusan

- Solver murni Python di `kitchen-qc/app/ml/m10_route.py`: **Clarke-Wright savings + 2-opt**.
  Penggabungan rute ditolak bila menambah jumlah sekolah yang terlambat; 2-opt hanya diterima bila
  keterlambatan tidak bertambah dan waktu tempuh berkurang. Hasil deterministik (input diurutkan id).
- Jarak MVP = haversine × faktor jalan 1,3; kecepatan 25 km/j; waktu bongkar 10 menit per sekolah.
  Semua bisa ditimpa lewat env `ROUTE_*` (`app/config.py`) atau body permintaan.
- Armada kurang: rute yang tidak kebagian kendaraan berangkat sebagai trip berikutnya setelah
  kendaraan tercepat kembali, ditandai `ringkasan.armada_kurang`.
- Koordinat disimpan di tabel baru `locations(kind, ref_id)` dengan id yang sama dengan
  `batches.sppg_id`/`batches.school_id`; rencana terakhir di `route_plans(sppg_id, tanggal, mode)`.
- Output **advisory**: dispatcher dan sopir memutuskan urutan akhir. Bukan keluaran AI, jadi tidak
  melewati `AiResult`; tidak ada panggilan model (P1 tidak tersentuh).

## Akibat

- Antarmuka `solve(depot, stops, ...)` sengaja sempit agar OR-Tools/PyVRP bisa menggantikan
  tanpa mengubah API, bila owner menyetujui dependensinya.
- Belum ada jaringan jalan nyata (OSRM/peta). Waktu tiba adalah perkiraan; OPEN-QUESTION Q-RUTE1:
  kalibrasi kecepatan dan waktu bongkar dari data GPS/bukti terima sopir.
- Belum ada batas waktu per sekolah berbentuk jendela (hanya batas akhir), belum ada lalu lintas jam.
