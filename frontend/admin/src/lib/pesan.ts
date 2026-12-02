// pesan.ts — kode internal backend → kalimat untuk admin. Kode mentah
// (`kind_tidak_dikenal`, `corpus_unavailable`, `HTTP 500`) tidak pernah dirender.
export interface Pesan {
  teks: string;
  aksi?: string;
}

const KAMUS: Record<string, Pesan> = {
  invalid_api_key: { teks: "API key admin tidak diterima.", aksi: "Periksa VITE_API_KEY lalu muat ulang" },
  api_key_required: { teks: "API key admin belum dikirim.", aksi: "Periksa VITE_API_KEY lalu muat ulang" },
  db_unavailable: { teks: "Database sementara tidak bisa dihubungi.", aksi: "Coba lagi beberapa detik" },
  kind_tidak_dikenal: { teks: "Jenis lokasi tidak dikenal backend.", aksi: "Pilih sekolah atau SPPG" },
  batch_id_required: { teks: "Batch belum dipilih.", aksi: "Pilih batch di bilah atas" },
  not_found: { teks: "Data tidak ditemukan.", aksi: "Muat ulang daftar" },
  corpus_unavailable: {
    teks: "Korpus SOP/halal belum tersedia (D3).",
    aksi: "Unggah dokumen lewat Ingest korpus",
  },
  provider_unavailable: {
    teks: "Belum ada provider embedding terdaftar.",
    aksi: "Daftarkan provider dengan modalitas embed",
  },
  models_gagal: { teks: "Daftar model provider tidak bisa diambil.", aksi: "Periksa base_url dan kunci API" },
  test_gagal: { teks: "Uji provider gagal.", aksi: "Periksa base_url dan kunci API" },
  rate_limited: { teks: "Terlalu banyak permintaan.", aksi: "Tunggu beberapa detik" },
  unconfigured: { teks: "Belum ada model terdaftar untuk modalitas ini.", aksi: "Daftarkan provider" },
};

/** Ubah `error` dari api.ts jadi kalimat + langkah berikutnya. */
export function pesanError(error: string | null | undefined): Pesan {
  if (!error) return { teks: "Ada yang tidak beres.", aksi: "Coba lagi" };
  const kode = error.split(":")[0].trim();
  if (KAMUS[kode]) return KAMUS[kode];
  if (KAMUS[error]) return KAMUS[error];
  if (/^HTTP 5\d\d$/.test(error)) return { teks: "Server tidak menyelesaikan permintaan (galat internal).", aksi: "Coba lagi; laporkan bila berulang" };
  if (/^HTTP 4\d\d$/.test(error)) return { teks: "Permintaan ditolak server.", aksi: "Muat ulang lalu ulangi" };
  if (/^Invalid option/i.test(error)) return { teks: "Nilai formulir tidak dikenal.", aksi: "Pilih ulang dari daftar" };
  return { teks: error.replace(/_/g, " "), aksi: "Coba lagi" };
}
