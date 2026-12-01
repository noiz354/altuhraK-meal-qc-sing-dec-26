// BatchTimeline — pola adopsi Civic-Connect ke Meal QC.
// ~60 lines. Render timeline transisi F22 dari audit/batch events.
export type TimelineStep = { t: string; label: string; actor?: string };
export function BatchTimeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {steps.map((s, i) => (
        <li key={i} style={{ display: "flex", gap: 10, padding: "6px 0", borderLeft: "2px solid #e2e8f0", paddingLeft: 12, position: "relative" }}>
          <span aria-hidden style={{ position: "absolute", left: -6, top: 12, width: 10, height: 10, borderRadius: "50%", background: "var(--primary,#2563EB)" }} />
          <span style={{ minWidth: 56, fontWeight: 700, fontSize: 13 }}>{s.t}</span>
          <span style={{ fontSize: 13 }}>{s.label}{s.actor ? <span style={{ color: "var(--muted-fg,#64748b)" }}> — {s.actor}</span> : null}</span>
        </li>
      ))}
    </ol>
  );
}
