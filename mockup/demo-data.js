/* demo-data.js — satu sumber data simulasi, Mode simulasi. Jangan pakai nama siswa asli. */
var DEMO = {
  sekolah: [
    { id: "SPPG-JKT-05", nama: "SDN 05 Kebayoran", porsi: 310, alamat: "Jl. Kebayoran Lama No.5" },
    { id: "SPPG-JKT-41", nama: "SMPN 41 Jakarta", porsi: 280, alamat: "Jl. Gandaria No.41" },
    { id: "SPPG-JKT-01", nama: "SDN 01 Cilandak", porsi: 340, alamat: "Jl. Cilandak Raya No.1" }
  ],
  batch: [
    { id: "MBG-2026-11-27-A", sekolahId: "SPPG-JKT-05", status: "dikirim", dikirim: 310, diterima: null, sisa: null, verdict: null },
    { id: "MBG-2026-11-27-B", sekolahId: "SPPG-JKT-41", status: "diterima", dikirim: 280, diterima: 278, sisa: { Q1: 249, Q2: 215, Q3: 168, Q4: 86 }, verdict: "FAIL" }
  ],
  batchFail: {
    id: "MBG-2026-11-27-B",
    verdict: "FAIL",
    confidence: 0.81,
    gate: "needs_review",
    evidence: ["nasi menggumpal di Q4", "lauk berair di pinggir ompreng", "cahaya cukup — bukan blur"],
    model: "provider-vision-qc-v2",
    prompt_version: "qc-prompt-id-v4",
    laporanSekolah: [
      { sekolah: "SDN 05", jam: "10.20", teks: "3 siswa lapor mual setelah makan — belum verifikasi medis" },
      { sekolah: "SMPN 41", jam: "10.55", teks: "2 ompreng berbau asam" },
      { sekolah: "SDN 01", jam: "11.10", teks: "1 siswa muntah — dirujuk ke UKS" }
    ]
  },
  sinyal: [
    { id: "S-01", urgensi: "critical", judul: "Laporan mual — 3 siswa", sumber: "SDN 05 · guru", jam: "12.10", status: "baru" },
    { id: "S-02", urgensi: "warn", judul: "Lauk terasa asin", sumber: "Dapur 02 · chef", jam: "12.05", status: "baru" },
    { id: "S-03", urgensi: "warn", judul: "Sisa Q4 tinggi 3 hari", sumber: "Sistem · tren", jam: "12.35", status: "baru" },
    { id: "S-04", urgensi: "info", judul: "Ompreng kurang 6", sumber: "SDN 01 · guru", jam: "11.20", status: "baru" },
    { id: "S-05", urgensi: "info", judul: "Sinkron selesai — 2 bukti", sumber: "Sistem", jam: "10.58", status: "selesai" }
  ],
  menuUsulan: [
    { id: "M-A", nama: "Menu A — kurangi nasi 10%, ganti lauk asin → ayam kecap", biaya: "Rp 9.200/porsi", sisa7: [55,52,48,44,41,37,31], pro: "Q4 turun konsisten", kontra: "Butuh uji rasa" },
    { id: "M-B", nama: "Menu B — porsi tetap, ganti sayur → capcay", biaya: "Rp 9.500/porsi", sisa7: [55,53,50,48,46,44,42], pro: "Variasi sayur", kontra: "Biaya naik" },
    { id: "M-C", nama: "Menu C — nasi -5%, lauk tetap", biaya: "Rp 9.000/porsi", sisa7: [55,54,52,51,50,49,48], pro: "Hemat", kontra: "Q4 tetap tinggi" }
  ],
  foodBank: { nama: "Yayasan Al-Hikmah", kuota: 40, syarat: "wajib verifikasi suhu + kondisi fisik — sisa piring bukan otomatis layak donasi" },
  rantaiUtuh: [
    { baris: 1, record_id: "REC-001", hash: "a1b2c3d4e5f6a1b2", prev_hash: "0000000000000000" },
    { baris: 2, record_id: "REC-002", hash: "b2c3d4e5f6a1b2c3d", prev_hash: "a1b2c3d4e5f6a1b2" },
    { baris: 3, record_id: "REC-003", hash: "c3d4e5f6a1b2c3d4", prev_hash: "b2c3d4e5f6a1b2c3d" },
    { baris: 4, record_id: "REC-004", hash: "d4e5f6a1b2c3d4e5", prev_hash: "c3d4e5f6a1b2c3d4" },
    { baris: 5, record_id: "REC-005", hash: "e5f6a1b2c3d4e5f6", prev_hash: "d4e5f6a1b2c3d4e5" },
    { baris: 6, record_id: "REC-006", hash: "f6a1b2c3d4e5f6a1", prev_hash: "e5f6a1b2c3d4e5f6" },
    { baris: 7, record_id: "REC-007", hash: "a1b2c3d4e5f6a1b3", prev_hash: "f6a1b2c3d4e5f6a1" },
    { baris: 8, record_id: "REC-008", hash: "b2c3d4e5f6a1b2c34", prev_hash: "a1b2c3d4e5f6a1b3" }
  ],
  rantaiPutus: [
    { baris: 1, record_id: "REC-001", hash: "a1b2c3d4e5f6a1b2", prev_hash: "0000000000000000" },
    { baris: 2, record_id: "REC-002", hash: "b2c3d4e5f6a1b2c3d", prev_hash: "a1b2c3d4e5f6a1b2" },
    { baris: 3, record_id: "REC-003", hash: "c3d4e5f6a1b2c3d4", prev_hash: "b2c3d4e5f6a1b2c3d" },
    { baris: 4, record_id: "REC-004", hash: "d4e5f6a1b2c3d4e5", prev_hash: "c3d4e5f6a1b2c3d4" },
    { baris: 5, record_id: "REC-005", hash: "XXXX-putus-XXXX", prev_hash: "SALAH-HASH-XXXX" },
    { baris: 6, record_id: "REC-006", hash: "f6a1b2c3d4e5f6a1", prev_hash: "e5f6a1b2c3d4e5f6" },
    { baris: 7, record_id: "REC-007", hash: "a1b2c3d4e5f6a1b3", prev_hash: "f6a1b2c3d4e5f6a1" },
    { baris: 8, record_id: "REC-008", hash: "b2c3d4e5f6a1b2c34", prev_hash: "a1b2c3d4e5f6a1b3" }
  ],
  /* layar 16–25 */
  sppg: { id: "SPPG-001", nama: "SPPG Kebayoran", alamat: "Jl. SPPG No.1 Kebayoran", kapasitas: 500 },
  sekolahTambahan: [
    { id: "SPPG-JKT-09", nama: "SDN 09 Remote", porsi: 180, alamat: "Jl. Remote No.9", tipe: "remote" },
    { id: "SPPG-JKT-02", nama: "SDN 02 Bagus", porsi: 320, alamat: "Jl. Bagus No.2", tipe: "bagus" }
  ],
  supplierList: [
    { id: "SUP-01", nama: "CV Sumber Pangan", bahan: "Beras, Ayam", notaTerakhir: "2026-11-26" }
  ],
  notaSupplier: [
    { id: "NS-01", supplierId: "SUP-01", tgl: "2026-11-26", status: "menunggu", baris: [{ nama: "Beras", qty: 20, satuan: "kg", harga: 240000 }, { nama: "Ayam", qty: 10, satuan: "kg", harga: 360000 }] },
    { id: "NS-02", supplierId: "SUP-01", tgl: "2026-11-20", status: "dibayar", baris: [{ nama: "Telur", qty: 15, satuan: "kg", harga: 420000 }] }
  ],
  jadwalMingguan: [
    { hari: "Senin", tgl: "2026-11-24", menu: "Nasi ayam kecap", porsi: 310, status: "terjadwal" },
    { hari: "Selasa", tgl: "2026-11-25", menu: "Nasi capcay ayam", porsi: 300, status: "terjadwal" },
    { hari: "Rabu", tgl: "2026-11-26", menu: "Nasi ayam kecap", porsi: 310, status: "terjadwal" },
    { hari: "Kamis", tgl: "2026-11-27", menu: "", porsi: "", status: "kosong" },
    { hari: "Jumat", tgl: "2026-11-28", menu: "", porsi: "", status: "kosong" },
    { hari: "Sabtu", tgl: "2026-11-29", menu: "", porsi: "", status: "kosong" },
    { hari: "Minggu", tgl: "2026-11-30", menu: "", porsi: "", status: "kosong" }
  ],
  menuBaseline: { bulan: "November 2026", menu: "Nasi ayam kecap + sayur + buah" },
  batchKirim: { id: "MBG-2026-11-28-C", sekolahId: "SPPG-JKT-05", dikirim: 310, status: "siap-kirim" },
  porsiBerlebih: [
    { id: "LB-01", jumlah: 40, sumber: "SDN 05", status: "tersedia" },
    { id: "LB-02", jumlah: 18, sumber: "SMPN 41", status: "tersedia" }
  ]
};
