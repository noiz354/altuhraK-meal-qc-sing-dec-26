import { useEffect, useState } from "react";

export interface ColdchainPanel {
  diperbarui_pada?: string;
  ambang_status?: string;
  eskalasi_status?: string;
  ringkasan?: string;
  normal: Array<{ unit: { nama?: string; sensor_id: string }; pembacaan_terakhir?: string }>;
  perlu_respons: Array<{
    incident_id: string; severity?: string; alasan_prioritas?: string;
    penerima_saat_ini?: string; eskalasi_label?: string; pengakuan?: string;
    unit: { nama?: string; sensor_id: string };
  }>;
  tanpa_data: Array<{ unit: { nama?: string; sensor_id: string }; senyap_menit?: number }>;
  sedang_ditangani: unknown[];
  incidents?: Array<{ incident_id: string; severity?: string; status?: string; suhu?: number; lokasi?: string }>;
  suhu?: number | null;
  sumber?: string;
}

const API_KEY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token";
const headers = () => ({ "X-Api-Key": API_KEY });

type BatchList = { items?: Array<{ batch_id: string; school_id?: string; status?: string; porsi?: number }> };
type SettingsMap = Record<string, Record<string, number>>;
type Waste = { Q1?: number; Q2?: number; Q3?: number; Q4?: number; total_persen?: number } | null;
type Signal = { signal_id?: string; id?: string; source?: string; text?: string; urgency?: string; created_at?: string };
type MenuPlan = {
  batch_id: string; options: Array<{ nama: string; alasan: string; sisa_rata7h?: number | null; biaya_per_porsi?: number | null; kalori_kkal?: number | null; protein_g?: number | null }>;
  confidence: number; evidence: string[]; model: string; prompt_version: string; gate: string;
  akg_source: string; open_questions: string[]; horizon_days?: number; include_foodbank?: boolean; basis?: string;
  sisa_rata7h?: { Q1?: number | null; Q2?: number | null; Q3?: number | null; Q4?: number | null; n_batches?: number };
  signals_count?: number; _fetchError?: string;
};

export function useBatchList(): { data: BatchList | null; loading: boolean; error: string | null } {
  const [data, setData] = useState<BatchList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/v1/batches", { headers: headers() })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<BatchList>;
      })
      .then((j) => { if (alive) { setData(j); setLoading(false); } })
      .catch((e: Error) => { if (alive) { setError(e.message); setLoading(false); } });
    return () => { alive = false; };
  }, []);
  return { data, loading, error };
}

export function useSettings(): {
  settings: SettingsMap; loading: boolean; error: string | null; refresh: () => void;
  saveSetting: (key: string, value: Record<string, number>) => Promise<void>;
} {
  const [settings, setSettings] = useState<SettingsMap>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const refresh = () => {
    setLoading(true); setError(null);
    fetch("/v1/settings", { headers: headers() })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<{ settings?: SettingsMap }>;
      })
      .then((j) => { setSettings(j.settings || {}); setLoading(false); })
      .catch((e: Error) => { setError(e.message); setLoading(false); });
  };
  useEffect(refresh, []);
  const saveSetting = async (key: string, value: Record<string, number>) => {
    const r = await fetch(`/v1/settings/${key}`, {
      method: "PUT", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(value),
    });
    if (r.status === 403) throw new Error("403");
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    setSettings((s) => ({ ...s, [key]: value }));
  };
  return { settings, loading, error, saveSetting, refresh };
}

export function useWaste(batchId: string | null): { waste: Waste; loading: boolean; error: string | null } {
  const [waste, setWaste] = useState<Waste>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!batchId) { setWaste(null); setLoading(false); setError(null); return; }
    let alive = true;
    setLoading(true); setError(null);
    fetch(`/v1/batches/${batchId}/waste`, { headers: headers() })
      .then((r) => (r.ok ? r.json() as Promise<{ Q1?: number; Q2?: number; Q3?: number; Q4?: number; total_persen?: number }> : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => { if (alive) { setWaste(j); setLoading(false); } })
      .catch((e: Error) => { if (alive) { setWaste(null); setError(e.message); setLoading(false); } });
    return () => { alive = false; };
  }, [batchId]);
  return { waste, loading, error };
}

