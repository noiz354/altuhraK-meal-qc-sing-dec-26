import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { listBatches, listSchools, createInspection, getAudit, runEval, listJobs, enqueueJob, getJob, jobEventsUrl, listOutbox, getPlatformMetrics, invalidateCache, classifyRouter, getTriage, listSppg, createSppg, listLocations, putLocation, askRag, ingestCopilot, getPanelO01, predictWaste } from "./api.js";
import Providers from "./Providers.tsx";
import { BatchListSchema, type Batch, type Audit } from "@shared/schemas";
import { BatchIdSchema, InspectFormSchema } from "@shared/forms";
import { SafeHtmlRenderer } from "@shared/sandbox/SafeHtmlRenderer";
import { AdminTable, PageHeader, NotificationPanel, Field, TextField, ToastViewport, toast } from "@shared/ui/index";
import { guardedSubmit, stableIdem, resetIdem, saveDraft, loadDraft, clearDraft } from "@shared/flowGuard";

const SegmentGallery = lazy(() => import("@shared/cctv/SegmentGallery").then((m) => ({ default: m.SegmentGallery })));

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
  // Pilih sekolah dari daftar (tanpa ketik ID): opsi dari batch yang ada + cari server.
  const [schoolQuery, setSchoolQuery] = useState("");
  const [schoolOptions, setSchoolOptions] = useState<Array<{ id: string; nama: string }>>([]);
  const batchSchools = [...new Map(batches.map((b) => [b.school_id, b.school_id])).entries()]
    .map(([id]) => ({ id, nama: id })).slice(0, 50);
  const [jobs, setJobs] = useState<Array<Record<string, unknown>>>([]);
  const [outbox, setOutbox] = useState<Array<Record<string, unknown>>>([]);
  const [metrics, setMetrics] = useState<string>("");
  const [jobKind, setJobKind] = useState("vision");
  const [jobId, setJobId] = useState("");
  const [jobEvents, setJobEvents] = useState<string[]>([]);
  const [triageOut, setTriageOut] = useState<string>("");
  const [sppgList, setSppgList] = useState<Array<Record<string, unknown>>>([]);
  const [sppgForm, setSppgForm] = useState({ nama: "", alamat: "", kapasitas_per_hari: 100 });
  const [locKind, setLocKind] = useState("sekolah");
  const [locs, setLocs] = useState<Array<Record<string, unknown>>>([]);
  const [locForm, setLocForm] = useState({ ref_id: "", lat: "", lon: "" });
  const [ragQ, setRagQ] = useState("");
  const [ragOut, setRagOut] = useState<string>("");
  const [ingestForm, setIngestForm] = useState({ doc_title: "", content: "" });
  const [routerQ, setRouterQ] = useState("");
  const [routerOut, setRouterOut] = useState<string>("");
  const [panelOut, setPanelOut] = useState<string>("");
  const [predHist, setPredHist] = useState("");
  const [predOut, setPredOut] = useState<string>("");

  async function doListJobs() {
    const { result, error } = await listJobs();
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setJobs((result as { items?: Array<Record<string, unknown>> })?.items ?? []);
  }
  async function doEnqueueJob() {
    const idem = `job-${Date.now()}-admin`;
    const { result, error } = await enqueueJob(jobKind, {}, idem);
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setStatus(`Job antre: ${(result as { job_id?: string })?.job_id ?? "ok"}`);
    void doListJobs();
  }
  async function doGetJob() {
    const { result, error } = await getJob(jobId);
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setStatus(`Job ${jobId}: ${JSON.stringify(result).slice(0, 200)}`);
  }
  async function doJobEvents() {
    if (!jobId) return;
    setJobEvents([`Membuka stream ${jobEventsUrl(jobId)} …`]);
    const tr = await fetch("/v1/sse/tickets", { method: "POST", headers: { "X-Api-Key": (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token" } }).catch(() => null);
    const ticket = tr?.ok ? ((await tr.json()) as { ticket?: string }).ticket : undefined;
    const url = `${jobEventsUrl(jobId)}${ticket ? `?ticket=${encodeURIComponent(ticket)}` : ""}`;
    const es = new EventSource(url);
    es.onmessage = (e) => setJobEvents((s) => [...s.slice(-20), e.data]);
    es.onerror = () => { setJobEvents((s) => [...s, "stream tertutup/gagal"]); es.close(); };
    setTimeout(() => es.close(), 15000);
  }
  async function doListOutbox() {
    const { result, error } = await listOutbox();
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setOutbox((result as { items?: Array<Record<string, unknown>> })?.items ?? []);
  }
  async function doMetrics() {
    const { result, error } = await getPlatformMetrics();
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setMetrics(JSON.stringify(result));
  }
  async function doInvalidate() {
    const { result, error } = await invalidateCache();
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setStatus(`Cache dibersihkan: ${(result as { removed?: number })?.removed ?? 0} entri`);
  }
  async function doClassify() {
    const { result, error } = await classifyRouter(routerQ);
    if (error) { setRouterOut(`Gagal: ${error}`); return; }
    setRouterOut(JSON.stringify(result));
  }
  async function doTriage() {
    const parsed = BatchIdSchema.safeParse(batchId);
    if (!parsed.success) { setTriageOut("Pilih batch dulu."); return; }
    const { result, error } = await getTriage(parsed.data);
    if (error) { setTriageOut(`Gagal: ${error}`); return; }
    setTriageOut(JSON.stringify(result).slice(0, 600));
  }
  async function doListSppg() {
    const { result, error } = await listSppg();
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setSppgList((result as { items?: Array<Record<string, unknown>> })?.items ?? []);
  }
  async function doCreateSppg() {
    const { error } = await createSppg(sppgForm);
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setStatus("SPPG tercatat."); void doListSppg();
  }
  async function doListLocs() {
    const { result, error } = await listLocations(locKind);
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setLocs((result as { items?: Array<Record<string, unknown>> })?.items ?? []);
  }
  async function doPutLoc() {
    const { error } = await putLocation(locKind, locForm.ref_id, { lat: Number(locForm.lat), lon: Number(locForm.lon) });
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setStatus("Lokasi tersimpan."); void doListLocs();
  }
  async function doRag() {
    const { result, error } = await askRag(ragQ);
    if (error) { setRagOut(`Gagal: ${error}`); return; }
    setRagOut(JSON.stringify(result).slice(0, 600));
  }
  async function doIngest() {
    const { result, error } = await ingestCopilot({ doc_title: ingestForm.doc_title, content: ingestForm.content });
    if (error) { setRagOut(`Gagal ingest: ${error}`); return; }
    setRagOut(`Ingest: ${JSON.stringify(result).slice(0, 300)}`);
  }
  async function doPanel() {
    const { result, error } = await getPanelO01(batchId || undefined);
    if (error) { setPanelOut(`Gagal: ${error}`); return; }
    setPanelOut(JSON.stringify(result).slice(0, 600));
  }
  async function doPredict() {
    const history = predHist ? JSON.parse(predHist) : [];
    const { result, error } = await predictWaste(Array.isArray(history) ? history : []);
    if (error) { setPredOut(`Gagal: ${error}`); return; }
    setPredOut(JSON.stringify(result).slice(0, 600));
  }

  useEffect(() => {
    listBatches().then(({ result }) => {
      const parsed = BatchListSchema.safeParse(result ?? {});
      if (parsed.success) setBatches(parsed.data.items);
    }).catch(() => {});
    listSchools("").then(({ result }) => {
      const items = (result as { items?: Array<{ id: string; nama: string }> } | undefined)?.items;
      if (Array.isArray(items)) setSchoolOptions(items.slice(0, 50));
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
      if (error) { setStatus(`Gagal: ${error}`); toast("alert", `Gagal: ${error}`); return; }
      const r = result as { inspection_id?: string; id?: string };
      setStatus(`Inspeksi tercatat: ${r.inspection_id || r.id || "ok"}`);
      toast("ok", "Sidak tercatat.");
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
        <ToastViewport />
        <PageHeader title="Verifikasi & sidak" subtitle="A01 Sidak · A02 Jejak audit hash-chain" />
        <NotificationPanel />

        <section className="card">
          <h2>A01 — Sidak</h2>
          <div className="field-stack">
            <Field label="Sekolah" htmlFor="adm-school" hint="Pilih dari daftar — tanpa mengetik ID.">
              <input id="adm-school" list="adm-school-list" value={schoolId} onChange={(e) => setSchoolId(e.target.value)} placeholder="Ketik nama lalu pilih" style={{ minHeight: 48, width: "100%", boxSizing: "border-box" }} />
              <datalist id="adm-school-list">
                {[...new Map([...batchSchools, ...schoolOptions].map((s) => [s.id, s])).values()].map((s) => (
                  <option key={s.id} value={s.id}>{s.nama}</option>
                ))}
              </datalist>
            </Field>
            <Field label="Strata" htmlFor="adm-strata" hint="Dasar, menengah, atau atas.">
              <select id="adm-strata" value={strata} onChange={(e) => setStrata(e.target.value)} style={{ minHeight: 48, width: "100%", boxSizing: "border-box" }}>
                <option>dasar</option><option>menengah</option><option>atas</option>
              </select>
            </Field>
            <TextField id="adm-checklist" label="Checklist (koma, maks 8)" value={checklist} onChange={(e) => setChecklist(e.target.value)} placeholder="cuci tangan, suhu, …" />
          </div>
          {checklist.trim() && (() => {
            const tags = checklist.split(",").map((s) => s.trim()).filter(Boolean);
            return <p className="hint">{tags.length}/{Math.max(0, 8)} item — {tags.join(", ")}</p>;
          })()}
          <button className="btn primary" onClick={() => void doInspection()} disabled={spinner}>Catat sidak</button>
        </section>

        <section className="card">
          <h2>A02 — Jejak audit hash-chain</h2>
          <div className="field-stack">
            <Field label="Batch" htmlFor="adm-batch">
              <select id="adm-batch" value={batchId} onChange={(e) => setBatchId(e.target.value)} style={{ minHeight: 48, width: "100%", boxSizing: "border-box" }}>
                <option value="">— pilih —</option>
                {batches.map((b) => <option key={b.batch_id} value={b.batch_id}>{b.batch_id} · {b.school_id}</option>)}
              </select>
            </Field>
          </div>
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

        <section className="card">
          <h2>Antrian kerja (jobs)</h2>
          <p className="hint">Daftar & enqueue job async. Admin-only.</p>
          <label className="field"><span>Kind</span><input type="text" value={jobKind} onChange={(e) => setJobKind(e.target.value)} /></label>
          <button className="btn" onClick={() => void doEnqueueJob()}>Enqueue job</button>{" "}
          <button className="btn" onClick={() => void doListJobs()}>Muat daftar</button>
          <label className="field"><span>Job ID</span><input type="text" value={jobId} onChange={(e) => setJobId(e.target.value)} placeholder="job id" /></label>
          <button className="btn" onClick={() => void doGetJob()}>Detail job</button>{" "}
          <button className="btn" onClick={() => void doJobEvents()}>Ikuti SSE job</button>
          {jobEvents.length > 0 && <ul>{jobEvents.map((e, i) => <li key={i} className="mono">{e.slice(0, 200)}</li>)}</ul>}
          <AdminTable>
            <thead><tr><th>Job</th><th>Kind</th><th>Status</th></tr></thead>
            <tbody>{jobs.map((j, i) => <tr key={i}><td>{String(j.job_id ?? "")}</td><td>{String(j.kind ?? "")}</td><td>{String(j.status ?? "")}</td></tr>)}</tbody>
          </AdminTable>
          <h2>Outbox</h2>
          <button className="btn" onClick={() => void doListOutbox()}>Muat outbox</button>
          <AdminTable>
            <thead><tr><th>Key</th><th>Status</th></tr></thead>
            <tbody>{outbox.map((o, i) => <tr key={i}><td>{String(o.idempotency_key ?? "")}</td><td>{String(o.status ?? "")}</td></tr>)}</tbody>
          </AdminTable>
        </section>

        <section className="card">
          <h2>Platform (metrics · cache · router)</h2>
          <button className="btn" onClick={() => void doMetrics()}>Muat metrics</button>{" "}
          <button className="btn" onClick={() => void doInvalidate()}>Bersihkan cache</button>
          {metrics && <p className="mono">{metrics.slice(0, 400)}</p>}
          <label className="field"><span>Pertanyaan untuk router</span><input type="text" value={routerQ} onChange={(e) => setRouterQ(e.target.value)} placeholder="simple atau complex?" /></label>
          <button className="btn" onClick={() => void doClassify()}>Klasifikasi router</button>
          {routerOut && <p className="mono">{routerOut}</p>}
        </section>

        <section className="card">
          <h2>Triase batch</h2>
          <p className="hint">Pakai batch yang dipilih di A02 di atas.</p>
          <button className="btn" onClick={() => void doTriage()}>Muat triase</button>
          {triageOut && <p className="mono">{triageOut}</p>}
          <h2>Panel O01</h2>
          <button className="btn" onClick={() => void doPanel()}>Muat panel O01</button>
          {panelOut && <p className="mono">{panelOut}</p>}
          <h2>Prediksi waste (eksperimen)</h2>
          <label className="field"><span>History (JSON array)</span><input type="text" value={predHist} onChange={(e) => setPredHist(e.target.value)} placeholder='[{"q4":30}]' /></label>
          <button className="btn" onClick={() => void doPredict()}>Prediksi</button>
          {predOut && <p className="mono">{predOut}</p>}
        </section>

        <section className="card">
          <h2>SPPG</h2>
          <button className="btn" onClick={() => void doListSppg()}>Muat SPPG</button>
          {sppgList.map((s, i) => <p key={i} className="hint">{String(s.nama ?? "")} · {String(s.kapasitas_per_hari ?? "")}/hari</p>)}
          <label className="field"><span>Nama</span><input type="text" value={sppgForm.nama} onChange={(e) => setSppgForm({ ...sppgForm, nama: e.target.value })} /></label>
          <label className="field"><span>Alamat</span><input type="text" value={sppgForm.alamat} onChange={(e) => setSppgForm({ ...sppgForm, alamat: e.target.value })} /></label>
          <label className="field"><span>Kapasitas/hari</span><input type="number" value={sppgForm.kapasitas_per_hari} onChange={(e) => setSppgForm({ ...sppgForm, kapasitas_per_hari: Number(e.target.value) })} /></label>
          <button className="btn primary" onClick={() => void doCreateSppg()}>Tambah SPPG</button>
        </section>

        <section className="card">
          <h2>Lokasi</h2>
          <label className="field"><span>Kind</span>
            <select value={locKind} onChange={(e) => setLocKind(e.target.value)}><option>sekolah</option><option>sppg</option><option>supplier</option></select>
          </label>
          <button className="btn" onClick={() => void doListLocs()}>Muat lokasi</button>
          {locs.map((l, i) => <p key={i} className="hint">{String(l.ref_id ?? l.id ?? "")} · {String(l.lat ?? "")},{String(l.lon ?? "")}</p>)}
          <label className="field"><span>Ref ID</span><input type="text" value={locForm.ref_id} onChange={(e) => setLocForm({ ...locForm, ref_id: e.target.value })} /></label>
          <label className="field"><span>Lat</span><input type="number" step="any" value={locForm.lat} onChange={(e) => setLocForm({ ...locForm, lat: e.target.value })} /></label>
          <label className="field"><span>Lon</span><input type="number" step="any" value={locForm.lon} onChange={(e) => setLocForm({ ...locForm, lon: e.target.value })} /></label>
          <button className="btn primary" onClick={() => void doPutLoc()}>Simpan lokasi</button>
        </section>

        <section className="card">
          <h2>Tanya & ingest korpus (RAG)</h2>
          <label className="field"><span>Pertanyaan</span><input type="text" value={ragQ} onChange={(e) => setRagQ(e.target.value)} placeholder="isi pertanyaan SOP" /></label>
          <button className="btn" onClick={() => void doRag()}>Tanya RAG</button>
          <label className="field"><span>Judul dokumen</span><input type="text" value={ingestForm.doc_title} onChange={(e) => setIngestForm({ ...ingestForm, doc_title: e.target.value })} /></label>
          <label className="field"><span>Isi dokumen</span><textarea value={ingestForm.content} onChange={(e) => setIngestForm({ ...ingestForm, content: e.target.value })} rows={3} /></label>
          <button className="btn primary" onClick={() => void doIngest()}>Ingest dokumen</button>
          {ragOut && <p className="mono">{ragOut}</p>}
        </section>

        {status && <p className="hint" role="status">{status}</p>}
        <Suspense fallback={<p className="hint">Memuat galeri segmen…</p>}>
          <SegmentGallery />
        </Suspense>
      </main>
    </>
  );
}
