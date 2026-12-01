// Shared Skeleton — pengganti spinner (DESIGN §6.12: skeleton aria-busy, bukan spinner berkedip).
export function Skeleton({ rows = 3, label = "Memuat…" }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 16 }}>
      <p className="hint">{label}</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }} aria-hidden="true">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} style={{ height: 16, borderRadius: 4, background: "var(--muted)", opacity: 0.6 }} />
        ))}
      </div>
    </div>
  );
}
export function SkeletonState(props: { rows?: number; label?: string }) { return <Skeleton {...props} />; }
