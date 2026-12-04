// LabsKitchenCup — F31 gamifikasi dapur (FLAG Labs, bukan vonis).
// Pola Civic-Connect BadgesShowcaseCard + CivicChampionLeaderboardCard (bronze/silver/gold),
// diadaptasi ke dapur: badge berlabel "simulasi".
export type CupBadge = { name: string; unlocked: boolean; tier: "bronze" | "silver" | "gold"; sim?: boolean };

export function LabsKitchenCup({ badges, board }: { badges: CupBadge[]; board: { name: string; score: number; sim: boolean }[] }) {
  const unlocked = badges.filter((b) => b.unlocked).length;
  return (
    <div className="card" aria-label="Kitchen Cup (simulasi)">
      <p className="hint"><strong>Kitchen Cup — simulasi</strong> (bukan vonis kru)</p>
      <p className="hint">{unlocked}/{badges.length} badge terbuka</p>
      <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 6 }}>
        {badges.map((b) => (
          <li key={b.name} style={{ display: "flex", gap: 8, alignItems: "center", opacity: b.unlocked ? 1 : 0.5 }}>
            <span aria-hidden>🏅</span><span style={{ flex: 1 }}>{b.name} — {b.tier}{b.sim ? " (sim)" : ""}</span>
            <span className="chip">{b.unlocked ? "Terbuka" : "Terkunci"}</span>
          </li>
        ))}
      </ul>
      <table>
        <thead><tr><th>#</th><th>Dapur</th><th>Skor</th></tr></thead>
        <tbody>{board.map((r, i) => <tr key={r.name}><td>{i + 1}</td><td>{r.name}{r.sim ? " (simp)" : ""}</td><td>{r.score}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
