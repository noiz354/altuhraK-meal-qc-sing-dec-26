import { useEffect, useRef, useState } from "react";
import { listBatches, createInspection, getAudit, runEval } from "./api.js";
import Providers from "./Providers.tsx";
import { BatchListSchema, type Batch, type Audit } from "@shared/schemas";
import { BatchIdSchema, InspectFormSchema } from "@shared/forms";
import { SafeHtmlRenderer } from "@shared/sandbox/SafeHtmlRenderer";
import { AdminTable, PageHeader, NotificationPanel } from "@shared/ui/index";
import { guardedSubmit, stableIdem, resetIdem, saveDraft, loadDraft, clearDraft } from "@shared/flowGuard";

export default function App() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchId, setBatchId] = useState("");
  const [audit, setAudit] = useState<Audit | null>(null);
  const [schoolId, setSchoolId] = useState("");
  const [strata, setStrata] = useState("menengah");
  const [checklist, setChecklist] = useState("");
  const [evalResult, setEvalResult] = useState<{ recall_at5?: number; mrr?: number; faithfulness?: number; release_gate?: string } | null>(null);
  const [status, setStatus] = useState("");
  const [spinner, setSpinner] = useState(false);
  const [evalNote, setEvalNote] = useState("");
  const idemRef = useRef<string | null>(null);

  useEffect(() => {
    listBatches().then(({ result }) => {
      const parsed = BatchListSchema.safeParse(result ?? {});
      if (parsed.success) setBatches(parsed.data.items);
    }).catch(() => {});
    // P1: restore draft sidak (schoolId/strata/checklist) agar progres tidak hilang
    const draft = loadDraft<{ schoolId?: string; strata?: string; checklist?: string }>("mealqc.admin.draft");
    if (draft?.schoolId) setSchoolId(draft.schoolId);
    if (draft?.strata) setStrata(draft.strata);
    if (draft?.checklist) setChecklist(draft.checklist);
  }, []);

  useEffect(() => { saveDraft("mealqc.admin.draft", { schoolId, strata, checklist }); }, [schoolId, strata, checklist]);

  async function doInspection() {
    const formParsed = InspectFormSchema.safeParse({ school_id: schoolId, strata, checklist });
    if (!formParsed.success) { setStatus(formParsed.error.issues[0]?.message ?? "Form sidak tidak valid."); return; }
    const idem = stableIdem(idemRef);
    return guardedSubmit(spinner, setSpinner, async () => {
      const { result, error } = await createInspection(formParsed.data.school_id, formParsed.data.strata, formParsed.data.checklist);
      if (error) { setStatus(`Gagal: ${error}`); return; }
      const r = result as { inspection_id?: string; id?: string };
      setStatus(`Inspeksi tercatat: ${r.inspection_id || r.id || "ok"}`);
      clearDraft("mealqc.admin.draft");
      resetIdem(idemRef);
    }, () => setStatus("Sedang mengirim… ditunggu dulu."));
  }

  async function doAudit() {
    const parsed = BatchIdSchema.safeParse(batchId);
    if (!parsed.success) { setStatus(parsed.error.issues[0]?.message ?? "Pilih batch dulu."); return; }
    const { result, error } = await getAudit(parsed.data);
    if (error) { setStatus(`Gagal: ${error}`); return; }
    const auditParsed = result && typeof result === "object" ? (result as Audit) : null;
    if (!auditParsed) { setStatus("Respons audit tidak sesuai skema."); return; }
    setAudit(auditParsed);
  }

  async function doEval() {
    const rows = [
      { expected: ["a", "b"], retrieved: ["x", "a", "b"], claims: [true, true] },
      { expected: ["c"], retrieved: ["x", "y"], claims: [false] },
    ];
    const { result, error } = await runEval(rows, 0.8);
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setEvalResult(result as { recall_at5?: number; mrr?: number; faithfulness?: number; release_gate?: string });
    setEvalNote(`recall@5 ${evalResult?.recall_at5?.toFixed(2) ?? "—"} · MRR ${evalResult?.mrr?.toFixed(2) ?? "—"} · faithfulness ${evalResult?.faithfulness?.toFixed(2) ?? "—"} · gate ${evalResult?.release_gate ?? "—"}`);
  }

  return (
    <>
      <header><strong>Meal QC — Admin</strong><span className="hint">A01 Sidak · A02 Jejak audit</span></header>
      <main>
        <PageHeader title="Verifikasi & sidak" subtitle="A01 Sidak · A02 Jejak audit hash-chain" />
        <NotificationPanel />

        <section className="card">
          <h2>A01 — Sidak</h2>
          <label className="field"><span>School ID</span><input type="text" value={schoolId} onChange={(e) => setSchoolId(e.target.value)} placeholder="SDN-05" /></label>
          <label className="field"><span>Strata</span>
            <select value={strata} onChange={(e) => setStrata(e.target.value)}>
              <option>terlalu_bagus</option><option>menengah</option><option>terlalu_jelek</option>
            </select>
          </label>
          <label className="field"><span>Checklist (koma, maks 8)</span><input type="text" value={checklist} onChange={(e) => setChecklist(e.target.value)} /></label>
          <button className="btn primary" onClick={() => void doInspection()} disabled={spinner}>Catat sidak</button>
        </section>

        <section className="card">
          <h2>A02 — Jejak audit hash-chain</h2>
          <label className="field"><span>Batch</span>
            <select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">— pilih —</option>
              {batches.map((b) => <option key={b.batch_id} value={b.batch_id}>{b.batch_id} · {b.school_id}</option>)}
            </select>
          </label>
          <button className="btn primary" onClick={() => void doAudit()}>Verifikasi rantai</button>
          {audit && (
            <>
              <p>Chain: <strong>{audit.chain_ok ? "✓ utuh" : "✗ rusak"}</strong> · {audit.rows?.length || 0} baris</p>
              <SafeHtmlRenderer html={`<table><thead><tr><th>Seq</th></tr></thead></table>`} />
              <AdminTable>
                <thead><tr><th>Seq</th><th>Record</th><th>Event</th><th>Row hash</th><th>Waktu</th></tr></thead>
                <tbody>
                  {audit.rows?.slice(0, 20).map((r, i) => (
                    <tr key={i}><td>{(r as { seq?: number }).seq ?? i + 1}</td><td>{String((r as { record_id?: string }).record_id ?? "").slice(0, 8)}</td><td>{(r as { event?: string }).event}</td><td>{String((r as { row_hash?: string }).row_hash ?? "").slice(0, 12)}…</td><td>{(r as { created_at?: string }).created_at}</td></tr>
                  ))}
                </tbody>
              </AdminTable>
            </>
          )}
        </section>

        <section className="card">
          <h2>Eval F10 (Phoenix)</h2>
          <button className="btn primary" onClick={() => void doEval()}>Jalankan eval</button>
          {evalResult && <p className="mono">recall@5 {evalResult.recall_at5?.toFixed(2)} · MRR {evalResult.mrr?.toFixed(2)} · faithfulness {evalResult.faithfulness?.toFixed(2)} · gate {evalResult.release_gate}</p>}
          {evalNote && <p className="hint">{evalNote}</p>}
        </section>

        <Providers />

        {status && <p className="hint" role="status">{status}</p>}
      </main>
    </>
  );
}
