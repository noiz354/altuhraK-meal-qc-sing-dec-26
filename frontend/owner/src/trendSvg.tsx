import type { WasteTrendPoint } from "./wastePanelApi";

// SVG murni (tanpa recharts): 4 garis Q1–Q4 + 4 warna legend mockup
// (.lg.q1 #15803D, .q2 #0E7490, .q3 #B45309, .q4 #DC2626).
// Hari tanpa data = gap (P4: null bukan 0 — jangan interpolasi).
// Semantik: nilai = PERSENTASE SISA (bukan habis). Garis ambang 30%:
// di atasnya = sisa tinggi = perhatian (konsisten dengan tabel).
const COLORS: Array<{ key: "q1" | "q2" | "q3" | "q4"; label: string; color: string }> = [
  { key: "q1", label: "Q1", color: "#15803D" },
  { key: "q2", label: "Q2", color: "#0E7490" },
  { key: "q3", label: "Q3", color: "#B45309" },
  { key: "q4", label: "Q4", color: "#DC2626" },
];

const THRESHOLD = 30;

function shortDate(iso: string) {
  // "2026-11-26" -> "26 Nov"; fallback: 5 char terakhir.
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso.slice(-5);
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return `${m[3].replace(/^0/, "")} ${months[Number(m[2]) - 1] || ""}`;
}

const W = 560;
const H = 220;
const PAD = 28;

function x(i: number, n: number) {
  if (n <= 1) return PAD;
  return PAD + (i * (W - PAD * 2)) / (n - 1);
}
function y(v: number) {
  return H - PAD - (Math.min(100, Math.max(0, v)) / 100) * (H - PAD * 2);
}

export function TrendSvg({ points }: { points: WasteTrendPoint[] }) {
  const n = points.length;
  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H + 18}`}
        role="img"
        aria-label={`Tren sisa Q1 sampai Q4 selama ${n} hari`}
        style={{ width: "100%", height: "auto", display: "block" }}
      >
        {[0, 25, 50, 75, 100].map((g) => (
          <g key={g}>
            <line x1={PAD} x2={W - PAD} y1={y(g)} y2={y(g)} stroke="var(--border)" strokeWidth={1} />
            <text x={4} y={y(g) + 4} fontSize={10} fill="var(--muted-fg)">{g}</text>
          </g>
        ))}
        <g>
          <line x1={PAD} x2={W - PAD} y1={y(THRESHOLD)} y2={y(THRESHOLD)} stroke="var(--warn-fg)" strokeWidth={1} strokeDasharray="5 4" />
          <text x={W - PAD} y={y(THRESHOLD) - 4} fontSize={10} fill="var(--warn-fg)" textAnchor="end">ambang {THRESHOLD}%</text>
        </g>
        {points.map((p, i) => (
          <text key={p.tanggal} x={x(i, n)} y={H + 12} fontSize={10} fill="var(--muted-fg)" textAnchor="middle">
            {shortDate(p.tanggal)}
          </text>
        ))}
        {COLORS.map(({ key, color }) => {
          // Pecah garis di hari null: tiap segmen kontinu jadi polyline sendiri.
          const segs: Array<Array<[number, number]>> = [];
          let cur: Array<[number, number]> = [];
          points.forEach((p, i) => {
            const v = p[key];
            if (v === null || v === undefined) {
              if (cur.length > 1) segs.push(cur);
              cur = [];
            } else {
              cur.push([x(i, n), y(v)]);
            }
          });
          if (cur.length > 1) segs.push(cur);
          const dots = cur.length === 1 ? cur : [];
          return (
            <g key={key}>
              {segs.map((s, si) => (
                <polyline
                  key={si}
                  points={s.map(([px, py]) => `${px},${py}`).join(" ")}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                />
              ))}
              {dots.map(([px, py], di) => (
                <circle key={di} cx={px} cy={py} r={3} fill={color} />
              ))}
            </g>
          );
        })}
      </svg>
      <figcaption className="legend" aria-hidden="true">
        {COLORS.map(({ key, label, color }) => (
          <span key={key}>
            <i className="lg" style={{ background: color }} />
            {label}
          </span>
        ))}
      </figcaption>
      <table className="sr-only">
        <caption>Data tren sisa per hari (aksesibilitas)</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.tanggal}>
              <td>{p.tanggal}</td>
              <td>{p.q1 ?? "tidak ada data"}</td>
              <td>{p.q2 ?? "tidak ada data"}</td>
              <td>{p.q3 ?? "tidak ada data"}</td>
              <td>{p.q4 ?? "tidak ada data"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
