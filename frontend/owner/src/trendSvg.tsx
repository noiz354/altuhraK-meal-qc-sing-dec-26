import type { WasteTrendPoint } from "./wastePanelApi";

// SVG murni (tanpa recharts): 4 garis Q1–Q4 satu hue slate (Similarity),
// merah hanya titik di atas ambang. Hari tanpa data = gap (P4).
// Domain Y 0–50 supaya nilai 18–44% terbaca; <3 hari = bar hari terbaru.
const COLORS: Array<{ key: "q1" | "q2" | "q3" | "q4"; label: string; color: string }> = [
  { key: "q1", label: "Q1", color: "#cbd5e1" },
  { key: "q2", label: "Q2", color: "#94a3b8" },
  { key: "q3", label: "Q3", color: "#64748b" },
  { key: "q4", label: "Q4", color: "#334155" },
];

const THRESHOLD = 30;
const OVER = "#dc2626";
const YMAX = 50;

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
  return H - PAD - (Math.min(YMAX, Math.max(0, v)) / YMAX) * (H - PAD * 2);
}

export function TrendSvg({ points }: { points: WasteTrendPoint[] }) {
  const n = points.length;
  if (n < 3) {
    const last = points[n - 1];
    const vals = last ? [last.q1, last.q2, last.q3, last.q4] : [];
    const bw = (W - PAD * 2) / 4;
    const dayLabel = last?.tanggal ?? "";
    return (
      <figure>
        <p className="hint">{`${n} hari data`}</p>
        {/* PRIMITIVE-ALLOW: viewBox + ukuran SVG dinamis runtime */}
        <svg viewBox={`0 0 ${W} ${H + 18}`} role="img" aria-label={`Sisa Q1-Q4 hari terbaru`} style={{ width: "100%", height: "auto", display: "block" }}>
          {[0, 25, 50].map((g) => (
            <g key={g}>
              <line x1={PAD} x2={W - PAD} y1={y(g)} y2={y(g)} stroke="var(--border)" strokeWidth={1} />
              <text x={4} y={y(g) + 4} fontSize={10} fill="var(--muted-fg)">{g}</text>
            </g>
          ))}
          <line x1={PAD} x2={W - PAD} y1={y(THRESHOLD)} y2={y(THRESHOLD)} stroke={OVER} strokeWidth={1} strokeDasharray="4 4" strokeOpacity={0.6} />
          <text x={W - PAD} y={y(THRESHOLD) - 4} fontSize={10} fill={OVER} textAnchor="end">Ambang {THRESHOLD}%</text>
          {COLORS.map(({ key, label, color }, i) => {
            const v = vals[i];
            if (v === null || v === undefined) return null;
            const over = v >= THRESHOLD;
            return (
              <g key={key}>
                <rect x={PAD + i * bw + 10} y={y(v)} width={bw - 20} height={y(0) - y(v)} fill={over ? OVER : color} rx={3}>
                  <title>{`${label} · ${dayLabel} · ${v}%`}</title>
                </rect>
                <text x={PAD + i * bw + bw / 2} y={H + 12} fontSize={11} fill="var(--muted-fg)" textAnchor="middle">{label} {v}%</text>
              </g>
            );
          })}
        </svg>
        <p className="hint">1 hari data. Tren muncul setelah 3 hari.</p>
      </figure>
    );
  }
  return (
    <figure>
      {/* PRIMITIVE-ALLOW: viewBox + ukuran SVG dinamis runtime */}
      <svg
        viewBox={`0 0 ${W} ${H + 18}`}
        role="img"
        aria-label={`Tren sisa Q1 sampai Q4 selama ${n} hari`}
        style={{ width: "100%", height: "auto", display: "block" }}
      >
        {[0, 25, 50].map((g) => (
          <g key={g}>
            <line x1={PAD} x2={W - PAD} y1={y(g)} y2={y(g)} stroke="var(--border)" strokeWidth={1} />
            <text x={4} y={y(g) + 4} fontSize={10} fill="var(--muted-fg)">{g}</text>
          </g>
        ))}
        <g>
          <line x1={PAD} x2={W - PAD} y1={y(THRESHOLD)} y2={y(THRESHOLD)} stroke={OVER} strokeWidth={1} strokeDasharray="4 4" strokeOpacity={0.6} />
          <text x={W - PAD} y={y(THRESHOLD) - 4} fontSize={10} fill={OVER} textAnchor="end">Ambang {THRESHOLD}%</text>
        </g>
        {points.map((p, i) => (
          <text key={p.tanggal} x={x(i, n)} y={H + 12} fontSize={10} fill="var(--muted-fg)" textAnchor="middle">
            {shortDate(p.tanggal)}
          </text>
        ))}
        {COLORS.map(({ key, color }) => {
          // Pecah garis di hari null: tiap segmen kontinu jadi polyline sendiri.
          const segs: Array<Array<[number, number, number]>> = [];
          let cur: Array<[number, number, number]> = [];
          points.forEach((p, i) => {
            const v = p[key];
            if (v === null || v === undefined) {
              if (cur.length > 1) segs.push(cur);
              cur = [];
            } else {
              cur.push([x(i, n), y(v), v]);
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
              {segs.map((s, si) =>
                s.map(([px, py, v], di) => (
                  <circle key={`${si}-${di}`} cx={px} cy={py} r={3} fill={typeof v === "number" && v >= THRESHOLD ? OVER : color} />
                )),
              )}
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
            {/* PRIMITIVE-ALLOW: warna dari array COLORS runtime */}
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
