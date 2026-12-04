// Mode demo owner (2026-12-04): semua panggilan /v1 dijawab data SIMULASI di browser,
// supaya tampilan bisa dilihat tanpa backend/API key. Hanya aktif pada build
// `npm run build:demo` (MODE=demo) dan dimuat lewat import() dinamis dari main.tsx,
// jadi build biasa tidak membawa modul ini. Data bukan data nyata (P4).

type Json = Record<string, unknown>;

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hari = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); };
const senin = (n: number) => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + n); return ymd(d); };
const jam = (n: number, h: string) => `${hari(n)}T${h}:00`;

const SPPG = [
  { id: "SPPG-01", nama: "SPPG Cibubur 01", alamat: "Jl. Raya Cibubur 12", kapasitas_per_hari: 900 },
  { id: "SPPG-02", nama: "SPPG Ciracas 02", alamat: "Jl. Ciracas Raya 5", kapasitas_per_hari: 600 },
];
const SCHOOLS = [
  { id: "SCH-7F3A21", nama: "SDN Cibubur 05", sppg_id: "SPPG-01", kuota_porsi_per_hari: 220 },
  { id: "SCH-91BC04", nama: "SDN Cibubur 07", sppg_id: "SPPG-01", kuota_porsi_per_hari: 180 },
  { id: "SCH-2D88E1", nama: "MI Al Hikmah", sppg_id: "SPPG-01", kuota_porsi_per_hari: 120 },
  { id: "SCH-55AA90", nama: "SDN Ciracas 12", sppg_id: "SPPG-01", kuota_porsi_per_hari: 200 },
  { id: "SCH-0B1C2D", nama: "SMPN 9 Ciracas", sppg_id: "SPPG-02", kuota_porsi_per_hari: 300 },
];
const BATCHES: Json[] = [
  { batch_id: "b-demo-0001a1", school_id: "SCH-7F3A21", sppg_id: "SPPG-01", status: "dihitung", porsi: 220, tanggal: hari(0), jumlah_diterima: 218 },
  { batch_id: "b-demo-0002b2", school_id: "SCH-91BC04", sppg_id: "SPPG-01", status: "diterima", porsi: 180, tanggal: hari(0), jumlah_diterima: 180 },
  { batch_id: "b-demo-0003c3", school_id: "SCH-2D88E1", sppg_id: "SPPG-01", status: "dikirim", porsi: 120, tanggal: hari(0), jumlah_diterima: null },
  { batch_id: "b-demo-0004d4", school_id: "SCH-55AA90", sppg_id: "SPPG-01", status: "dibalikkan", porsi: 200, tanggal: hari(-1), jumlah_diterima: 200 },
];
const SUPPLIERS: Json[] = [
  { supplier_id: "SUP-TANI-MAKMUR", nama: "UD Tani Makmur", kontak: "0812-1111-2222", aktif: true },
  { supplier_id: "SUP-SEGAR-LAUT", nama: "CV Segar Laut", kontak: "0813-3333-4444", aktif: true },
  { supplier_id: "SUP-BU-SRI", nama: "Toko Sayur Bu Sri", kontak: "", aktif: true },
];
const ROWS = [
  { nama: "Beras medium", qty: 50, unit: "kg", harga_satuan: 13500, total: 675000, needs_review: false },
  { nama: "Daging ayam", qty: 30, unit: "kg", harga_satuan: 38000, total: 1140000, needs_review: false },
  { nama: "Telur ayam", qty: 15, unit: "kg", harga_satuan: 29000, total: 435000, needs_review: true },
];
const INVOICES: Json[] = [
  { id: "inv-demo-8c1d2e", supplier_teks: "UD Tani Makmur", supplier_id: "SUP-TANI-MAKMUR", total_rp: 3125000, status_total: "dikonfirmasi", revisi: 1, created_at: jam(-2, "08:10"), dibayar: false, status_bayar: "diajukan", supplier_lunas: false },
  { id: "inv-demo-1a2b3c", supplier_teks: "UD Tani Makmur", supplier_id: "SUP-TANI-MAKMUR", total_rp: 1840000, status_total: "belum_dikonfirmasi", revisi: 1, created_at: jam(-1, "09:00"), dibayar: false, status_bayar: "diajukan", supplier_lunas: false },
  { id: "inv-demo-77aa88", supplier_teks: "CV Segar Laut", supplier_id: "SUP-SEGAR-LAUT", total_rp: 2460000, status_total: "dikonfirmasi", revisi: 2, created_at: jam(-3, "07:30"), dibayar: true, status_bayar: "dibayar", supplier_lunas: true },
  { id: "inv-demo-0f0e0d", supplier_teks: "Toko Sayur Bu Sri", supplier_id: null, total_rp: 640000, status_total: "belum_dikonfirmasi", revisi: 1, created_at: jam(0, "06:40"), dibayar: false, status_bayar: "diajukan" },
];
const SCHEDULES: Json[] = [
  { sppg_id: "SPPG-01", tanggal: senin(0), menu: "Nasi, ayam bakar, sayur bayam, pisang", porsi: 720 },
  { sppg_id: "SPPG-01", tanggal: senin(1), menu: "Nasi, telur balado, tumis kangkung, jeruk", porsi: 720 },
  { sppg_id: "SPPG-01", tanggal: senin(2), menu: "Nasi kuning, tempe orek, sayur sop", porsi: 720 },
  { sppg_id: "SPPG-01", tanggal: senin(3), menu: "Nasi, ikan goreng, sop sayur, semangka", porsi: 700 },
];
const LOCATIONS: Record<string, Json[]> = {
  school: [
    { id: "SCH-7F3A21", lat: -6.3672, lon: 106.8861, jam_makan: "11:30" },
    { id: "SCH-91BC04", lat: -6.3701, lon: 106.8905, jam_makan: "11:30" },
    { id: "SCH-2D88E1", lat: -6.3598, lon: 106.8799, jam_makan: "12:00" },
  ],
  sppg: [{ id: "SPPG-01", lat: -6.3650, lon: 106.8880 }],
};
const STOK: Json[] = [
  { bahan_kode: "BERAS", satuan: "kg", butuh: 220, terpakai: 180, sisa: 40, status: "aman" },
  { bahan_kode: "AYAM", satuan: "kg", butuh: 90, terpakai: 84, sisa: 6, status: "menipis" },
  { bahan_kode: "TELUR", satuan: "kg", butuh: 40, terpakai: 40, sisa: 0, status: "habis" },
  { bahan_kode: "BAYAM", satuan: "kg", butuh: 30, terpakai: 12, sisa: 18, status: "aman" },
  { bahan_kode: "PISANG", satuan: "pcs", butuh: 720, terpakai: 500, sisa: 220, status: "aman" },
];
const KATALOG = [
  { kode: "BERAS", nama: "Beras", satuan: "kg" }, { kode: "AYAM", nama: "Daging ayam", satuan: "kg" },
  { kode: "TELUR", nama: "Telur ayam", satuan: "kg" }, { kode: "BAYAM", nama: "Bayam", satuan: "kg" },
  { kode: "PISANG", nama: "Pisang", satuan: "pcs" }, { kode: "TEMPE", nama: "Tempe", satuan: "kg" },
];
const WASTE = { Q1: 8, Q2: 12, Q3: 10, Q4: 24, total_persen: 13.5 };
const AGG = [
  { school_id: "SCH-7F3A21", sppg_id: "SPPG-01", batches: 5, avg_q1: 8, avg_q2: 12, avg_q3: 10, avg_q4: 24, avg_total_persen: 13.5, total_porsi: 1100 },
  { school_id: "SCH-91BC04", sppg_id: "SPPG-01", batches: 5, avg_q1: 5, avg_q2: 7, avg_q3: 9, avg_q4: 15, avg_total_persen: 9, total_porsi: 900 },
  { school_id: "SCH-2D88E1", sppg_id: "SPPG-01", batches: 4, avg_q1: 11, avg_q2: 14, avg_q3: 12, avg_q4: 31, avg_total_persen: 17, total_porsi: 480 },
];
const PRED = { Q1: { p10: 4, p50: 9, p90: 15 }, Q2: { p10: 6, p50: 12, p90: 20 }, Q3: { p10: 5, p50: 10, p90: 18 }, Q4: { p10: 14, p50: 22, p90: 35 } };

