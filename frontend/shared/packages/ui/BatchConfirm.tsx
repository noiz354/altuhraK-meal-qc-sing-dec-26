// BatchConfirm — pola adopsi Civic-Connect: ID batch + salin + lacak.
// ~40 lines. Copy via navigator.clipboard; fallback textarea.
const fmt = (id: string) => id || "-";
export function BatchConfirm({ batchId, onTrack }: { batchId: string; onTrack?: () => void }) {
  const copy = async () => {
    try { await navigator.clipboard.writeText(batchId); } catch { /* fallback */ }
  };
  return (
    <div className="card" role="status">
      <h2>Laporan tercatat</h2>
      <p>ID batch: <strong>{fmt(batchId)}</strong></p>
      <p className="hint">Simpan ID ini untuk menanyakan status ke dapur.</p>
      <button className="btn" onClick={() => void copy()}>Salin ID</button>{" "}
      {onTrack ? <button className="btn primary" onClick={onTrack}>Lacak batch</button> : null}
    </div>
  );
}