export function useSignals(batchId: string | null): { items: Signal[]; loading: boolean; error: string | null } {
  const [items, setItems] = useState<Signal[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!batchId) { setItems([]); setLoading(false); setError(null); return; }
    let alive = true;
    setLoading(true); setError(null);
    fetch(`/v1/batches/${batchId}/signals`, { headers: headers() })
      .then((r) => (r.ok ? r.json() as Promise<{ items?: Signal[] }> : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => { if (alive) { setItems(j.items || []); setLoading(false); } })
      .catch((e: Error) => { if (alive) { setItems([]); setError(e.message); setLoading(false); } });
    return () => { alive = false; };
  }, [batchId]);
  return { items, loading, error };
}

export function useMenuPlan(batchId: string | null, opts: { horizon_days?: number; include_foodbank?: boolean } = {}): { data: MenuPlan | null; loading: boolean; error: string | null } {
  const horizon_days = opts.horizon_days ?? 10;
  const include_foodbank = opts.include_foodbank ?? false;
  const [data, setData] = useState<MenuPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!batchId) { setData(null); setLoading(false); setError(null); return; }
    let alive = true;
    setLoading(true); setError(null);
    fetch(`/v1/batches/${batchId}/menu-plan`, {
      method: "POST", headers: { ...headers(), "Content-Type": "application/json" },
      body: JSON.stringify({ horizon_days, include_foodbank }),
    })
      .then((r) => (r.ok ? r.json() as Promise<MenuPlan> : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => { if (alive) { setData(j); setLoading(false); } })
      .catch((e: Error) => {
        if (!alive) return;
        setData({ batch_id: batchId, options: [], confidence: 0, evidence: [], gate: "needs_review",
          model: "plan-v1", prompt_version: "menu-v1", akg_source: "unverified", open_questions: ["D4"], _fetchError: e.message });
        setError(e.message); setLoading(false);
      });
    return () => { alive = false; };
  }, [batchId, horizon_days, include_foodbank]);
  return { data, loading, error };
}

