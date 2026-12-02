// AI & korpus: sisa ompreng Q1–Q4 (hero), triase, eval RAG, router, prediksi,
// tanya & ingest korpus. Semua keluaran advisory — gate/needs_review selalu tampil.
import { useState } from "react";
import { askRag, classifyRouter, getPanelO01, getTriage, ingestCopilot, predictWaste, runEval } from "../api";
import { Empty, Feedback, Tag, useAction } from "../lib/action";

type Card01 = {
  kuadran?: string;
  sisa_pct?: number | null;
  status?: string;
  label?: string;
  confidence?: number | null;
  needs_review?: boolean;
  verifikasi?: string;
};

export function Ai({ batchId }: { batchId: string }) {
  const panel = useAction();
  const [cards, setCards] = useState<Card01[] | null>(null);

  const triage = useAction();
  const [triageData, setTriageData] = useState<{ category?: string | null; confidence?: number | null; evidence?: string[]; gate?: string; note?: string } | null>(null);

  const ev = useAction();
  const [evalRes, setEvalRes] = useState<{ recall_at5?: number; mrr?: number; faithfulness?: number; release_gate?: string } | null>(null);

  const router = useAction();
  const [routerQ, setRouterQ] = useState("");
  const [routerOut, setRouterOut] = useState<{ kind?: string; model?: string; registered?: boolean } | null>(null);

  const pred = useAction();
  const [predHist, setPredHist] = useState('[{"q4":30}]');
  const [predOut, setPredOut] = useState<Record<string, unknown> | null>(null);

  const rag = useAction();
  const [ragQ, setRagQ] = useState("");
  const [ragOut, setRagOut] = useState<{ status?: string; answer?: string; citations?: Array<{ doc_title_readable?: string; doc_title?: string; page?: number; quote?: string }>; gate?: string; confidence?: number } | null>(null);

  const ingest = useAction();
  const [doc, setDoc] = useState({ doc_title: "", content: "" });
  const [ingestOut, setIngestOut] = useState<string>("");

  const needBatch = !batchId;

  async function loadPanel() {
    if (needBatch) { panel.setState({ kind: "err", msg: "Batch belum dipilih.", next: "Pilih batch di bilah atas" }); return; }
    await panel.run(async () => {
      const r = await getPanelO01(batchId);
      if (!r.error) setCards(((r.result as { cards?: Card01[] })?.cards ?? []));
      return r;
    }, "Panel sisa dimuat.");
  }

  async function loadTriage() {
    if (needBatch) { triage.setState({ kind: "err", msg: "Batch belum dipilih.", next: "Pilih batch di bilah atas" }); return; }
    await triage.run(async () => {
      const r = await getTriage(batchId);
      if (!r.error) setTriageData(r.result as typeof triageData);
      return r;
    });
  }

  async function doEval() {
    await ev.run(async () => {
      const rows = [
        { expected: ["a", "b"], retrieved: ["x", "a", "b"], claims: [true, true] },
        { expected: ["c"], retrieved: ["x", "y"], claims: [false] },
      ];
      const r = await runEval(rows, 0.8);
      if (!r.error) setEvalRes(r.result as typeof evalRes);
      return r;
    }, "Eval selesai.");
  }

  async function doRouter() {
    await router.run(async () => {
      const r = await classifyRouter(routerQ);
      if (!r.error) setRouterOut(r.result as typeof routerOut);
      return r;
    });
  }

  async function doPredict() {
    let history: unknown[] = [];
    if (predHist.trim()) {
      try {
        const parsed = JSON.parse(predHist);
        if (!Array.isArray(parsed)) throw new Error("bukan array");
        history = parsed;
      } catch {
        pred.setState({ kind: "err", msg: "History harus berupa array JSON.", next: 'Contoh: [{"q4":30}]' });
        return;
      }
    }
    await pred.run(async () => {
      const r = await predictWaste(history);
      if (!r.error) setPredOut((r.result ?? null) as Record<string, unknown> | null);
      return r;
    }, "Prediksi dihitung.");
  }

  async function doRag() {
    await rag.run(async () => {
      const r = await askRag(ragQ);
      if (!r.error) setRagOut(r.result as typeof ragOut);
      return r;
    });
  }

  async function doIngest() {
    await ingest.run(async () => {
      const r = await ingestCopilot({ doc_title: doc.doc_title, content: doc.content });
      if (!r.error) {
        const res = r.result as { doc_id?: string; chunks?: number; id?: string } | undefined;
        setIngestOut(`Dokumen tersimpan: ${res?.doc_id ?? res?.id ?? "ok"}${res?.chunks ? ` · ${res.chunks} potongan` : ""}`);
      }
      return r;
    }, "Dokumen masuk korpus.");
  }

  return (
    <div className="grid grid-2">
      <section className="card" style={{ marginBottom: 0 }}>
        <div className="row">
          <h2 style={{ margin: 0 }}>Sisa ompreng Q1–Q4</h2>
          <button className="btn" style={{ marginLeft: "auto" }} onClick={() => void loadPanel()}>Muat panel</button>
        </div>
        <p className="hint" style={{ marginTop: 4 }}>Observasi per kuadran — bukan kesimpulan selera. Gate ditentukan backend.</p>
        <Feedback state={panel.state} />
        {!cards && <Empty>{needBatch ? "Pilih batch di bilah atas." : "Tekan “Muat panel” untuk membaca sisa per kuadran."}</Empty>}
        {cards && cards.length === 0 && <Empty>Belum ada catatan sisa untuk batch ini.</Empty>}
        {cards && cards.length > 0 && (
          <div className="bento-grid">
            {cards.map((c) => (
              <div key={c.kuadran} className="card" style={{ marginBottom: 0, background: "var(--elevated)" }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <strong>{c.kuadran}</strong>
                  <Tag tone={c.needs_review ? "warn" : c.sisa_pct == null ? "queued" : "ok"}>{c.label ?? c.status ?? "—"}</Tag>
                </div>
                <div className="kpi-num" style={{ marginTop: 6 }}>{c.sisa_pct == null ? "—" : `${c.sisa_pct}%`}</div>
                <div className="hint" style={{ margin: 0 }}>
                  keyakinan {c.confidence == null ? "belum ada" : c.confidence.toFixed(2)} · {c.verifikasi ?? "belum_diverifikasi"}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card" style={{ marginBottom: 0 }}>
        <div className="row">
          <h2 style={{ margin: 0 }}>Triase batch</h2>
          <button className="btn" style={{ marginLeft: "auto" }} onClick={() => void loadTriage()}>Muat triase</button>
        </div>
        <p className="hint" style={{ marginTop: 4 }}>Saran kategori dari QC — advisory, bukan vonis.</p>
        <Feedback state={triage.state} />
        {!triageData && <Empty>{needBatch ? "Pilih batch di bilah atas." : "Belum dimuat."}</Empty>}
        {triageData && (
          <div className="stack">
            <div className="row">
              <Tag tone={triageData.gate === "auto" ? "ok" : "warn"}>{triageData.gate ?? "needs_review"}</Tag>
              <span>Kategori: <strong>{triageData.category ?? "belum ada"}</strong></span>
              <span className="hint" style={{ margin: 0 }}>keyakinan {triageData.confidence == null ? "—" : triageData.confidence.toFixed(2)}</span>
            </div>
            {triageData.note && <p className="hint" style={{ margin: 0 }}>{triageData.note}</p>}
            {triageData.evidence?.length ? (
              <ul style={{ margin: 0, paddingLeft: 18 }}>{triageData.evidence.map((e, i) => <li key={i} className="hint">{e}</li>)}</ul>
            ) : <p className="hint" style={{ margin: 0 }}>Tanpa bukti — perlu ditinjau manual.</p>}
          </div>
        )}
      </section>

      <section className="card" style={{ marginBottom: 0 }}>
        <div className="row">
          <h2 style={{ margin: 0 }}>Eval RAG (F10)</h2>
          <button className="btn" style={{ marginLeft: "auto" }} onClick={() => void doEval()} disabled={ev.busy}>Jalankan eval</button>
        </div>
        <Feedback state={ev.state} />
        {!evalRes && <Empty>Belum dijalankan.</Empty>}
        {evalRes && (
          <>
            <div className="kpi-strip" style={{ marginTop: 8 }}>
              <div className="card" style={{ marginBottom: 0 }}><div className="hint">recall@5</div><div className="kpi-num">{evalRes.recall_at5?.toFixed(2) ?? "—"}</div></div>
              <div className="card" style={{ marginBottom: 0 }}><div className="hint">MRR</div><div className="kpi-num">{evalRes.mrr?.toFixed(2) ?? "—"}</div></div>
              <div className="card" style={{ marginBottom: 0 }}><div className="hint">faithfulness</div><div className="kpi-num">{evalRes.faithfulness?.toFixed(2) ?? "—"}</div></div>
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <span className="hint" style={{ margin: 0 }}>Gerbang rilis:</span>
              <Tag tone={evalRes.release_gate === "BLOCKED" ? "alert" : "ok"}>{evalRes.release_gate ?? "—"}</Tag>
            </div>
          </>
        )}
      </section>

      <section className="card" style={{ marginBottom: 0 }}>
        <h2>Router NL</h2>
        <label className="field" htmlFor="ai-router">
          <span>Pertanyaan</span>
          <input id="ai-router" value={routerQ} onChange={(e) => setRouterQ(e.target.value)} placeholder="mis. berapa sisa ompreng batch ini?" />
        </label>
        <button className="btn" onClick={() => void doRouter()} disabled={router.busy}>Klasifikasi</button>
        <Feedback state={router.state} />
        {routerOut && (
          <div className="row" style={{ marginTop: 10 }}>
            <Tag tone={routerOut.registered ? "ok" : "warn"}>{routerOut.kind ?? "—"}</Tag>
            <span className="hint" style={{ margin: 0 }}>model {routerOut.model ?? "—"} · {routerOut.registered ? "terdaftar" : "belum terdaftar"}</span>
          </div>
        )}
      </section>

      <section className="card" style={{ marginBottom: 0 }}>
        <h2>Prediksi waste</h2>
        <label className="field" htmlFor="ai-pred">
          <span>History (array JSON)</span>
          <textarea id="ai-pred" rows={3} value={predHist} onChange={(e) => setPredHist(e.target.value)} />
        </label>
        <button className="btn" onClick={() => void doPredict()} disabled={pred.busy}>Prediksi</button>
        <Feedback state={pred.state} />
        {predOut && (
          <p className="hint mono" style={{ marginTop: 10 }}>
            prediksi {String(predOut.predicted_porsi ?? predOut.prediksi ?? "—")} porsi · keyakinan {String(predOut.confidence ?? "—")} · {String(predOut.alasan_prediksi_null ?? predOut.provenance ?? "—")}
          </p>
        )}
      </section>

      <section className="card" style={{ marginBottom: 0 }}>
        <h2>Tanya korpus (SOP & halal)</h2>
        <label className="field" htmlFor="ai-rag">
          <span>Pertanyaan</span>
          <input id="ai-rag" value={ragQ} onChange={(e) => setRagQ(e.target.value)} placeholder="mis. batas suhu chiller?" />
        </label>
        <button className="btn" onClick={() => void doRag()} disabled={rag.busy}>Tanya</button>
        <Feedback state={rag.state} />
        {ragOut?.answer && (
          <div className="stack" style={{ marginTop: 10 }}>
            <p style={{ margin: 0 }}>{ragOut.answer}</p>
            <div className="row">
              <Tag tone={ragOut.gate === "auto" ? "ok" : "warn"}>{ragOut.gate ?? "needs_review"}</Tag>
              <span className="hint" style={{ margin: 0 }}>
                {ragOut.status === "no_evidence" ? "tidak ada bukti" : `keyakinan ${ragOut.confidence == null ? "—" : ragOut.confidence.toFixed(2)}`} · {ragOut.citations?.length ?? 0} sitasi
              </span>
            </div>
            {(ragOut.citations?.length ?? 0) > 0 && (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {ragOut.citations?.map((c, i) => (
                  <li key={i} className="hint">
                    <strong>{c.doc_title_readable ?? c.doc_title ?? "dokumen"}</strong>
                    {c.page != null && ` · hal. ${c.page}`}
                    {c.quote && <div className="mono" style={{ fontSize: 11.5 }}>{c.quote.slice(0, 160)}…</div>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <h3>Ingest dokumen</h3>
        <label className="field" htmlFor="ai-doc-title">
          <span>Judul</span>
          <input id="ai-doc-title" value={doc.doc_title} onChange={(e) => setDoc({ ...doc, doc_title: e.target.value })} placeholder="SOP penyimpanan chiller" />
        </label>
        <label className="field" htmlFor="ai-doc-body">
          <span>Isi</span>
          <textarea id="ai-doc-body" rows={3} value={doc.content} onChange={(e) => setDoc({ ...doc, content: e.target.value })} />
        </label>
        <button className="btn" onClick={() => void doIngest()} disabled={ingest.busy}>Ingest</button>
        <Feedback state={ingest.state} />
        {ingestOut && <p className="hint">{ingestOut}</p>}
      </section>
    </div>
  );
}
