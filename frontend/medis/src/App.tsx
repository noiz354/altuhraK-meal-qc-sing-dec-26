import { useEffect, useRef, useState } from "react";
import { listBatches, listSignals, createIncident, ackIncident } from "./api.js";
import { BatchListSchema, type Batch, type Signal } from "@shared/schemas";
import { BatchIdSchema, SeveritySchema } from "@shared/forms";
import { SafeHtmlRenderer } from "@shared/sandbox/SafeHtmlRenderer";
import { TextField, Checkbox } from "@shared/ui/index";
import { AdminTable } from "@shared/ui/AdminTable";
import { PageHeader } from "@shared/ui/PageHeader";
import { NotificationPanel } from "@shared/ui/NotificationPanel";
import { AppLayout, PageLayout } from "@shared/layout/index";
import { EmptyState } from "@shared/states/index";
import { guardedSubmit, stableIdem, resetIdem, saveDraft, loadDraft, clearDraft } from "@shared/flowGuard";

export default function App() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchId, setBatchId] = useState("");
  const [signals, setSignals] = useState<Array<Signal & { urgency?: string; created_at?: string }>>([]);
  const [reportedBy, setReportedBy] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [severity, setSeverity] = useState("CRITICAL");
  const [status, setStatus] = useState("");
  const [spinner, setSpinner] = useState(false);
  const [incident, setIncident] = useState<{ incident_id?: string; id?: string } | null>(null);
  const idemRef = useRef<string | null>(null);

  useEffect(() => {
    listBatches().then(({ result }) => {
      const parsed = BatchListSchema.safeParse(result ?? {});
      if (parsed.success) setBatches(parsed.data.items);
    }).catch(() => {});
    // P1: restore draft insiden (reportedBy/symptoms/severity/batchId)
    const draft = loadDraft<{ reportedBy?: string; symptoms?: string; severity?: string; batchId?: string }>("mealqc.medis.draft");
    if (draft?.reportedBy) setReportedBy(draft.reportedBy);
    if (draft?.symptoms) setSymptoms(draft.symptoms);
    if (draft?.severity) setSeverity(draft.severity);
    if (draft?.batchId) setBatchId(draft.batchId);
  }, []);

  useEffect(() => { saveDraft("mealqc.medis.draft", { reportedBy, symptoms, severity, batchId }); }, [reportedBy, symptoms, severity, batchId]);

  useEffect(() => {
    if (batchId) listSignals(batchId).then(({ result }) => {
      const r = result as { items?: Array<{ signal_id?: string; id?: string; source?: string; text?: string; urgency?: string; created_at?: string }> } | undefined;
      if (r && Array.isArray(r.items)) setSignals(r.items);
    }).catch(() => {});
  }, [batchId]);

  async function openIncident() {
    const batchParsed = BatchIdSchema.safeParse(batchId);
    const severityParsed = SeveritySchema.safeParse(severity);
    if (!batchParsed.success || !reportedBy.trim() || !symptoms.trim()) { setStatus("Isi batch, pelapor, gejala."); return; }
    if (!severityParsed.success) { setStatus("Severity tidak valid."); return; }
    const idem = stableIdem(idemRef);
    return guardedSubmit(spinner, setSpinner, async () => {
      const { result, error } = await createIncident(batchParsed.data, reportedBy, symptoms.split(",").map((s) => s.trim()), severityParsed.data);
      if (error) { setStatus(`Gagal: ${error}`); return; }
      const r = result as { incident_id?: string; id?: string };
      setIncident(r);
      setStatus(`Insiden dibuka: ${r.incident_id || r.id}`);
      clearDraft("mealqc.medis.draft");
      resetIdem(idemRef);
    }, () => setStatus("Sedang mengirim… ditunggu dulu."));
  }

  async function ack() {
    if (!incident) return;
    const batchParsed = BatchIdSchema.safeParse(batchId);
    if (!batchParsed.success) return;
    const { error } = await ackIncident(batchParsed.data, incident.incident_id || incident.id || "", reportedBy);
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setStatus("ACK tercatat.");
  }

  return (
    <AppLayout header={<><strong>Meal QC — Medis</strong><span className="hint">Portal medis · seed (tanpa data pasien nyata)</span></>}>
      <PageLayout>
        <PageHeader title="Daftar insiden" subtitle="Portal medis · data simulasi, tanpa PII siswa (P4)." />
        <NotificationPanel />

        <section className="card">
          <h2>Sinyal batch terpilih</h2>
          <label className="field"><span>Batch</span>
            <select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">— pilih —</option>
              {batches.map((b) => <option key={b.batch_id} value={b.batch_id}>{b.batch_id} · {b.school_id}</option>)}
            </select>
          </label>
          <AdminTable>
            <thead><tr><th>Sumber</th><th>Teks</th><th>Urgensi</th><th>Waktu</th></tr></thead>
            <tbody>
              {signals.map((s, i) => (
                <tr key={s.signal_id ?? i}><td>{s.source}</td><td><SafeHtmlRenderer html={String(s.text ?? "")} /></td><td>{s.urgency}</td><td>{s.created_at}</td></tr>
              ))}
            </tbody>
          </AdminTable>
          {!signals.length && <EmptyState title="Belum ada sinyal" body="Pengaduan masuk lewat sekolah (penuh) atau publik (form); cluster ≥3 gejala sama dalam 24 jam otomatis dipantau dinas (F08)." />}
        </section>

        <section className="card">
          <h2>Detail insiden + ACK</h2>
          <label className="field"><span>Pelapor</span><input type="text" value={reportedBy} onChange={(e) => setReportedBy(e.target.value)} placeholder="RSUD ..." /></label>
          <label className="field"><span>Gejala (koma)</span><input type="text" value={symptoms} onChange={(e) => setSymptoms(e.target.value)} placeholder="mual, diare" /></label>
          <label className="field"><span>Severity</span>
            <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
              <option>CRITICAL</option><option>WARN</option><option>INFO</option>
            </select>
          </label>
          <button className="btn primary" onClick={() => void openIncident()} disabled={spinner}>Buka insiden</button>
          {incident && <button className="btn" onClick={() => void ack()}>ACK tindak lanjut</button>}
        </section>

        {status && <p className="hint" role="status">{status}</p>}
        <p className="hint">Seed di MVP: data simulasi, tanpa PII siswa (P4).</p>
      <Checkbox label="Tandai sudah dibaca (tiap halaman)" />
      <TextField label="Catatan audit" placeholder="(opsional) isi singkat" hint="Tersimpan di draft browser." />
      </PageLayout>
    </AppLayout>
  );
}
