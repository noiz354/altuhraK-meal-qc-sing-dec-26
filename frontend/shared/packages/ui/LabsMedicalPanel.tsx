// LabsMedicalPanel — F36 portal medis Labs (seed, tanpa identitas).
// Pola clinic-cold-chain control room: tabel insiden + ACK.
// Tanpa nama siswa (P4) — hanya school_id + severity + status.
export type LabIncident = { id: string; school_id: string; gejala_seed: string; severity: "high" | "medium" | "low"; status: "open" | "acked" };

export function LabsMedicalPanel({ incidents, onAck }: { incidents: LabIncident[]; onAck: (id: string) => void }) {
  return (
    <div className="card" aria-label="Portal medis Labs (simulasi)">
      <p className="hint"><strong>Portal medis —Labs (simulasi)</strong> — seed tanpa identitas siswa.</p>
      <table>
        <thead><tr><th>Sekolah</th><th>Gejala (seed)</th><th>Severity</th><th>Status</th><th></th></tr></thead>
        <tbody>{incidents.map((i) => (
          <tr key={i.id}>
            <td>{i.school_id}</td><td>{i.gejala_seed}</td><td><span className="chip">{i.severity}</span></td>
            <td>{i.status === "acked" ? "Ter-ACK" : "Terbuka"}</td>
            <td>{i.status !== "acked" ? <button className="btn" onClick={() => onAck(i.id)}>ACK</button> : null}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