export async function followUpSignal(batchId: string, signalId: string, opts: { oleh?: string; tindakan?: string } = {}): Promise<unknown> {
  const r = await fetch(`/v1/batches/${batchId}/signals/${signalId}/follow-up`, {
    method: "POST", headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify({ oleh: opts.oleh ?? "owner", tindakan: opts.tindakan ?? "" }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function redistribute(batchId: string, opts: { jumlah_porsi: number; penerima: string; verifikasi_suhu: boolean; idempotency_key?: string }): Promise<unknown> {
  const h: Record<string, string> = { ...headers(), "Content-Type": "application/json" };
  if (opts.idempotency_key) h["Idempotency-Key"] = opts.idempotency_key;
  const r = await fetch(`/v1/batches/${batchId}/redistribute`, {
    method: "POST", headers: h,
    body: JSON.stringify({ jumlah_porsi: opts.jumlah_porsi, penerima: opts.penerima, verifikasi_suhu: opts.verifikasi_suhu }),
  });
  if (!r.ok) {
    let detail = `HTTP ${r.status}`;
    try { const j = await r.json() as { detail?: string }; detail = j.detail || detail; } catch { /* abaikan */ }
    throw new Error(detail);
  }
  return r.json();
}

export async function createIncident(batchId: string, opts: { reported_by: string; symptoms: string[]; severity?: string }): Promise<unknown> {
  const r = await fetch(`/v1/batches/${batchId}/incidents`, {
    method: "POST", headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify({ reported_by: opts.reported_by, symptoms: opts.symptoms, severity: opts.severity ?? "critical" }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function askNl(question: string, batchId: string | null): Promise<{ jawaban: string }> {
  const r = await fetch("/v1/nl-to-sql", {
    method: "POST", headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify({ question, batch_id: batchId }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export type SupplierObservation = {
  status: "ok" | "insufficient_data";
  basis: "observasi";
  jumlah_evals: number;
  skor: number | null;
  confidence: number;
  fitur: { riwayat_pengiriman: number; komplain: number; harga?: { per_porsi: number; pasar: number } };
  model: { id: string; ndcg_at_5: number };
  pesan: string;
  variance_pct?: number;
  harga?: { prediksi: number | null; q10: number | null; q90: number | null; measured_error: number | null };
  alert?: { label: string; variance_pct: number; detail: string };
};

export async function fetchSupplierObservation(
  supplierId: string,
  opts: { harga_per_porsi?: number; harga_pasar?: number } = {},
): Promise<{ observasi: SupplierObservation; items: unknown[] }> {
  const qs = new URLSearchParams();
  if (opts.harga_per_porsi) qs.set("harga_per_porsi", String(opts.harga_per_porsi));
  if (opts.harga_pasar) qs.set("harga_pasar", String(opts.harga_pasar));
  const r = await fetch(`/v1/suppliers/${supplierId}/evals?${qs.toString()}`, { headers: headers() });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json() as Promise<{ observasi: SupplierObservation; items: unknown[] }>;
}

export function useColdchainPanel(): {
  data: ColdchainPanel | null; loading: boolean; error: string | null; refresh: () => void;
} {
  const [data, setData] = useState<ColdchainPanel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const refresh = () => {
    setLoading(true);
    setError(null);
    fetch("/v1/coldchain/panel", { headers: headers() })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<ColdchainPanel>;
      })
      .then((j) => { setData(j); setLoading(false); })
      .catch((e: Error) => { setData(null); setError(e.message); setLoading(false); });
  };
  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 15000);
    return () => clearInterval(id);
  }, []);
  return { data, loading, error, refresh };
}

export async function ackColdchainIncident(
  incidentId: string,
  opts: { acked_by?: string } = {},
): Promise<unknown> {
  const r = await fetch(`/v1/incidents/${incidentId}/ack`, {
    method: "POST",
    headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify({ acked_by: opts.acked_by ?? "owner" }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

// Gap wiring per persona: owner = pengelola batch/menu/rute/schedule/invoice/supplier/prediksi.
// Sekolah TIDAK mendapat invoice/menu/rute/batch-create (bukan kewenangan sekolah).
export async function createBatch(body: { sppg_id: string; school_id: string; tanggal: string; porsi: number }): Promise<unknown> {
  const r = await fetch("/v1/batches", { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function getBatch(batchId: string): Promise<unknown> {
  const r = await fetch(`/v1/batches/${batchId}`, { headers: headers() });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function getTriage(batchId: string): Promise<unknown> {
  const r = await fetch(`/v1/triage/${batchId}`, { headers: headers() });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function createWasteDecision(batchId: string, body: unknown): Promise<unknown> {
  const r = await fetch(`/v1/batches/${batchId}/waste-decisions`, { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function listWasteDecisions(batchId: string): Promise<unknown> {
  const r = await fetch(`/v1/batches/${batchId}/waste-decisions`, { headers: headers() });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function getWastePredictionAlias(batchId: string): Promise<unknown> {
  const r = await fetch(`/v1/batches/${batchId}/waste/prediction`, { headers: headers() });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function payInvoice(invoiceId: string): Promise<unknown> {
  const r = await fetch(`/v1/invoices/${invoiceId}/pay`, { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify({ invoice_id: invoiceId }) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function correctInvoice(invoiceId: string, body: unknown): Promise<unknown> {
  const r = await fetch(`/v1/invoices/${invoiceId}/koreksi`, { method: "PUT", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function createMenuPlans(body: unknown): Promise<unknown> {
  const r = await fetch("/v1/menu-plans", { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function getMenuPlan(planId: string): Promise<unknown> {
  const r = await fetch(`/v1/menu-plans/${planId}`, { headers: headers() });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function exportMenuPlan(planId: string): Promise<Blob> {
  const r = await fetch(`/v1/menu-plans/${planId}/export.csv`, { method: "POST", headers: headers() });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.blob();
}
export async function listSppg(): Promise<unknown> {
  const r = await fetch("/v1/sppg", { headers: headers() });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function createSppg(body: unknown): Promise<unknown> {
  const r = await fetch("/v1/sppg", { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function getRoute(sppgId: string): Promise<unknown> {
  const r = await fetch(`/v1/routes/${sppgId}`, { headers: headers() });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function putRoute(sppgId: string, body: unknown): Promise<unknown> {
  const r = await fetch(`/v1/routes/${sppgId}`, { method: "PUT", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function optimizeRoute(sppgId: string, body: unknown): Promise<unknown> {
  const r = await fetch(`/v1/routes/${sppgId}/optimize`, { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function putSchedule(sppgId: string, tanggal: string, body: unknown): Promise<unknown> {
  const r = await fetch(`/v1/schedules/${sppgId}/${tanggal}`, { method: "PUT", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function addSupplierEval(supplierId: string, body: unknown): Promise<unknown> {
  const r = await fetch(`/v1/suppliers/${supplierId}/evals`, { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function getWasteAggregation(params?: { school_id?: string; sppg_id?: string }): Promise<unknown> {
  const qs = new URLSearchParams();
  if (params?.school_id) qs.set("school_id", params.school_id);
  if (params?.sppg_id) qs.set("sppg_id", params.sppg_id);
  const r = await fetch(`/v1/stats/waste-aggregation${qs.toString() ? `?${qs.toString()}` : ""}`, { headers: headers() });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function getWasteAggregationChart(window?: number): Promise<Blob> {
  const r = await fetch(`/v1/stats/waste-aggregation/chart${window ? `?window=${window}` : ""}`, { headers: headers() });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.blob();
}
export async function listIncidentsGlobal(): Promise<unknown> {
  const r = await fetch("/v1/incidents", { headers: headers() });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function purgeLive(): Promise<unknown> {
  const r = await fetch("/v1/qc/live/purge", { method: "POST", headers: { ...headers(), "X-Role": "owner" } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function putLocation(kind: string, refId: string, body: unknown): Promise<unknown> {
  const r = await fetch(`/v1/locations/${kind}/${refId}`, { method: "PUT", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function getPanelO01(batchId?: string): Promise<unknown> {
  const r = await fetch(`/v1/panels/o01${batchId ? `?batch_id=${batchId}` : ""}`, { headers: headers() });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export async function predictWaste(history: unknown[]): Promise<unknown> {
  const r = await fetch("/v1/predictors/waste", { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify({ history }) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
// Dashboard Owner high-fidelity: audit per batch + agregat per sekolah (read-model SQL).
export interface AuditRow { seq: number; event: string; prev_hash: string; row_hash: string; created_at: string }
export interface AggRow {
  school_id: string; sppg_id: string; batches: number;
  avg_q1: number | null; avg_q2: number | null; avg_q3: number | null; avg_q4: number | null;
  avg_total_persen: number | null; total_porsi: number;
}
export function useBatchAudit(batchId: string | null): { rows: AuditRow[]; chainOk: boolean | null; loading: boolean; error: string | null } {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [chainOk, setChainOk] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!batchId) { setRows([]); setChainOk(null); setLoading(false); setError(null); return; }
    let alive = true;
    setLoading(true); setError(null);
    fetch(`/v1/batches/${batchId}/audit`, { headers: headers() })
      .then((r) => (r.ok ? r.json() as Promise<{ rows?: AuditRow[]; chain_ok?: boolean }> : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => { if (alive) { setRows(j.rows || []); setChainOk(j.chain_ok ?? null); setLoading(false); } })
      .catch((e: Error) => { if (alive) { setRows([]); setError(e.message); setLoading(false); } });
    return () => { alive = false; };
  }, [batchId]);
  return { rows, chainOk, loading, error };
}
export function useWasteAggregation(): { items: AggRow[]; loading: boolean; error: string | null } {
  const [items, setItems] = useState<AggRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/v1/stats/waste-aggregation?limit=100", { headers: headers() })
      .then((r) => (r.ok ? r.json() as Promise<{ items?: AggRow[] }> : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => { if (alive) { setItems(j.items || []); setLoading(false); } })
      .catch((e: Error) => { if (alive) { setItems([]); setError(e.message); setLoading(false); } });
    return () => { alive = false; };
  }, []);
  return { items, loading, error };
}