function wastePanel(batchId: string): Json {
  const card = (k: "Q1" | "Q2" | "Q3" | "Q4", label: string) => ({
    kuadran: k, sisa_pct: WASTE[k], status: "tercatat", label, bukti: [`foto ompreng ${k}`],
    confidence: 0.78, needs_review: false, alasan_review: null, verifikasi: "Cek ulang oleh petugas dapur",
  });
  return {
    batch_id: batchId, status: "lengkap", sumber_data: "simulasi", sumber_input: "foto",
    cards: [card("Q1", "Nasi"), card("Q2", "Lauk"), card("Q3", "Sayur"), card("Q4", "Buah")],
  };
}

function route(p: string, m: string, body: Json): [number, unknown] {
  const seg = p.split("?")[0].split("/").filter(Boolean); // ["v1", ...]
  const s1 = seg[1], s2 = seg[2], s3 = seg[3];

  // Tulis: semua sukses (simulasi), beberapa mengubah state agar alur terasa hidup.
  // Menu-plan dibaca lewat POST (lihat api.ts useMenuPlan): jawab seperti GET.
  if (m !== "GET" && !(s1 === "batches" && s3 === "menu-plan")) {
    if (s1 === "batches" && !s2) {
      const b = { batch_id: `b-demo-${Date.now().toString(36).slice(-6)}`, status: "dikirim", ...body };
      BATCHES.unshift(b); return [201, b];
    }
    if (s1 === "devices") return [201, { code: "QX7-4KD-92M", school_id: body.school_id, kedaluwarsa: new Date(Date.now() + 15 * 60000).toISOString() }];
    if (s1 === "invoices" && s3 === "bayar-supplier") {
      const inv = INVOICES.find((x) => x.id === s2); if (inv) inv.supplier_lunas = true;
      return [200, { invoice_id: s2, status: "lunas", metode: body.metode ?? "transfer" }];
    }
    if (s1 === "invoices" && s3 === "pay") { const inv = INVOICES.find((x) => x.id === s2); if (inv) { inv.dibayar = true; inv.status_bayar = "dibayar"; } return [200, { ok: true }]; }
    if (s1 === "schedules") { const t = { sppg_id: s2, tanggal: s3, ...body }; const i = SCHEDULES.findIndex((x) => x.sppg_id === s2 && x.tanggal === s3); if (i >= 0) SCHEDULES[i] = t; else SCHEDULES.push(t); return [200, t]; }
    if (s1 === "suppliers" && !s2) { SUPPLIERS.push({ ...body, aktif: true }); return [201, body]; }
    if (s1 === "suppliers" && s3 === "susut") { const susut = Number(body.terima) - Number(body.pakai) - Number(body.sisa_opname); return [201, { ...body, susut: Math.round(susut * 100) / 100 }]; }
    if (s1 === "routes" && seg[3] === "optimize") return [200, {
      routes: [
        { kendaraan: 1, trip: 1, muatan: 400, jarak_km: 5.2, stops: [
          { id: "SCH-7F3A21", urutan: 1, muatan: 220, jarak_dari_sebelumnya_km: 2.4, tiba: "10:05", batas: "11:30", terlambat: false },
          { id: "SCH-91BC04", urutan: 2, muatan: 180, jarak_dari_sebelumnya_km: 1.1, tiba: "10:20", batas: "11:30", terlambat: false }] },
        { kendaraan: 2, trip: 1, muatan: 120, jarak_km: 7.6, stops: [
          { id: "SCH-2D88E1", urutan: 1, muatan: 120, jarak_dari_sebelumnya_km: 3.8, tiba: "10:15", batas: "12:00", terlambat: false }] },
      ],
      tidak_terlayani: [{ id: "SCH-55AA90", alasan: "tanpa_koordinat" }],
      ringkasan: { jumlah_sekolah: 4, kendaraan_dipakai: 2, jumlah_trip: 2, armada_kurang: false, total_jarak_km: 12.8, terlambat: 0, baseline_jarak_km: 16.1, hemat_persen: 20.5 },
      advisory: "Hasil AI hanya saran. Sopir tetap memutuskan.",
    }];
    if (s1 === "menu-plans" && !s2) return [201, { plan_id: "plan-demo-2w01", menu_plan: Array.from({ length: Number(body.hari_sekolah) || 10 }, (_, i) => ({
      day: i + 1, nama_hidangan: ["Nasi ayam bakar + bayam", "Nasi telur balado + kangkung", "Nasi kuning + tempe orek", "Nasi ikan goreng + sop", "Nasi rendang + buncis"][i % 5],
      gizi: { kalori_kkal: 580 + (i % 4) * 15, protein_g: 22 + (i % 3) }, estimasi_biaya_rp: 11500 + (i % 4) * 600,
    })) }];
    if (s1 === "pengajuan") return [200, { ok: true }];
    if (s1 === "qc" && s2 === "live") return [200, { purged: 37 }];
    return [200, { ok: true, simulasi: true }];
  }

  switch (s1) {
    case "health": return [200, { status: "ok" }];
    case "settings": return [200, { settings: {
      coldchain: { temp_min_c: 60, temp_max_c: 75 }, akg: { energy_kcal_min: 550, energy_kcal_max: 650, protein_g_min: 20 },
      rag: { min_similarity: 0.7, top_k: 4 }, triage: { min_confidence: 0.7 }, escalation: { tier1_minutes: 10, tier2_minutes: 30, tier3_minutes: 60 } } }];
    case "sppg":
      if (s3 === "stok") return [200, { items: STOK }];
      if (s3 === "bahan") return [200, { items: STOK.map((x) => ({ bahan_kode: x.bahan_kode, qty: x.butuh, satuan: x.satuan })) }];
      return [200, { items: SPPG }];
    case "schools": return [200, { items: SCHOOLS }];
    case "bahan": return [200, { items: KATALOG }];
    case "suppliers":
      if (s3 === "susut") return [200, { items: [] }];
      if (s3 === "evals") return [200, { items: [] }];
      return [200, { items: SUPPLIERS }];
    case "invoices":
      if (s2) { const inv = INVOICES.find((x) => x.id === s2); return inv ? [200, { ...inv, rows: ROWS }] : [404, { detail: "not_found" }]; }
      return [200, { items: INVOICES }];
    case "pengajuan": return [200, { per_porsi_rp: 12400, total_rp: 12400 * 720 * 10, basis: "harga bahan acuan (simulasi)", bahan: [
      { kode: "BERAS", nama: "Beras", harga_per_kg: 13500, gram_per_porsi: 120, biaya_per_porsi: 1620 },
      { kode: "AYAM", nama: "Daging ayam", harga_per_kg: 38000, gram_per_porsi: 80, biaya_per_porsi: 3040 },
      { kode: "BAYAM", nama: "Bayam", harga_per_kg: 15000, gram_per_porsi: 50, biaya_per_porsi: 750 }] }];
    case "schedules": return [200, { items: SCHEDULES.filter((x) => x.sppg_id === s2) }];
    case "routes": return [200, { sppg_id: s2, supplier: "UD Tani Makmur", sekolah_ids: ["SCH-7F3A21", "SCH-91BC04", "SCH-2D88E1"] }];
    case "locations": return [200, { items: LOCATIONS[s2] ?? [] }];
    case "incidents": return [200, { kelompok: "global", items: [
      { incident_id: "inc-demo-1", nama_unit: "Kulkas daging 2", terdeteksi_pada: jam(0, "05:12"), suhu_puncak: 9.4, batas_ambang: 5, kondisi: "berlangsung", pengakuan: "belum" }] }];
    case "coldchain": return [200, {
      diperbarui_pada: new Date().toISOString(), ringkasan: "ada_insiden", ambang_status: "simulasi", sumber: "simulasi",
      normal: [{ unit: { nama: "Food warmer 1", sensor_id: "SEN-01" }, pembacaan_terakhir: "64 °C · SDN Cibubur 05" }],
      perlu_respons: [{ incident_id: "inc-demo-1", severity: "tinggi", alasan_prioritas: "Suhu di atas batas 47 menit", penerima_saat_ini: "Kepala dapur", eskalasi_label: "Tahap 1", pengakuan: "belum", unit: { nama: "Kulkas daging 2", sensor_id: "SEN-07" } }],
      tanpa_data: [{ unit: { nama: "Freezer sayur", sensor_id: "SEN-09" }, senyap_menit: 25 }], sedang_ditangani: [] }];
    case "stats":
      if (s2 === "waste-trend") return [200, { points: Array.from({ length: 7 }, (_, i) => ({ tanggal: hari(i - 6), q1: 6 + (i % 3), q2: 10 + (i % 4), q3: 9 + (i % 2), q4: 18 + i, n: 3, sumber_data: "simulasi" })) }];
      return [200, { items: AGG }];
    case "batches": {
      if (!s2) return [200, { items: BATCHES }];
      const b = BATCHES.find((x) => x.batch_id === s2);
      if (!s3) return b ? [200, b] : [404, { detail: "batch_not_found" }];
      if (s3 === "waste") return seg[4] === "prediction"
        ? [200, { batch_id: s2, prediksi: PRED, total: { p10: 8, p50: 14, p90: 22 }, kuartil: "sedang", confidence: 0.71, model_id: "simulasi", label: "simulasi", sumber_data: "simulasi" }]
        : [200, WASTE];
      if (s3 === "waste-panel") return [200, wastePanel(s2)];
      if (s3 === "waste-prediction") return [200, { batch_id: s2, prediksi: PRED, model_id: "simulasi", label: "simulasi", sumber_data: "simulasi" }];
      if (s3 === "signals") return [200, { items: [
        { signal_id: "sig-demo-1", source: "sekolah", text: "Sayur bayam banyak tersisa di kelas 1-2", urgency: "medium", created_at: jam(0, "12:40") },
        { signal_id: "sig-demo-2", source: "ortu", text: "Anak bilang buah pisang terlalu matang", urgency: "low", created_at: jam(0, "13:05") }] }];
      if (s3 === "menu-plan") return [200, {
        batch_id: s2, confidence: 0.74, gate: "auto", model: "simulasi", prompt_version: "demo", akg_source: "simulasi", open_questions: [],
        evidence: ["Sisa Q4 rata-rata 7 hari 24%", "2 sinyal sekolah"], evidence_ui: [{ kind: "waste", label: "Sisa Q4 7 hari: 24%" }, { kind: "signal", label: "2 sinyal sekolah" }],
        sisa_rata7h: { Q1: 8, Q2: 12, Q3: 10, Q4: 24, n_batches: 5 }, signals_count: 2,
        options: [{ nama: "Ganti pisang dengan jeruk", alasan: "Sisa buah tinggi 3 hari berturut", sisa_rata7h: 24, biaya_per_porsi: 12100, kalori_kkal: 590, protein_g: 22 }] }];
      if (s3 === "audit") return [200, { chain_ok: true, rows: [
        { seq: 1, event: "batch_dibuat", prev_hash: "0000", row_hash: "a1b2", created_at: jam(0, "06:00") },
        { seq: 2, event: "batch_diterima", prev_hash: "a1b2", row_hash: "c3d4", created_at: jam(0, "10:10") },
        { seq: 3, event: "sisa_dihitung", prev_hash: "c3d4", row_hash: "e5f6", created_at: jam(0, "13:20") }] }];
      if (s3 === "waste-decisions") return [200, { items: [] }];
      return [200, { items: [] }];
    }
    case "triage": return [200, { batch_id: s2, items: [], gate: "needs_review", confidence: 0 }];
    case "cameras": return [200, { items: [] }];
    case "qc": return [200, { items: [] }];
    case "panels": return [200, wastePanel(BATCHES[0].batch_id as string)];
    default: return [404, { detail: "not_found" }];
  }
}

export function installDemoApi(): void {
  const real = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const path = url.startsWith(location.origin) ? url.slice(location.origin.length) : url;
    if (!path.startsWith("/v1/")) return real(input, init);
    let body: Json = {};
    if (typeof init.body === "string") { try { body = JSON.parse(init.body) as Json; } catch { body = {}; } }
    await new Promise((r) => setTimeout(r, 180)); // jeda kecil agar status "memuat" tetap terlihat
    const [status, data] = route(path, (init.method || "GET").toUpperCase(), body);
    if (path.includes("export.csv") || path.includes("/chart")) {
      return new Response("hari,menu\n1,Nasi ayam bakar\n", { status: 200, headers: { "Content-Type": "text/csv" } });
    }
    return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
  };
  const badge = document.createElement("div");
  badge.className = "demo-badge";
  badge.setAttribute("role", "note");
  badge.textContent = "Mode demo · data simulasi, bukan data nyata";
  document.body.appendChild(badge);
}
