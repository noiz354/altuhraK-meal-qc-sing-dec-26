import { lazy, Suspense } from "react";
import type { WasteTrendPoint } from "./wastePanelApi";

// Grafik tren lazy: modul berat tidak ikut bundle awal (aturan AGENTS.md §3A:
// 0 byte sebelum layar dibuka). Dipanggil dari OwnerDashboard lewat import()
// dinamis — file ini sendiri tidak diimpor statis di mana pun.
const TrendSvg = lazy(() => import("./trendSvg").then((m) => ({ default: m.TrendSvg })));

export function WasteTrendLazy({ points }: { points: WasteTrendPoint[] }) {
  if (!points.length) return <p className="hint">Belum ada data tren.</p>;
  return (
    <Suspense fallback={<p className="hint" aria-busy="true">Memuat grafik…</p>}>
      <TrendSvg points={points} />
    </Suspense>
  );
}
