import { useEffect, useRef, useState } from "react";
import { LangSwitch, t } from "./i18n.js";
import { AppFooter, Clock } from "./shell.js";
import { enqueue, listPending } from "./db.js";
import {
  transition, putWaste, listBatches,
  createPantangan, verifyOnboarding, listSignals, createSignal,
} from "./api.js";
import { BatchListSchema, WasteSchema, type Batch, type Waste } from "@shared/schemas";
import { BatchIdSchema, WasteFormSchema, KategoriPantanganSchema } from "@shared/forms";
import { useConnectivity } from "@shared/networking/useConnectivity";
import { ConnectivityBanner } from "@shared/networking/ConnectivityBanner";
import { guardedSubmit, stableIdem, resetIdem, saveDraft, loadDraft, clearDraft, isSessionExpired, touchSession } from "@shared/flowGuard";

type Tab = "terima" | "hitung" | "antrean" | "pantangan" | "onboard";

const EMPTY_WASTE = { Q1: "", Q2: "", Q3: "", Q4: "" };

export default function App() {
  const [tab, setTab] = useState<Tab>("terima");
  const [batchId, setBatchId] = useState("");
  const [batches, setBatches] = useState<Batch[]>([]);
  const [waste, setWaste] = useState(EMPTY_WASTE);
  const [jumlah, setJumlah] = useState("");
  const [status, setStatus] = useState("");
  const [spinner, setSpinner] = useState(false);
  const [queue, setQueue] = useState<Array<{ id: number; type?: string; batchId?: string; created_at?: string }>>([]);
  const [signals, setSignals] = useState<Array<{ signal_id?: string; source?: string; text?: string; created_at?: string }>>([]);

  const [siswaRef, setSiswaRef] = useState("");
  const [kategori, setKategori] = useState("non-halal");

  const [schoolId, setSchoolId] = useState("");
  const [slots, setSlots] = useState([false, false, false, false]);
  const [verifyResult, setVerifyResult] = useState<{ verified?: boolean; missing?: string[] } | null>(null);
  const draftIdemRef = useRef<string | null>(null);
  const wasteIdemRef = useRef<string | null>(null);

  const { online } = useConnectivity("/v1/health");

  useEffect(() => {
    listBatches().then(({ result }) => {
      const parsed = BatchListSchema.safeParse(result ?? {});
      if (parsed.success) setBatches(parsed.data.items);
    }).catch(() => {});
    listPending().then((rows) => setQueue(rows as typeof queue)).catch(() => {});
    // P1: restore draft waste/jumlah agar progres tidak hilang saat navigasi
    const draft = loadDraft<{ waste?: typeof EMPTY_WASTE; jumlah?: string; batchId?: string }>("mealqc.sekolah.draft");
    if (draft?.waste) setWaste(draft.waste);
    if (draft?.jumlah) setJumlah(draft.jumlah);
    if (draft?.batchId) setBatchId(draft.batchId);
    touchSession();
  }, []);

  useEffect(() => { saveDraft("mealqc.sekolah.draft", { waste, jumlah, batchId }); }, [waste, jumlah, batchId]);

  useEffect(() => {
    if (batchId) listSignals(batchId).then(({ result }) => {
      const r = result as { items?: Array<{ signal_id?: string; source?: string; text?: string; created_at?: string }> } | undefined;
      if (r && Array.isArray(r.items)) setSignals(r.items);
    }).catch(() => {});
  }, [batchId]);

  async function doTransition(to: string) {
    const parsedBatch = BatchIdSchema.safeParse(batchId);
    if (!parsedBatch.success) { setStatus(parsedBatch.error.issues[0]?.message ?? "Pilih batch dulu."); return; }
    const idem = stableIdem(draftIdemRef);
    return guardedSubmit(spinner, setSpinner, async () => {
      try {
        const { result, error } = await transition(parsedBatch.data, to, jumlah ? Number(jumlah) : null, idem);
        if (error) throw new Error(error);
        setStatus(`Status: ${(result as { status?: string })?.status} ✓`);
        await enqueue({ type: "transition", batchId: parsedBatch.data, to, idem }).catch(() => {});
        resetIdem(draftIdemRef);
        clearDraft("mealqc.sekolah.draft");
      } catch (e) {
        setStatus(`Gagal: ${(e as Error).message} — antrean lokal.`);
        await enqueue({ type: "transition", batchId: parsedBatch.data, to, idem, error: (e as Error).message }).catch(() => {});
      }
    }, () => setStatus("Sedang mengirim… ditunggu dulu."));
  }

  async function doWaste() {
    const parsedBatch = BatchIdSchema.safeParse(batchId);
    if (!parsedBatch.success) { setStatus(parsedBatch.error.issues[0]?.message ?? "Pilih batch dulu."); return; }
    const wasteParsed = WasteFormSchema.safeParse(waste);
    if (!wasteParsed.success) { setStatus(wasteParsed.error.issues[0]?.message ?? "Isi Q1–Q4 dulu."); return; }
    const payload: Record<string, number> = {};
    for (const [k, v] of Object.entries(wasteParsed.data)) if (v !== null) payload[k] = v;
    if (!Object.keys(payload).length) { setStatus("Isi Q1–Q4 dulu."); return; }
    // Confirm dialog sebelum submit (audit hash-chain, angka tidak dapat diubah tanpa jejak)
    const summary = Object.entries(payload).map(([k, v]) => `${k}=${v}%`).join(" · ");
    if (!window.confirm(`Submit Sisa ${summary}?\nAngka tidak dapat diubah setelah submit (audit hash-chain).`)) return;
    const idem = stableIdem(wasteIdemRef);
    return guardedSubmit(spinner, setSpinner, async () => {
    try {
      const { result, error } = await putWaste(parsedBatch.data, payload);
      if (error) throw new Error(error);
      setStatus(`Sisa terisi ${(result as { kuadran_terisi?: number })?.kuadran_terisi}/4 kuadran ✓`);
      await enqueue({ type: "waste", batchId: parsedBatch.data, payload }).catch(() => {});
      resetIdem(wasteIdemRef);
      clearDraft("mealqc.sekolah.draft");
    } catch (e) { setStatus(`Gagal: ${(e as Error).message}`); }
    }, () => setStatus("Sedang mengirim… ditunggu dulu."));
  }

  async function doPantangan() {
    const refParsed = BatchIdSchema.safeParse(siswaRef.toUpperCase());
    if (!refParsed.success) { setStatus("ID siswa minimal 4 karakter (pseudonim saja)."); return; }
    const katParsed = KategoriPantanganSchema.safeParse(kategori);
    if (!katParsed.success) { setStatus("Kategori tidak valid."); return; }
    const idem = crypto.randomUUID?.() || `idem-${Date.now()}`;
    const { error } = await createPantangan(refParsed.data, katParsed.data);
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setStatus(`Pantangan ${refParsed.data} (${katParsed.data}) tercatat.`);
    await enqueue({ type: "pantangan", siswaRef: refParsed.data, kategori: katParsed.data, idem }).catch(() => {});
  }

  async function doVerify() {
    const { result, error } = await verifyOnboarding(schoolId, slots);
    if (error) { setStatus(`Gagal: ${error}`); return; }
    setVerifyResult(result as { verified?: boolean; missing?: string[] });
  }

  async function newSignal() {
    if (!batchId) return;
    const text = prompt("Catat sinyal baru:");
    if (!text) return;
    const { error } = await createSignal(batchId, "sekolah", text);
    if (error) { setStatus(`Gagal: ${error}`); return; }
    listSignals(batchId).then(({ result }) => {
      const r = result as { items?: Array<{ signal_id?: string; source?: string; text?: string; created_at?: string }> } | undefined;
      if (r && Array.isArray(r.items)) setSignals(r.items);
    });
  }

  return (
    <div className="phone">
      <div className="statusbar"><Clock compact /><span>79</span></div>
      <ConnectivityBanner online={online} />
      <div className="app-head">
        <div><strong>Link Sekolah</strong><br /><span className="hint">SDN 05 · tanpa install</span></div>
        <span className="chip">Antrean {queue.length}</span>
      </div>
      <nav style={{ display: "flex", gap: 4, padding: "8px 16px", borderBottom: "1px solid var(--border)", flexWrap: "wrap" }}>
        {([["terima", "Terima"], ["hitung", "Hitung"], ["antrean", "Antrean"], ["pantangan", "Pantangan"], ["onboard", "Daftar"]] as [Tab, string][]).map(([id, label]) => (
          <button key={id} className="btn" style={{ minHeight: 40, background: tab === id ? "var(--primary)" : "var(--card)", color: tab === id ? "var(--on-primary)" : "var(--fg)" }} onClick={() => setTab(id)}>{label}</button>
        ))}
      <Clock compact /><LangSwitch /></nav>
      <div className="phone-body">
        <label className="field">
          <span>Batch</span>
          <select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
            <option value="">— pilih batch —</option>
            {batches.map((b) => (
              <option key={b.batch_id} value={b.batch_id}>{b.batch_id} · {b.school_id} · {b.status}</option>
            ))}
          </select>
        </label>

        {tab === "terima" && (
          <>
            <h1>Terima ompreng</h1>
            <p className="hint">SC01: terima → hitung → balikin.</p>
            <label className="field"><span>Jumlah diterima</span><input type="number" value={jumlah} onChange={(e) => setJumlah(e.target.value)} /></label>
            <button className="btn primary" onClick={() => void doTransition("diterima")} disabled={spinner}>Terima (diterima)</button>
            <p><button className="btn warn" onClick={() => void doTransition("dibalikkan")} disabled={spinner}>Balikin</button></p>
          </>
        )}

        {tab === "hitung" && (
          <>
            <h1>Hitung sisa Q1–Q4</h1>
            <p className="hint">SC02: sisa per kuadran (%) — per sekolah atau per siswa (sekolah remote/bagus).</p>
            <div className="qgrid">
              {(Object.entries(waste) as [string, string][]).map(([k, v]) => (
                <label key={k} className="field"><span>{k} (%)</span><input type="number" min="0" max="100" value={v} onChange={(e) => setWaste({ ...waste, [k]: e.target.value })} /></label>
              ))}
            </div>
            <button className="btn primary" onClick={() => void doWaste()} disabled={spinner}>Simpan sisa</button>
          </>
        )}

        {tab === "antrean" && (
          <>
            <h1>Antrean offline</h1>
            <div className="offline" role="status">
              <span>Sinyal lemah · <strong>{queue.length} bukti</strong> menunggu sinkron</span>
              <button className="btn" onClick={() => void listPending().then((rows) => setQueue(rows as typeof queue))}>Sinkron</button>
            </div>
            {signals.map((s, i) => (
              <article key={s.signal_id ?? i} className="signal">
                <span className="badge info">{s.source}</span>
                <p>{s.text}</p>
                <p className="hint">{s.created_at}</p>
              </article>
            ))}
            <button className="btn primary" onClick={() => void newSignal()}>Catat sinyal baru</button>
          </>
        )}

        {tab === "pantangan" && (
          <>
            <h1>Pantangan siswa (SC05)</h1>
            <p className="hint">Pseudonim siswa (A–Z0–9, 4–6) + kategori. Tanpa nama asli (P4).</p>
            <label className="field"><span>Siswa</span><input type="text" placeholder="AB12" value={siswaRef} onChange={(e) => setSiswaRef(e.target.value)} /></label>
            <label className="field"><span>Kategori</span>
              <select value={kategori} onChange={(e) => setKategori(e.target.value)}>
                <option>non-halal</option><option>halal + vegan</option><option>alergi</option>
              </select>
            </label>
            <button className="btn primary" onClick={() => void doPantangan()}>Simpan pantangan</button>
          </>
        )}

        {tab === "onboard" && (
          <>
            <h1>Daftar sekolah (SC06)</h1>
            <label className="field"><span>ID sekolah</span><input type="text" value={schoolId} onChange={(e) => setSchoolId(e.target.value)} /></label>
            {["Bangunan", "Depan sekolah", "Kantin", "Operator MBG"].map((l, i) => (
              <label key={l} className="field"><input type="checkbox" checked={slots[i]} onChange={() => setSlots(slots.map((s, j) => (j === i ? !s : s)))} /> {l}</label>
            ))}
            <button className="btn primary" onClick={() => void doVerify()}>Verifikasi foto</button>
            {verifyResult && <p className="hint">{verifyResult.verified ? "Terverifikasi ✓" : `Kurang: ${verifyResult.missing?.join(", ")}`}</p>}
          </>
        )}

        {status && <p className="hint" role="status">{status}</p>}
        <p className="hint">Bukti masuk antrean; aman saat sinyal buruk.</p>
      </div>
      <AppFooter />
    </div>
  );
}
