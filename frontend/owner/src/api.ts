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

// Error backend konsisten: envelope FastAPI = {"detail": "<kode_string>"}.
// ApiError membawa status HTTP + kode string agar UI bisa memetakan pesan
// Indonesia tanpa menebak dari "HTTP 422". message = code (kompatibel dengan
// pengecekan lama `e.message.includes(...)` / `=== "403"`).
export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string) {
    super(code);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function readError(r: Response): Promise<ApiError> {
  let code = `http_${r.status}`;
  try {
    const j = (await r.json()) as { detail?: unknown };
    if (typeof j?.detail === "string" && j.detail) code = j.detail;
    else if (j?.detail && typeof j.detail === "object" && typeof (j.detail as { code?: unknown }).code === "string") {
      code = (j.detail as { code: string }).code;
    } else if (r.status === 403 && code === "http_403") {
      code = "403"; // kompatibel: App.tsx SettingsPage cek message === "403"
    }
  } catch { /* abaikan: pakai http_<status> */ }
  return new ApiError(r.status, code);
}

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

export function useBatchList(): { data: BatchList | null; loading: boolean; error: string | null; reload: () => void } {
  const [data, setData] = useState<BatchList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // nonce: tombol "Coba lagi" memicu fetch ulang tanpa reload halaman.
  const [nonce, setNonce] = useState(0);
  const reload = () => { setLoading(true); setError(null); setNonce((n) => n + 1); };
  useEffect(() => {
    let alive = true;
    fetch("/v1/batches", { headers: headers() })
      .then(async (r) => {
        if (!r.ok) throw await readError(r);
        return r.json() as Promise<BatchList>;
      })
      .then((j) => { if (alive) { setData(j); setLoading(false); } })
      .catch((e: Error) => { if (alive) { setError(e.message); setLoading(false); } });
    return () => { alive = false; };
  }, [nonce]);
  return { data, loading, error, reload };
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
        if (!r.ok) throw await readError(r);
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
    if (!r.ok) throw await readError(r);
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
      .then(async (r) => (r.ok ? r.json() as Promise<{ Q1?: number; Q2?: number; Q3?: number; Q4?: number; total_persen?: number }> : Promise.reject(await readError(r))))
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
      .then(async (r) => (r.ok ? r.json() as Promise<{ items?: Signal[] }> : Promise.reject(await readError(r))))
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
      .then(async (r) => (r.ok ? r.json() as Promise<MenuPlan> : Promise.reject(await readError(r))))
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
  if (!r.ok) throw await readError(r);
  return r.json();
}

// confirmSignal: varian followUpSignal dengan Idempotency-Key (dari api.js; pemakai: App.tsx).
export async function confirmSignal(batchId: string, signalId: string, tindakan: string, opts: { idempotency_key?: string } = {}): Promise<unknown> {
  const h: Record<string, string> = { ...headers(), "Content-Type": "application/json" };
  if (opts.idempotency_key) h["Idempotency-Key"] = opts.idempotency_key;
  const r = await fetch(`/v1/batches/${batchId}/signals/${signalId}/follow-up`, {
    method: "POST", headers: h,
    body: JSON.stringify({ oleh: "owner", tindakan }),
  });
  if (!r.ok) throw await readError(r);
  return r.json();
}

export async function redistribute(batchId: string, opts: { jumlah_porsi: number; penerima: string; verifikasi_suhu: boolean; idempotency_key?: string }): Promise<unknown> {
  const h: Record<string, string> = { ...headers(), "Content-Type": "application/json" };
  if (opts.idempotency_key) h["Idempotency-Key"] = opts.idempotency_key;
  const r = await fetch(`/v1/batches/${batchId}/redistribute`, {
    method: "POST", headers: h,
    body: JSON.stringify({ jumlah_porsi: opts.jumlah_porsi, penerima: opts.penerima, verifikasi_suhu: opts.verifikasi_suhu }),
  });
  if (!r.ok) throw await readError(r);
  return r.json();
}

export async function createIncident(batchId: string, opts: { reported_by: string; symptoms: string[]; severity?: string }): Promise<unknown> {
  const r = await fetch(`/v1/batches/${batchId}/incidents`, {
    method: "POST", headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify({ reported_by: opts.reported_by, symptoms: opts.symptoms, severity: opts.severity ?? "critical" }),
  });
  if (!r.ok) throw await readError(r);
  return r.json();
}

// acknowledgeIncident: insiden level batch (dari api.js; beda path dengan ackColdchainIncident level platform).
export async function acknowledgeIncident(batchId: string, incidentId: string, opts: { acked_by?: string } = {}): Promise<unknown> {
  const r = await fetch(`/v1/batches/${batchId}/incidents/${incidentId}/ack`, {
    method: "POST", headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify({ acked_by: opts.acked_by ?? "owner" }),
  });
  if (!r.ok) throw await readError(r);
  return r.json();
}

export type NlJenis = "jawaban" | "klarifikasi" | "ditolak" | "tidak_ada_data";
export type NlAnswer = {
  jenis: NlJenis;
  jawaban: string;
  evidence: { batch_id: string | null; dari: string; sampai: string; baris_dipakai: number };
};

export type NlBatchCtx = {
  batch_id: string;
  school_id?: string;
  tanggal?: string;
  status?: string;
  porsi?: number;
} | null;

export async function askNl(
  question: string,
  batchId: string | null,
  range?: { dari?: string; sampai?: string },
): Promise<NlAnswer> {
  const r = await fetch("/v1/nl-to-sql", {
    method: "POST", headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify({ question, batch_id: batchId, dari: range?.dari || undefined, sampai: range?.sampai || undefined }),
  });
  if (!r.ok) throw await readError(r);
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
  if (!r.ok) throw await readError(r);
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
        if (!r.ok) throw await readError(r);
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
  if (!r.ok) throw await readError(r);
  return r.json();
}

// Gap wiring per persona: owner = pengelola batch/menu/rute/schedule/invoice/supplier/prediksi.
// Sekolah TIDAK mendapat invoice/menu/rute/batch-create (bukan kewenangan sekolah).
export async function createBatch(body: { sppg_id: string; school_id: string; tanggal: string; porsi: number }): Promise<unknown> {
  const r = await fetch("/v1/batches", { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function getBatch(batchId: string): Promise<unknown> {
  const r = await fetch(`/v1/batches/${batchId}`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function getTriage(batchId: string): Promise<unknown> {
  const r = await fetch(`/v1/triage/${batchId}`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export interface WasteDecisionSnapshot {
  Q1: number | null; Q2: number | null; Q3: number | null; Q4: number | null;
  foto_uri?: string | null; sumber_data?: string; sumber_input?: string;
}

export interface WasteDecision {
  keputusan_id: string; batch_id?: string; jenis: string;
  evidence_ref: string[]; snapshot: WasteDecisionSnapshot;
  dicatat_oleh: string; waktu: string;
}

export interface WasteDecisionBody {
  jenis: "revisi_menu" | "pertahankan_menu" | "perlu_data_tambahan";
  evidence_ref: string[];
  dicatat_oleh: string;
}

export async function createWasteDecision(batchId: string, body: WasteDecisionBody): Promise<WasteDecision> {
  const r = await fetch(`/v1/batches/${batchId}/waste-decisions`, { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw await readError(r);
  return r.json() as Promise<WasteDecision>;
}
export async function listWasteDecisions(batchId: string): Promise<{ items: WasteDecision[] }> {
  const r = await fetch(`/v1/batches/${batchId}/waste-decisions`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json() as Promise<{ items: WasteDecision[] }>;
}
export interface WastePredictionPoint { p10: number; p50: number; p90: number }
export interface WastePredictionAlias { prediksi: { prediksi_sisa_pct: WastePredictionPoint; kuartil: string; model_id?: string; sumber_data?: string; confidence?: number } | null; alasan?: string; kartu_bukti?: unknown }
export async function getWastePredictionAlias(batchId: string): Promise<WastePredictionAlias> {
  const r = await fetch(`/v1/batches/${batchId}/waste/prediction`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json() as Promise<WastePredictionAlias>;
}
export async function payInvoice(invoiceId: string): Promise<unknown> {
  const r = await fetch(`/v1/invoices/${invoiceId}/pay`, { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify({ invoice_id: invoiceId }) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function correctInvoice(invoiceId: string, body: unknown): Promise<unknown> {
  const r = await fetch(`/v1/invoices/${invoiceId}/koreksi`, { method: "PUT", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function uploadInvoice(photo: File, opts: { batch_id?: string; idempotency_key?: string } = {}): Promise<{
  id: string; rows: Array<{ nama?: string; qty?: number; unit?: string; harga_satuan?: number; total?: number; needs_review?: boolean }>;
  total_rp?: number; total_hitung?: number | null; selisih?: number | null; mismatch?: boolean;
  status_total?: string; basis?: string; alasan?: string;
}> {
  const form = new FormData();
  form.append("photo", photo);
  if (opts.batch_id) form.append("batch_id", opts.batch_id);
  const h: Record<string, string> = { ...headers() };
  if (opts.idempotency_key) h["Idempotency-Key"] = opts.idempotency_key;
  const r = await fetch("/v1/invoices", { method: "POST", headers: h, body: form });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export interface InvoiceSummary {
  id: string; batch_id?: string | null; supplier_teks?: string | null; supplier_id?: string | null; total_rp?: number;
  basis?: string; status_total?: string; revisi?: number; created_at?: string | null; dibayar?: boolean;
  status_bayar?: string; janji_bayar_tanggal?: string | null; catatan?: string | null;
}
export async function listInvoices(limit = 50): Promise<{ items: InvoiceSummary[] }> {
  const r = await fetch(`/v1/invoices?limit=${limit}`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export interface InvoiceDetail extends InvoiceSummary {
  photo_uri?: string; total_diketahui?: boolean;
  rows: Array<{ nama?: string; qty?: number; unit?: string; harga_satuan?: number; total?: number; needs_review?: boolean }>;
}
export async function getInvoice(invoiceId: string): Promise<InvoiceDetail> {
  const r = await fetch(`/v1/invoices/${invoiceId}`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function hitungPengajuan(sppgId: string, hari: number, porsi: number): Promise<{
  sppg_id: string; hari_sekolah: number; porsi_per_hari: number;
  bahan: Array<{ kode: string; nama: string; harga_per_kg: number; gram_per_porsi?: number; biaya_per_porsi?: number }>;
  per_porsi_rp: number; total_rp: number; basis: string;
}> {
  const r = await fetch(`/v1/pengajuan/hitung?sppg_id=${encodeURIComponent(sppgId)}&hari_sekolah=${hari}&porsi_per_hari=${porsi}`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function simpanPengajuan(invoiceId: string, body: { status_bayar: string; janji_bayar_tanggal?: string | null; catatan?: string | null }): Promise<unknown> {
  const r = await fetch(`/v1/invoices/${invoiceId}/pengajuan`, { method: "PUT", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function createMenuPlans(body: unknown): Promise<unknown> {
  const r = await fetch("/v1/menu-plans", { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function getMenuPlan(planId: string): Promise<unknown> {
  const r = await fetch(`/v1/menu-plans/${planId}`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function exportMenuPlan(planId: string): Promise<Blob> {
  const r = await fetch(`/v1/menu-plans/${planId}/export.csv`, { method: "POST", headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.blob();
}
export async function listSppg(): Promise<unknown> {
  const r = await fetch("/v1/sppg", { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export interface SchoolRow { id: string; nama: string; sppg_id: string; kuota_porsi_per_hari: number; status: string }
export async function listSchools(q?: string): Promise<{ items: SchoolRow[] }> {
  const qs = q && q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
  const r = await fetch(`/v1/schools${qs}`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
// Trace supplier Fase 1: tambah supplier + ikat invoice + bayar + susut.
export interface Supplier { supplier_id: string; nama: string; sppg_id?: string | null; kontak?: string; aktif?: boolean }
export async function listSuppliers(): Promise<{ items: Supplier[] }> {
  const r = await fetch("/v1/suppliers", { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function createSupplier(body: { supplier_id: string; nama: string; kontak?: string; sppg_id?: string | null }): Promise<Supplier> {
  const r = await fetch("/v1/suppliers", { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function setInvoiceSupplier(invoiceId: string, supplierId: string): Promise<{ invoice_id: string; supplier_id: string }> {
  const r = await fetch(`/v1/invoices/${invoiceId}/supplier`, { method: "PUT", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify({ supplier_id: supplierId }) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function paySupplier(invoiceId: string, metode = "transfer"): Promise<{ invoice_id: string; supplier_id: string; status: string }> {
  const r = await fetch(`/v1/invoices/${invoiceId}/bayar-supplier`, { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify({ invoice_id: invoiceId, metode }) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function addSusut(supplierId: string, body: { bahan_kode: string; satuan: string; terima: number; pakai: number; sisa_opname: number; invoice_id?: string | null }): Promise<{ id: string; susut: number }> {
  const r = await fetch(`/v1/suppliers/${supplierId}/susut`, { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function listSusut(supplierId: string, bahanKode?: string): Promise<{ items: Array<{ bahan_kode: string; satuan: string; terima: number; pakai: number; sisa_opname: number; susut: number; invoice_id?: string | null; created_at?: string | null }> }> {
  const qs = bahanKode ? `?bahan_kode=${encodeURIComponent(bahanKode)}` : "";
  const r = await fetch(`/v1/suppliers/${supplierId}/susut${qs}`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export interface DeviceLink { code: string; school_id: string; kedaluwarsa: string | null }
export async function createDeviceLink(schoolId: string): Promise<DeviceLink> {
  const r = await fetch("/v1/devices/link", { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify({ school_id: schoolId }) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function createSppg(body: unknown): Promise<unknown> {
  const r = await fetch("/v1/sppg", { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export interface SppgBahanRow { bahan_kode: string; qty: number; satuan: string; sumber: string; plan_id?: string | null }
export async function listSppgBahan(sppgId: string): Promise<{ sppg_id: string; items: SppgBahanRow[] }> {
  const r = await fetch(`/v1/sppg/${sppgId}/bahan`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function setSppgBahan(sppgId: string, items: Array<{ bahan_kode: string; qty: number; satuan: string }>): Promise<{ sppg_id: string; items: SppgBahanRow[] }> {
  const r = await fetch(`/v1/sppg/${sppgId}/bahan`, { method: "PUT", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify({ items }) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function importSppgBahan(sppgId: string, planId: string): Promise<{ sppg_id: string; plan_id: string; items: SppgBahanRow[]; warnings: string[] }> {
  const r = await fetch(`/v1/sppg/${sppgId}/bahan/import-plan`, { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify({ plan_id: planId }) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function pakaiSppgBahan(sppgId: string, items: Array<{ bahan_kode: string; qty: number; satuan: string }>): Promise<{ sppg_id: string; items: StokRow[] }> {
  const r = await fetch(`/v1/sppg/${sppgId}/bahan/pakai`, { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify({ items }) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export interface StokRow { bahan_kode: string; satuan: string; butuh: number; terpakai: number; sisa: number; status: string }
export async function getSppgStok(sppgId: string): Promise<{ sppg_id: string; items: StokRow[] }> {
  const r = await fetch(`/v1/sppg/${sppgId}/stok`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function getRoute(sppgId: string): Promise<unknown> {
  const r = await fetch(`/v1/routes/${sppgId}`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function putRoute(sppgId: string, body: unknown): Promise<unknown> {
  const r = await fetch(`/v1/routes/${sppgId}`, { method: "PUT", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function optimizeRoute(sppgId: string, body: unknown): Promise<unknown> {
  const r = await fetch(`/v1/routes/${sppgId}/optimize`, { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function putSchedule(sppgId: string, tanggal: string, body: unknown): Promise<unknown> {
  const r = await fetch(`/v1/schedules/${sppgId}/${tanggal}`, { method: "PUT", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function addSupplierEval(supplierId: string, body: unknown): Promise<unknown> {
  const r = await fetch(`/v1/suppliers/${supplierId}/evals`, { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function getWasteAggregation(params?: { school_id?: string; sppg_id?: string }): Promise<unknown> {
  const qs = new URLSearchParams();
  if (params?.school_id) qs.set("school_id", params.school_id);
  if (params?.sppg_id) qs.set("sppg_id", params.sppg_id);
  const r = await fetch(`/v1/stats/waste-aggregation${qs.toString() ? `?${qs.toString()}` : ""}`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function getWasteAggregationChart(window?: number): Promise<Blob> {
  const r = await fetch(`/v1/stats/waste-aggregation/chart${window ? `?window=${window}` : ""}`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.blob();
}
export async function listIncidentsGlobal(): Promise<unknown> {
  const r = await fetch("/v1/incidents", { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function purgeLive(): Promise<unknown> {
  const r = await fetch("/v1/qc/live/purge", { method: "POST", headers: { ...headers(), "X-Role": "owner" } });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function putLocation(kind: string, refId: string, body: unknown): Promise<unknown> {
  const r = await fetch(`/v1/locations/${kind}/${refId}`, { method: "PUT", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export async function getPanelO01(batchId?: string): Promise<unknown> {
  const r = await fetch(`/v1/panels/o01${batchId ? `?batch_id=${batchId}` : ""}`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export interface WasteSupplyPrediction {
  predicted_porsi: number; safety_buffer: number; recommended_servings: number;
  confidence: number | null; sumber_data: string; prediksi?: null;
}

export async function predictWaste(history: unknown[]): Promise<WasteSupplyPrediction> {
  const r = await fetch("/v1/predictors/waste", { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify({ history }) });
  if (!r.ok) throw await readError(r);
  return r.json() as Promise<WasteSupplyPrediction>;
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
      .then(async (r) => (r.ok ? r.json() as Promise<{ rows?: AuditRow[]; chain_ok?: boolean }> : Promise.reject(await readError(r))))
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
      .then(async (r) => (r.ok ? r.json() as Promise<{ items?: AggRow[] }> : Promise.reject(await readError(r))))
      .then((j) => { if (alive) { setItems(j.items || []); setLoading(false); } })
      .catch((e: Error) => { if (alive) { setItems([]); setError(e.message); setLoading(false); } });
    return () => { alive = false; };
  }, []);
  return { items, loading, error };
}

// --- Kelola per tab (2026-12-04): wrapper baca yang dulu belum ada di owner ---
export interface ScheduleRow { sppg_id: string; tanggal: string; menu: string; porsi: number }
export async function listSchedules(sppgId: string, dateFrom = "", dateTo = ""): Promise<{ items: ScheduleRow[] }> {
  const qs = new URLSearchParams();
  if (dateFrom) qs.set("date_from", dateFrom);
  if (dateTo) qs.set("date_to", dateTo);
  const r = await fetch(`/v1/schedules/${encodeURIComponent(sppgId)}${qs.toString() ? `?${qs}` : ""}`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export interface BahanCatalogRow { kode: string; nama: string; satuan: string; harga_per_satuan?: number }
export async function listBahanCatalog(q?: string): Promise<{ items: BahanCatalogRow[] }> {
  const r = await fetch(`/v1/bahan${q ? `?q=${encodeURIComponent(q)}` : ""}`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export interface LocationRow { id: string; lat: number; lon: number; jam_makan?: string | null }
export async function listLocations(kind: "sppg" | "school"): Promise<{ items: LocationRow[] }> {
  const r = await fetch(`/v1/locations/${kind}`, { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
export interface RouteRow { sppg_id: string; supplier: string; sekolah_ids: string[] }
export interface RoutePlanStop { urutan: number; id: string; tiba: string; batas: string | null; terlambat: boolean; muatan: number; jarak_dari_sebelumnya_km: number; batch_id?: string | null }
export interface RoutePlan {
  routes: Array<{ kendaraan: number; trip: number; berangkat: string; kembali: string; jarak_km: number; muatan: number; stops: RoutePlanStop[] }>;
  tidak_terlayani: Array<{ id: string; alasan: string; batch_id?: string | null }>;
  ringkasan: { jumlah_sekolah: number; kendaraan_dipakai: number; jumlah_trip: number; armada_kurang: boolean; total_jarak_km: number; terlambat: number; baseline_jarak_km: number; hemat_persen: number };
  advisory?: string; tanggal?: string; mode?: string;
}
export interface IncidentRow { incident_id: string; nama_unit?: string | null; sensor_id: string; kondisi: string; pengakuan: string; suhu_puncak: number; batas_ambang?: number | null; tingkat_eskalasi: number; terdeteksi_pada: string }
export interface BatchRow { batch_id: string; sppg_id: string; school_id: string; tanggal: string; porsi: number; status: string }
export async function listBatches(): Promise<{ items: BatchRow[] }> {
  const r = await fetch("/v1/batches", { headers: headers() });
  if (!r.ok) throw await readError(r);
  return r.json();
}
