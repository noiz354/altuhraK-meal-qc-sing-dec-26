// TriageBulk — pola adopsi Civic-Connect BulkActionsToolbar: checkbox massal + CSV.
// ~70 lines. Controlled via selected[] + onAction; CSV via downloadBlob dari residentCsv.
import { useState } from "react";
import { downloadBlob } from "./residentCsv";

export function useBulkAction(apiKey?: string) {
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<{ results: { batch_id: string; status: string }[] } | null>(null);
  const [err, setErr] = useState("");
  async function bulkAction(ids: string[], action: string) {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/v1/batches/bulk-action", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(apiKey ? { "X-Api-Key": apiKey } : {}) },
        body: JSON.stringify({ batch_ids: ids, action }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.detail || "gagal");
      setLast(j);
      return j;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "gagal");
      throw e;
    } finally { setBusy(false); }
  }
  return { bulkAction, busy, last, err };
}

export function TriageBulk({ rows, apiKey, onDone }: { rows: { id: string; title: string }[]; apiKey?: string; onDone?: (r: { results: { batch_id: string; status: string }[] }) => void }) {
  const [sel, setSel] = useState<string[]>([]);
  const { bulkAction, busy, last, err } = useBulkAction(apiKey);
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const exportCsv = () => {
    const csv = ["id,title", ...rows.filter((r) => sel.includes(r.id)).map((r) => `${r.id},${r.title}`)].join("\n");
    downloadBlob(new Blob([csv], { type: "text/csv" }), "triase.csv");
  };
  const act = async (a: string) => {
    const r = await bulkAction(sel, a);
    onDone?.(r);
  };
  return (
    <div>
      {rows.map((r) => (
        <label key={r.id} style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 40 }}>
          <input type="checkbox" style={{ width: 20, height: 20 }} checked={sel.includes(r.id)} onChange={() => toggle(r.id)} /> {r.title}
        </label>
      ))}
      <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
        <button className="btn primary" disabled={!sel.length || busy} onClick={() => void act("revisi")}>Tandai revisi</button>
        <button className="btn" disabled={!sel.length || busy} onClick={() => void act("alihkan")}>Alihkan sisa</button>
        <button className="btn" disabled={!sel.length || busy} onClick={() => void act("tutup")}>Tutup</button>
        <button className="btn" disabled={!sel.length} onClick={exportCsv}>Export CSV</button>
      </div>
      {last ? <p className="hint" role="status">Selesai: {last.results.map((r) => `${r.batch_id}:${r.status}`).join(", ")}</p> : null}
      {err ? <p className="hint error" role="alert">{err}</p> : null}
    </div>
  );
}
