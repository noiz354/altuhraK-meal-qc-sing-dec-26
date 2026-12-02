// pesan.ts — kode internal backend -> kalimat yang bisa dibaca kru dapur.
// Aturan: kode mentah (`invalid_api_key`, `kind_tidak_dikenal`, ...) TIDAK PERNAH
// dirender ke layar. Semua error lewat sini supaya ada sebab + langkah berikutnya.
export interface Pesan {
  teks: string;
  aksi?: string;
}

const KAMUS: Record<string, Pesan> = {
  invalid_api_key: { teks: "Tanya SOP belum aktif di perangkat ini.", aksi: "Hubungi admin dapur" },
  api_key_required: { teks: "Tanya SOP belum aktif di perangkat ini.", aksi: "Hubungi admin dapur" },
  invalid_signature: { teks: "Suhu hanya bisa dikirim dari sensor, bukan dari HP.", aksi: "Lihat panduan" },
  signature_kadaluarsa: { teks: "Waktu perangkat tidak sinkron.", aksi: "Atur jam otomatis lalu coba lagi" },
  kind_tidak_dikenal: { teks: "Daftar sekolah belum tersedia.", aksi: "Coba lagi nanti" },
  camera_not_found: { teks: "Kamera ini belum terdaftar.", aksi: "Tambah kamera dulu" },
  db_unavailable: { teks: "Data sementara tidak bisa disimpan.", aksi: "Coba lagi sebentar" },
  file_too_large: { teks: "Berkas terlalu besar.", aksi: "Foto/klip ulang" },
  format_tidak_didukung: { teks: "Format berkas tidak didukung.", aksi: "Pakai JPG, MP4, atau WebM" },
  durasi_melebihi_batas: { teks: "Klip terlalu panjang.", aksi: "Rekam maksimal 2 menit" },
  quarter_invalid: { teks: "Kuartal tidak dikenal.", aksi: "Pilih Q1 sampai Q4" },
  batch_id_required: { teks: "Batch belum dipilih.", aksi: "Isi atau pilih batch" },
  suhu_di_luar_rentang: { teks: "Suhu di luar rentang wajar (−40…120 °C).", aksi: "Periksa angka" },
  human_band_invalid: { teks: "Perkiraan sisa belum dipilih.", aksi: "Pilih Sedikit/Sedang/Banyak" },
  vision_gagal: { teks: "Penilaian foto belum tersedia, layanan AI belum aktif.", aksi: "Bukti tetap tersimpan" },
  vision_belum_aktif: { teks: "Penilaian foto belum tersedia, layanan AI belum aktif.", aksi: "Bukti tetap tersimpan" },
  tts_model_not_registered: { teks: "Konfirmasi suara belum aktif.", aksi: "Teks konfirmasi tetap tampil" },
  not_found: { teks: "Data tidak ditemukan.", aksi: "Muat ulang" },
  "Not Found": { teks: "Layanan ini belum tersedia di server.", aksi: "Hubungi admin dapur" },
  Unauthorized: { teks: "Sesi tidak diizinkan.", aksi: "Kunci lalu buka lagi" },
  rate_limited: { teks: "Terlalu banyak permintaan.", aksi: "Tunggu beberapa detik" },
  "rate limit exceeded": { teks: "Terlalu banyak permintaan sekaligus.", aksi: "Tunggu beberapa detik lalu coba lagi" },
};

/** Ubah `error` dari api.js/api.ts (kode atau `kode:detail`) jadi kalimat manusia. */
export function pesanError(error: string | null | undefined): Pesan {
  if (!error) return { teks: "Ada yang tidak beres.", aksi: "Coba lagi" };
  const kode = error.split(":")[0].trim();
  if (KAMUS[kode]) return KAMUS[kode];
  if (KAMUS[error]) return KAMUS[error];
  // HTTP 500/502/503 tanpa kode: tetap jangan tampilkan angka mentah ke kru.
  if (/^HTTP 5\d\d$/.test(error)) return { teks: "Server dapur tidak menjawab.", aksi: "Coba lagi sebentar" };
  if (/^HTTP 404$/.test(error) || error === "Not Found") return KAMUS["Not Found"];
  if (/^HTTP 401$/.test(error)) return KAMUS.Unauthorized;
  if (/^HTTP 4\d\d$/.test(error)) return { teks: "Permintaan ditolak.", aksi: "Muat ulang" };
  return { teks: error.replace(/_/g, " "), aksi: "Coba lagi" };
}

/** Satu baris siap render: `teks — aksi`. */
export function pesanError1(error: string | null | undefined): string {
  const p = pesanError(error);
  return p.aksi ? `${p.teks} ${p.aksi}.` : p.teks;
}
