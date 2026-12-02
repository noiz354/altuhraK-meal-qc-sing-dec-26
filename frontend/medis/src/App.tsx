import { useEffect, useRef, useState } from "react";
import { listBatches, listSchools, listSignals, createIncident, ackIncident, listIncidents, ackIncidentGlobal, listSiswaAlerts, broadcastSiswaAlert, syncSiswa, getSiswaSyncStatus, estimateNutritionPhoto, listAkg } from "./api.js";
import { BatchListSchema, type Batch, type Signal } from "@shared/schemas";
import { BatchIdSchema, SeveritySchema } from "@shared/forms";
import { SafeHtmlRenderer } from "@shared/sandbox/SafeHtmlRenderer";
import { TextField, Checkbox, Field, ToastViewport, toast, Skeleton } from "@shared/ui/index";
import { AdminTable } from "@shared/ui/AdminTable";
import { PageHeader } from "@shared/ui/PageHeader";
import { NotificationPanel } from "@shared/ui/NotificationPanel";
import { AppLayout, PageLayout } from "@shared/layout/index";
import { EmptyState } from "@shared/states/index";
import { lazy, Suspense } from "react";

const SegmentGallery = lazy(() => import("@shared/cctv/SegmentGallery").then((m) => ({ default: m.SegmentGallery })));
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
    // Sekolah broadcast dari server (tanpa ketik ID); fallback ke ID dari batch bila kosong.
    listSchools("").then(({ result }) => {
      const items = (result as { items?: Array<{ id: string; nama: string }> } | undefined)?.items;
      if (Array.isArray(items)) setMedisSchools(items.slice(0, 100));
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
      if (error) { setStatus(`Gagal: ${error}`); toast("alert", `Gagal: ${error}`); return; }
      const r = result as { incident_id?: string; id?: string };
      setIncident(r);
      setStatus(`Insiden dibuka: ${r.incident_id || r.id}`);
      toast("ok", "Insiden dibuka.");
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

  const [incidents, setIncidents] = useState<Array<Record<string, unknown>>>([]);
  async function doListIncidents() {
    const { result, error } = await listIncidents();
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setIncidents((result as { items?: Array<Record<string, unknown>> })?.items ?? []);
  }
  async function doAckGlobal(id: string) {
    const { error } = await ackIncidentGlobal(id, reportedBy || "medis");
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setStatus("ACK global tercatat."); void doListIncidents();
  }
  const [siswaId, setSiswaId] = useState("");
  const [siswaAlerts, setSiswaAlerts] = useState<Array<Record<string, unknown>>>([]);
  async function doSiswaAlerts() {
    const { result, error } = await listSiswaAlerts(siswaId);
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setSiswaAlerts((result as { items?: Array<Record<string, unknown>> })?.items ?? []);
  }
  const [bcForm, setBcForm] = useState({ batch_id: "", school_id: "", pesan: "" });
  const [medisSchools, setMedisSchools] = useState<Array<{ id: string; nama: string }>>([]);
  async function doBroadcast() {
    const { error } = await broadcastSiswaAlert(bcForm);
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setStatus("Broadcast alert terkirim.");
  }
  const [syncItems, setSyncItems] = useState("");
  const [syncOut, setSyncOut] = useState("");
  async function doSync() {
    const items = syncItems ? JSON.parse(syncItems) : [];
    const { result, error } = await syncSiswa({ siswa_id: siswaId || "siswa-01", items: Array.isArray(items) ? items : [] });
    if (error) { setSyncOut(`Gagal: ${error}`); return; }
    setSyncOut(JSON.stringify(result).slice(0, 300));
  }
  async function doSyncStatus() {
    const { result, error } = await getSiswaSyncStatus(syncOut ? "x" : "x");
    if (error) { setSyncOut(`Gagal: ${error}`); return; }
    setSyncOut(JSON.stringify(result).slice(0, 300));
  }
  const [nutriFile, setNutriFile] = useState<File | null>(null);
  const [nutriOut, setNutriOut] = useState("");
  async function doNutri() {
    if (!nutriFile) { setNutriOut("Pilih foto dulu."); return; }
    const { result, error } = await estimateNutritionPhoto(nutriFile);
    if (error) { setNutriOut(`Gagal: ${error}`); return; }
    setNutriOut(JSON.stringify(result).slice(0, 500));
  }
  const [akgOut, setAkgOut] = useState("");
  async function doAkg() {
    const { result, error } = await listAkg();
    if (error) { setAkgOut(`Gagal: ${error}`); return; }
    setAkgOut(JSON.stringify(result).slice(0, 500));
  }

  return (
    <AppLayout header={<><strong>Meal QC — Medis</strong><span className="hint">Portal medis · data simulasi, tanpa PII siswa (P4)</span></>}>
      <PageLayout>
        <ToastViewport />
        <PageHeader title="Daftar insiden" subtitle="Portal medis · data simulasi, tanpa PII siswa (P4)." />
        <NotificationPanel />

        <section className="card">
          <h2>Sinyal batch terpilih</h2>
          <div className="field-stack">
            <Field label="Batch" htmlFor="medis-batch">
              <select id="medis-batch" value={batchId} onChange={(e) => setBatchId(e.target.value)} style={{ minHeight: 48, width: "100%", boxSizing: "border-box" }}>
                <option value="">— pilih —</option>
                {batches.map((b) => <option key={b.batch_id} value={b.batch_id}>{b.batch_id} · {b.school_id}</option>)}
              </select>
            </Field>
          </div>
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
          <div className="field-stack">
            <TextField id="medis-pelapor" label="Pelapor" value={reportedBy} onChange={(e) => setReportedBy(e.target.value)} placeholder="RSUD / Puskesmas" hint="Nama fasilitas, bukan nama orang." />
            <TextField id="medis-gejala" label="Gejala (koma)" value={symptoms} onChange={(e) => setSymptoms(e.target.value)} placeholder="mual, diare" hint="Pisahkan dengan koma, contoh: mual, diare" />
            <Field label="Severity" htmlFor="medis-severity" hint="Low, Medium, High, atau Critical.">
              <select id="medis-severity" value={severity} onChange={(e) => setSeverity(e.target.value)} style={{ minHeight: 48, width: "100%", boxSizing: "border-box" }}>
                <option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option>
              </select>
            </Field>
          </div>
          <button className="btn primary" onClick={() => void openIncident()} disabled={spinner}>Buka insiden</button>
          {incident && <button className="btn" onClick={() => void ack()}>ACK tindak lanjut</button>}
        </section>

        <section className="card">
          <h2>Daftar insiden global</h2>
          <button className="btn" onClick={() => void doListIncidents()}>Muat insiden</button>
          <AdminTable>
            <thead><tr><th>ID</th><th>Batch</th><th>Status</th><th></th></tr></thead>
            <tbody>{incidents.map((inc, i) => (
              <tr key={i}><td>{String(inc.incident_id ?? inc.id ?? "")}</td><td>{String(inc.batch_id ?? "")}</td><td>{String(inc.status ?? "")}</td>
                <td><button className="btn" onClick={() => void doAckGlobal(String(inc.incident_id ?? inc.id ?? ""))}>ACK</button></td></tr>
            ))}</tbody>
          </AdminTable>
        </section>

        <section className="card">
          <h2>Alert siswa</h2>
          <label className="field"><span>Siswa ID</span><input type="text" value={siswaId} onChange={(e) => setSiswaId(e.target.value)} placeholder="kode siswa" /></label>
          <button className="btn" onClick={() => void doSiswaAlerts()}>Muat alert siswa</button>
          {siswaAlerts.map((a, i) => <p key={i} className="hint">{String(a.batch_id ?? "")} · {String(a.pesan ?? a.text ?? "")}</p>)}
          <label className="field"><span>Batch (broadcast)</span>
            <select value={bcForm.batch_id} onChange={(e) => setBcForm({ ...bcForm, batch_id: e.target.value })} style={{ minHeight: 48, width: "100%", boxSizing: "border-box" }}>
              <option value="">— pilih —</option>
              {batches.map((b) => <option key={b.batch_id} value={b.batch_id}>{b.batch_id} · {b.school_id}</option>)}
            </select>
          </label>
          <label className="field"><span>Sekolah (broadcast)</span>
            <select value={bcForm.school_id} onChange={(e) => setBcForm({ ...bcForm, school_id: e.target.value })} style={{ minHeight: 48, width: "100%", boxSizing: "border-box" }}>
              <option value="">— pilih —</option>
              {[...new Map([...medisSchools.map((s) => [s.id, s.nama] as const), ...batches.map((b) => [b.school_id, b.school_id] as const)]).entries()].map(([id, nama]) => (
                <option key={id} value={id}>{nama}</option>
              ))}
            </select>
          </label>
          <label className="field"><span>Pesan</span><input type="text" value={bcForm.pesan} onChange={(e) => setBcForm({ ...bcForm, pesan: e.target.value })} /></label>
          <button className="btn primary" onClick={() => void doBroadcast()}>Broadcast alert</button>
        </section>

        <section className="card">
          <h2>Sinkron siswa</h2>
          <label className="field"><span>Items (JSON array)</span><input type="text" value={syncItems} onChange={(e) => setSyncItems(e.target.value)} placeholder='[{"key":"...","value":"..."}]' /></label>
          <button className="btn" onClick={() => void doSync()}>Sync</button>{" "}
          <button className="btn" onClick={() => void doSyncStatus()}>Status sync</button>
          {syncOut && <p className="mono">{syncOut}</p>}
        </section>

        <section className="card">
          <h2>Estimasi gizi foto</h2>
          <label className="field"><span>Foto makanan</span><input type="file" accept="image/*" onChange={(e) => setNutriFile(e.target.files?.[0] ?? null)} /></label>
          <button className="btn" onClick={() => void doNutri()}>Estimasi</button>
          {nutriOut && <p className="mono">{nutriOut}</p>}
          <button className="btn" onClick={() => void doAkg()}>Lihat AKG</button>
          {akgOut && <p className="mono">{akgOut}</p>}
        </section>

        {status && <p className="hint" role="status">{status}</p>}
        <Suspense fallback={<p className="hint">Memuat galeri segmen…</p>}>
          <SegmentGallery />
        </Suspense>
        <p className="hint">Seed di MVP: data simulasi, tanpa PII siswa (P4).</p>
      <Checkbox label="Tandai sudah dibaca (tiap halaman)" />
      <TextField label="Catatan audit" placeholder="(opsional) isi singkat" hint="Tersimpan di draft browser." />
      </PageLayout>
    </AppLayout>
  );
}
