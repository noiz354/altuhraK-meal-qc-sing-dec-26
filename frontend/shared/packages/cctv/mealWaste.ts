// Meal-waste planner — konversi TS dari
// frontend/adopt/meal-waste/Frontend/src/components/MenuPlanner.jsx + MockData.js.
// Sumber JSX: fetch menu-planner + PUT base_plate_count + mock summary/forecast/alerts.
// Hasil TS: tipe + client backend Meal QC (/v1/menu-plans) + mock ID. Pola ditulis ulang.

export interface MenuPlanRow {
  id: string;
  nama: string;
  base_plate_count: number;
}

export interface WasteSummary {
  totalDisiapkanKg: number;
  totalSisaKg: number;
  persenSisa: number;
  status: string;
}

export interface ForecastPoint { hari: string; prediksi: number; aktual: number }

export interface WasteAlert { id: number; tipe: "danger" | "warning" | "success"; pesan: string; waktu: string }

/** Mock ID untuk empty state (label simulasi di UI, bukan angka nyata). */
export const mockSummary: WasteSummary = {
  totalDisiapkanKg: 450,
  totalSisaKg: 45,
  persenSisa: 10,
  status: "Efisiensi tinggi",
};

export const mockForecast: ForecastPoint[] = [
  { hari: "Sen", prediksi: 410, aktual: 430 },
  { hari: "Sel", prediksi: 390, aktual: 400 },
  { hari: "Rab", prediksi: 450, aktual: 460 },
  { hari: "Kam", prediksi: 420, aktual: 440 },
  { hari: "Jum", prediksi: 480, aktual: 495 },
  { hari: "Sab", prediksi: 320, aktual: 310 },
  { hari: "Min", prediksi: 280, aktual: 290 },
];

export const mockAlerts: WasteAlert[] = [
  { id: 1, tipe: "danger", pesan: "Anomali: 35 piring lebih disiapkan pagi ini.", waktu: "10:30" },
  { id: 2, tipe: "warning", pesan: "Sisa tinggi: 18% nasi siang ini.", waktu: "14:15" },
  { id: 3, tipe: "success", pesan: "Saran AI: kurangi makan malam 12% akhir pekan.", waktu: "16:00" },
];

/** Client menu planner Meal QC (pengganti onrender.com): GET + PUT per baris. */
export async function fetchMenuPlanner(apiKey: string): Promise<MenuPlanRow[]> {
  const r = await fetch("/v1/menu-plans", { headers: { "X-Api-Key": apiKey } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = (await r.json()) as { items?: MenuPlanRow[] };
  return j.items ?? [];
}

export async function savePlateCount(apiKey: string, id: string, basePlateCount: number): Promise<void> {
  const r = await fetch(`/v1/menu-plans/${id}`, {
    method: "PUT",
    headers: { "X-Api-Key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ base_plate_count: Number(basePlateCount) }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
}

/** Ringkas forecast -> persen sisa rata-rata (untuk digest dapur). */
export function ringkasForecast(points: ForecastPoint[]): number {
  if (!points.length) return 0;
  const sisa = points.reduce((s, p) => s + Math.max(0, p.aktual - p.prediksi), 0);
  const total = points.reduce((s, p) => s + p.aktual, 0) || 1;
  return Math.round((sisa / total) * 1000) / 10;
}
