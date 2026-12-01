// AiTriageCard — pola adopsi Civic-Connect AITriageCard: advisory, bukan vonis.
// ~45 lines. Tanpa evidence -> needs_review (P4).
export type Triage = { category: string; confidence: number; evidence?: string[]; gate?: "auto" | "needs_review" };
export function AiTriageCard({ triage }: { triage?: Triage | null }) {
  if (!triage) return <div className="card"><p className="hint">Tidak ada saran AI — laporan tetap bisa dikirim manual.</p></div>;
  const gate = triage.evidence?.length ? triage.gate ?? (triage.confidence >= 0.8 ? "auto" : "needs_review") : "needs_review";
  return (
    <div className="card">
      <strong>Saran AI (advisory)</strong>
      <p className="hint">Kategori {triage.category} · keyakinan {triage.confidence.toFixed(2)} · {gate === "auto" ? "Bisa dipakai" : "Perlu ditinjau"}</p>
      <p className="hint">Bukti: {triage.evidence?.join(" · ") ?? "-"}</p>
      <p className="hint">Saran bisa ditolak — keputusan akhir di manusia.</p>
    </div>
  );
}
