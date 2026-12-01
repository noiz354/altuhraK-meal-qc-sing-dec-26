import { useEffect, useRef, useState } from "react";
import { LangSwitch, t } from "./i18n.js";
import { AppFooter, Clock } from "./shell.js";
import {
  useBatchList, useWaste, useSettings, useSignals, useMenuPlan,
  followUpSignal, redistribute, createIncident, askNl,
  useColdchainPanel, ackColdchainIncident,
  useBatchAudit, useWasteAggregation,
  createBatch, getBatch, getTriage, createWasteDecision, listWasteDecisions,
  getWastePredictionAlias, payInvoice, correctInvoice, createMenuPlans, getMenuPlan,
  exportMenuPlan, listSppg, createSppg, getRoute, putRoute, optimizeRoute, putSchedule,
  addSupplierEval, getWasteAggregationChart, listIncidentsGlobal,
  purgeLive, putLocation, getPanelO01, predictWaste,
} from "./api.js";
import type { ColdchainPanel } from "./api.js";
import { EmptyState } from "@shared/states/index";
import { CctvPage } from "./CctvPage";
import { SupplierDashboard } from "./SupplierDashboard";
import { OwnerDashboard, dashboardCss } from "./OwnerDashboard";
import { WastePanel, WastePredictionCard, WasteTrendChart } from "./wastePanel.tsx";
import { useWastePanel, useWastePrediction, useWasteTrend } from "./wastePanelApi.ts";
import { guardedSubmit, stableIdem, resetIdem } from "@shared/flowGuard";

// AC-13 temuan: Settings PUT /v1/settings/{key} hanya 401/404/422 — tidak ada
// 403 di backend. Pesan kepemilikan hanya ditampilkan bila server benar-benar
// mengirim 403; jinak: pesan generik dari server (bukan hardcode kebijakan).
const SETTING_FIELDS: Record<string, [string, string][]> = {
  coldchain: [["temp_min_c", "Suhu terendah (°C)"], ["temp_max_c", "Suhu tertinggi (°C)"]],
  akg: [["energy_kcal_min", "Energi terendah (kkal)"], ["energy_kcal_max", "Energi tertinggi (kkal)"], ["protein_g_min", "Protein terendah (g)"]],
  rag: [["min_similarity", "Kemiripan jawaban minimum"], ["top_k", "Jumlah dokumen rujukan"]],
  triage: [["min_confidence", "Keyakinan AI minimum"]],
  escalation: [["tier1_minutes", "Tahap 1 (menit)"], ["tier2_minutes", "Tahap 2 (menit)"], ["tier3_minutes", "Tahap 3 (menit)"]],
};
const SETTING_TITLES: Record<string, string> = { coldchain: "Rantai dingin", akg: "Angka gizi (AKG)", rag: "Tanya SOP", triage: "Triase sinyal", escalation: "Eskalasi" };
const STATUS_LABEL: Record<string, string> = { dikirim: "Dikirim", diterima: "Diterima", dihitung: "Dihitung", dibalikkan: "Ompreng kembali", tidak_diterima: "Ditolak sekolah" };
const GATE_LABEL: Record<string, string> = { auto: "Bisa dipakai", needs_review: "Perlu ditinjau" };
const URGENCY_LABEL: Record<string, string> = { high: "Mendesak", medium: "Perlu dilihat", low: "Info" };
const SOURCE_LABEL: Record<string, string> = { sopir: "Sopir", sekolah: "Sekolah", ortu: "Orang tua", dapur: "Dapur", chef: "Chef" };
const short = (id?: string | null) => (id ? `#${String(id).slice(-6)}` : "-");

// Sumber tunggal eskalasi: ESCALATION_*_MIN di config.py (5/10/30 mnt).
// Nilai di bawah dibaca dari /v1/settings (default dari env config.py) —
// ubah lewat formulir, bukan hardcode 15/30/60 lagi.
function SettingsPage() {
  const { settings, loading, error, saveSetting } = useSettings() as {
    settings: Record<string, Record<string, number>>;
    loading: boolean;
    error: string | null;
    saveSetting: (k: string, v: Record<string, number>) => Promise<void>;
  };
  const [drafts, setDrafts] = useState<Record<string, Record<string, string>>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const idemRef = useRef<string | null>(null);

  const val = (key: string, field: string) => drafts[key]?.[field] ?? String(settings[key]?.[field] ?? "");

  const save = async (key: string) => {
    const value: Record<string, number> = {
      ...(settings[key] || {}),
      ...Object.fromEntries(Object.entries(drafts[key] ?? {}).map(([k, v]) => [k, Number(v)])),
    };
    // Validasi angka ringan client-side; otoritas validasi ada di backend (store._validate_setting).
    for (const [k, v] of Object.entries(value)) {
      if (Number.isNaN(v)) {
        setMsg(`${SETTING_TITLES[key] || key}: isi dengan angka saja.`);
        return;
      }
    }
    const idem = stableIdem(idemRef);
    return guardedSubmit(saving === key, (v) => setSaving(v ? key : null), async () => {
      try {
        await saveSetting(key, value);
        setMsg(`${SETTING_TITLES[key] || key} tersimpan`);
        resetIdem(idemRef);
      } catch (e) {
        // AC-13: hanya bila server mengirim 403 yang berhak atas pesan kepemilikan.
        // Di backend saat ini tidak ada 403 untuk PUT settings; pesan generik dari server yang dipakai.
        if ((e as Error).message === "403") setMsg("Gagal menyimpan. Hanya owner yang dapat mengubah ambang.");
        else setMsg(`Gagal menyimpan ${SETTING_TITLES[key] || key}. Coba lagi.`);
      }
    }, () => setMsg("Sedang menyimpan. Tunggu sebentar."));
  };

  if (loading) return <p className="hint">Memuat pengaturan…</p>;
  if (error) return <p className="hint">Gagal memuat pengaturan. Coba lagi.</p>;

  return (
    <div>
      {msg && <p className="hint" role="status">{msg}</p>}
      <p className="hint">Nilai di bawah dibaca dari sistem. Ubah lewat formulir ini; perubahan berlaku untuk semua dapur.</p>
      {Object.entries(SETTING_FIELDS).map(([key, fields]) => (
        <section key={key} className="card">
          <h2>{SETTING_TITLES[key] || key}</h2>
          {fields.map(([field, label]) => (
            <label key={field} style={{ display: "block", margin: "8px 0" }}>
              {label}{" "}
              <input
                type="number"
                step="any"
                value={val(key, field)}
                onChange={(e) => setDrafts((d) => ({ ...d, [key]: { ...(d[key] || {}), [field]: e.target.value } }))}
              />
            </label>
          ))}
          <button className="btn primary" disabled={saving === key} onClick={() => void save(key)}>
            {saving === key ? "Menyimpan…" : "Simpan"}
          </button>
        </section>
      ))}
    </div>
  );
}

type MenuOption = {
  nama: string;
  alasan: string;
  sisa_rata7h?: number | null;
  biaya_per_porsi?: number | null;
  kalori_kkal?: number | null;
  protein_g?: number | null;
};
type AkgStatus = {
  zat: string;
  aktual: number | null;
  akg: number | null;
  selisih: number | null;
  capaian_pct: number | null;
  status: string | null;
  alasan_status_null?: string;
  ambang?: { persen_min?: number; persen_max?: number; waktu?: string; gram_min?: number; kelompok?: string | null };
  label?: string;
};
type MenuPlan = {
  batch_id: string;
  options: MenuOption[];
  confidence: number;
  evidence: string[];
  evidence_ui?: Array<{ kind: string; label: string }>;
  model: string;
  prompt_version: string;
  gate: string;
  akg_source: string;
  open_questions: string[];
  horizon_days?: number;
  include_foodbank?: boolean;
  basis?: string;
  sisa_rata7h?: { Q1?: number | null; Q2?: number | null; Q3?: number | null; Q4?: number | null; n_batches?: number };
  signals_count?: number;
  akg_status?: AkgStatus[];
  tidak_lengkap?: boolean;
  golongan?: { jk?: string; usia_min?: number; usia_max?: number };
  waktu?: string;
  validasi_ambang?: string;
  _fetchError?: string;
};
type Signal = { signal_id?: string; id?: string; source?: string; text?: string; urgency?: string; created_at?: string };
type EvidenceUi = { kind: string; label: string };
type Decision = {
  id: string;
  kind: "menu" | "signal";
  title: string;
  meta: string;
  evidence: string[];
  evidenceUi?: EvidenceUi[];
  confidence: number;
  gate: string;
  model?: string;
  prompt_version?: string;
  signal?: Signal;
  batch_id?: string;
};

const ADVISORY_TEXT = "Hasil AI hanya saran. Verifikasi petugas sebelum dipakai.";
const AI_AUTO_THRESHOLD = 0.70; // D2/D17 — dibaca juga dari Settings.triage.min_confidence bila tersedia.

function gateFor(confidence: number, evidence: string[]): string {
  if (!evidence.length) return "needs_review";
  return confidence >= AI_AUTO_THRESHOLD ? "auto" : "needs_review";
}

function MenuBar({ value }: { value?: number | null }) {
  const v = value ?? 0;
  return (
    <span className="qbar">
      <i style={{ width: `${Math.min(100, Math.max(0, v))}%` }} />
    </span>
  );
}

function DecisionCard({ decision, onReview }: { decision: Decision; onReview: (d: Decision) => void }) {
  // AC-15: tidak hanya warna — selalu teks label gate + angka.
  return (
    <article className="card" style={{ display: "flex", gap: 12 }}>
      <strong className="kpi-value">{decision.confidence.toFixed(2)}</strong>
      <div style={{ flex: 1 }}>
        <h3>{decision.title}</h3>
        <p className="hint">{decision.meta}</p>
        <div>
          <span className={`badge ${decision.gate === "auto" ? "ok" : "warn"}`}>{GATE_LABEL[decision.gate] || decision.gate}</span>{" "}
          {decision.evidence.map((e, i) => (
            <span key={i} className="chip">{e}</span>
          ))}
        </div>
      </div>
      <button className="btn primary" onClick={() => onReview(decision)}>
        Tinjau
      </button>
    </article>
  );
}

function MenuPlanPanel({ plan, loading, error, onRetry }: { plan: MenuPlan | null; loading: boolean; error: string | null; onRetry: () => void }) {
  if (loading) return <p className="hint">Memuat usulan menu…</p>;
  if (error || (plan && plan._fetchError)) {
    // AC-11: menu-plan gagal -> needs_review + evidence kosong + pesan + coba lagi.
    return (
      <div role="alert">
        <p><strong>Perlu ditinjau</strong> · usulan menu belum tersedia</p>
        <p className="hint">Model gagal memberi usulan; hasil tidak dipakai otomatis.</p>
        <button className="btn" onClick={onRetry}>Coba lagi</button>
      </div>
    );
  }
  if (!plan || !plan.options.length) {
    // AC-10: menu-plan kosong -> empty state.
    return (
      <div>
        <p className="hint">Belum ada usulan. Tunggu data sisa berikutnya.</p>
        <button className="btn" onClick={() => document.querySelector('[data-testid="dapur-link"]')?.dispatchEvent(new Event("click"))}>
          Buka layar Dapur
        </button>
        <a data-testid="dapur-link" href="#" style={{ display: "none" }} aria-hidden="true" tabIndex={-1}>Dapur</a>
      </div>
    );
  }
  return (
    <div>
      <p className="hint">Hasil AI hanya saran. Verifikasi petugas sebelum dipakai.</p>
      {plan.akg_status && plan.akg_status.length > 0 && (
        <section className="card" data-testid="akg-card" aria-label="Kartu AKG">
          <h3>{`Kartu AKG${plan.golongan ? `: ${plan.golongan.jk} ${plan.golongan.usia_min}-${plan.golongan.usia_max} tahun` : ""}`}</h3>
          {plan.tidak_lengkap && <p className="hint">Total menu tidak lengkap: ada zat gizi yang belum diketahui.</p>}
          {!plan.tidak_lengkap && plan.akg_status.every((r) => r.alasan_status_null === "ambang_belum_diputuskan") && (
            <p className="hint">Ambang belum diputuskan, jadi status kepatuhan belum bisa dinyatakan.</p>
          )}
          {plan.validasi_ambang && <p className="hint">Ambang: {plan.validasi_ambang}</p>}
          <div className="table-scroll"><table>
            <thead><tr><th>Zat gizi</th><th>Aktual</th><th>AKG</th><th>Selisih</th><th>Capaian</th><th>Status</th></tr></thead>
            <tbody>
              {plan.akg_status.map((r) => (
                <tr key={r.zat}>
                  <td>{r.zat}</td>
                  <td>{r.aktual ?? r.label ?? "Tidak diketahui"}</td>
                  <td>{r.akg ?? "-"}</td>
                  <td>{r.selisih ?? "-"}</td>
                  <td>{r.capaian_pct != null ? `${r.capaian_pct}%` : "-"}</td>
                  <td>{r.status ? <span className={`badge ${r.status === "memenuhi" ? "ok" : "warn"}`}>{r.status}</span> : (r.alasan_status_null === "ambang_belum_diputuskan" ? "Ambang belum diputuskan" : "-")}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
          <p className="hint">{`Sumber: ${plan.akg_source}`}</p>
        </section>
      )}
      <div className="table-scroll"><table>
        <thead><tr><th>Usulan</th><th>Alasan</th><th>Sisa 7 hari</th><th>Biaya/porsi</th><th>Kalori</th><th>Protein</th><th>Status</th></tr></thead>
        <tbody>
          {plan.options.map((o, i) => (
            <tr key={i}>
              <td>{o.nama}</td>
              <td>{o.alasan}</td>
              <td><MenuBar value={o.sisa_rata7h} /> {o.sisa_rata7h ?? "-"}%</td>
              <td>{o.biaya_per_porsi ?? "-"}</td>
              <td>{o.kalori_kkal ?? "-"}</td>
              <td>{o.protein_g ?? "-"}</td>
              <td><span className={`badge ${plan.gate === "auto" ? "ok" : "warn"}`}>{GATE_LABEL[plan.gate] || plan.gate}</span></td>
            </tr>
          ))}
        </tbody>
      </table></div>
      <p className="hint">{`Keyakinan ${plan.confidence.toFixed(2)} · model ${plan.model} · versi ${plan.prompt_version}${plan.open_questions?.length ? ` · belum diputuskan: ${plan.open_questions.join(", ")}` : ""}`}</p>
      <p className="hint">{`Bukti: ${plan.evidence?.join(" · ") || "-"}`}</p>
    </div>
  );
}

function SignalList({ signals, onFollowUp, sendingId }: { signals: Signal[]; onFollowUp: (s: Signal) => void; sendingId: string | null }) {
  if (!signals.length) return <EmptyState title="Belum ada sinyal" body="Sinyal lapangan (sekolah, guru, chef) akan muncul di sini." />;
  return (
    <ul>
      {signals.map((s, i) => {
        const sid = s.signal_id || s.id || `signal-${i}`;
        return (
          <li key={sid} style={{ margin: "8px 0" }}>
            <strong>{SOURCE_LABEL[s.source || ""] || s.source || "-"}</strong> · {s.text || "(tanpa teks)"}{" "}
            <span className={`badge ${s.urgency === "high" ? "danger" : s.urgency === "low" ? "ok" : "warn"}`}>{URGENCY_LABEL[s.urgency || "medium"] || s.urgency}</span>{" "}
            <button className="btn primary" disabled={sendingId === sid} onClick={() => onFollowUp(s)}>
              {sendingId === sid ? "Mencatat…" : "Tindak lanjut"}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function ControlRoomPanel() {
  const { data, loading, error, refresh } = useColdchainPanel() as {
    data: ColdchainPanel | null; loading: boolean; error: string | null; refresh: () => void;
  };
  const [ackMsg, setAckMsg] = useState<string | null>(null);
  const [acking, setAcking] = useState<string | null>(null);
  const lastOkRef = useRef<number>(Date.now());
  useEffect(() => { if (data) lastOkRef.current = Date.now(); }, [data]);
  const stale = Date.now() - lastOkRef.current > 30000; // 2 interval refresh 15 dtk
  const onAck = async (id: string) => {
    setAcking(id); setAckMsg(null);
    try { await ackColdchainIncident(id); setAckMsg("Diakui."); }
    catch { setAckMsg("Pengakuan belum tersimpan, coba lagi"); }
    setAcking(null); refresh();
  };
  if (loading) return <p className="hint">Memuat control-room…</p>;
  if (error || !data) {
    return (
      <div role="alert">
        <p>Layanan sementara tidak tersedia, data suhu belum bisa ditampilkan</p>
        <button className="btn" onClick={refresh}>Coba lagi</button>
      </div>
    );
  }
  return (
    <div data-testid="controlroom-panel">
      {stale && <p className="hint" role="alert">Data mungkin usang sejak {new Date(lastOkRef.current).toLocaleTimeString()}</p>}
      <p className="hint">Diperbarui {data.diperbarui_pada} · ambang {data.ambang_status} · eskalasi {data.eskalasi_status}</p>
      {data.eskalasi_status === "belum_diputuskan" && <p className="hint">Eskalasi otomatis belum aktif</p>}
      {data.ringkasan === "pemantauan_nonaktif" && <p className="hint">Pemantauan otomatis belum aktif</p>}
      {data.ringkasan === "semua_normal" && !stale && (
        <p role="status">Semua normal — {data.normal.length} unit</p>
      )}
      <section aria-label="Perlu respons">
        <h2>Perlu respons ({data.perlu_respons.length})</h2>
        {ackMsg && <p className="hint" role="status">{ackMsg}</p>}
        {data.perlu_respons.map((inc) => (
          <article key={inc.incident_id} className="card">
            <strong>{inc.unit.nama || inc.unit.sensor_id}</strong> · severity {inc.severity}
            <p className="hint">{inc.alasan_prioritas}</p>
            <p className="hint">Penerima: {inc.penerima_saat_ini} · {inc.eskalasi_label}</p>
            <button className="btn primary" disabled={acking === inc.incident_id || inc.pengakuan === "sudah"}
              onClick={() => void onAck(inc.incident_id)}>
              {inc.pengakuan === "sudah" ? "Sudah diakui" : "Akui"}
            </button>
          </article>
        ))}
      </section>
      <section aria-label="Tanpa data">
        <h2>Tanpa data ({data.tanpa_data.length})</h2>
        {data.tanpa_data.map((u) => (
          <p key={u.unit.sensor_id} className="hint">{u.unit.nama || u.unit.sensor_id} — senyap {u.senyap_menit ?? "?"} mnt, bukan hijau</p>
        ))}
      </section>
      <section aria-label="Sedang ditangani">
        <h2>Sedang ditangani ({data.sedang_ditangani.length})</h2>
      </section>
      <section aria-label="Normal">
        <h2>Normal ({data.normal.length})</h2>
        {data.normal.map((n) => (
          <p key={n.unit.sensor_id} className="hint">{n.unit.nama || n.unit.sensor_id} · {n.pembacaan_terakhir}</p>
        ))}
      </section>
    </div>
  );
}

export default function App() {
  // Gap wiring per persona (owner): batch/menu/rute/schedule/invoice/supplier/prediksi.
  const [batchForm, setBatchForm] = useState({ sppg_id: "SPPG-01", school_id: "", tanggal: "", porsi: 100 });
  const [batchMsg, setBatchMsg] = useState<string | null>(null);
  const [detailOut, setDetailOut] = useState("");
  const [triageOut, setTriageOut] = useState("");
  const [decisionsList, setDecisionsList] = useState<string>("");
  const [decForm, setDecForm] = useState({ jenis: "revisi_menu", dicatat_oleh: "owner", evidence_ref: "" });
  const [predAliasOut, setPredAliasOut] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [invoiceMsg, setInvoiceMsg] = useState<string | null>(null);
  const [menuPlanId, setMenuPlanId] = useState("");
  const [menuPlanOut, setMenuPlanOut] = useState("");
  const [menuPlanForm, setMenuPlanForm] = useState({ sppg_id: "SPPG-01", hari_sekolah: 10, budget_max_rp: 15000 });
  const [sppgList, setSppgList] = useState<Array<Record<string, unknown>>>([]);
  const [sppgForm, setSppgForm] = useState({ nama: "", alamat: "", kapasitas_per_hari: 100 });
  const [routeForm, setRouteForm] = useState({ sppg_id: "SPPG-01", supplier: "", sekolah_ids: "" });
  const [routeOut, setRouteOut] = useState("");
  const [schedForm, setSchedForm] = useState({ sppg_id: "SPPG-01", tanggal: "", menu: "", porsi: 100 });
  const [schedMsg, setSchedMsg] = useState<string | null>(null);
  const [evalForm, setEvalForm] = useState({ supplier_id: "", hasil: "bersih", catatan: "" });
  const [aggOut, setAggOut] = useState("");
  const [panelO01Out, setPanelO01Out] = useState("");
  const [predHist, setPredHist] = useState("");
  const [predOut, setPredOut] = useState("");
  const [incidentsOut, setIncidentsOut] = useState("");
  const [locForm, setLocForm] = useState({ kind: "sekolah", ref_id: "", lat: "", lon: "" });
  const [locMsg, setLocMsg] = useState<string | null>(null);

  async function onCreateBatch() {
    setBatchMsg(null);
    try { await createBatch({ ...batchForm, porsi: Number(batchForm.porsi) }); setBatchMsg("Batch dibuat."); }
    catch { setBatchMsg("Gagal membuat batch."); }
  }
  async function onDetail() {
    try { setDetailOut(JSON.stringify(await getBatch(firstBatchId ?? "")).slice(0, 500)); }
    catch { setDetailOut("Gagal memuat detail."); }
  }
  async function onTriage() {
    try { setTriageOut(JSON.stringify(await getTriage(firstBatchId ?? "")).slice(0, 500)); }
    catch { setTriageOut("Gagal memuat triase."); }
  }
  async function onListDecisions() {
    try { setDecisionsList(JSON.stringify(await listWasteDecisions(firstBatchId ?? ""))); }
    catch { setDecisionsList("Gagal."); }
  }
  async function onCreateDecision() {
    try {
      await createWasteDecision(firstBatchId ?? "", { jenis: decForm.jenis, dicatat_oleh: decForm.dicatat_oleh, evidence_ref: decForm.evidence_ref ? decForm.evidence_ref.split(",") : [] });
      setDecisionsList("Keputusan tercatat."); void onListDecisions();
    } catch { setDecisionsList("Gagal menyimpan keputusan."); }
  }
  async function onPredAlias() {
    try { setPredAliasOut(JSON.stringify(await getWastePredictionAlias(firstBatchId ?? "")).slice(0, 400)); }
    catch { setPredAliasOut("Gagal."); }
  }
  async function onPay() {
    setInvoiceMsg(null);
    try { await payInvoice(invoiceId); setInvoiceMsg("Invoice dibayar."); }
    catch { setInvoiceMsg("Gagal bayar."); }
  }
  async function onCorrect() {
    setInvoiceMsg(null);
    try { await correctInvoice(invoiceId, { note: "koreksi dari owner" }); setInvoiceMsg("Koreksi tercatat."); }
    catch { setInvoiceMsg("Gagal koreksi."); }
  }
  async function onCreateMenuPlans() {
    try {
      const r = await createMenuPlans({ ...menuPlanForm, hari_sekolah: Number(menuPlanForm.hari_sekolah), budget_max_rp: Number(menuPlanForm.budget_max_rp) }) as { plan_id?: string; id?: string };
      setMenuPlanOut(`Plan: ${r.plan_id ?? r.id ?? JSON.stringify(r).slice(0, 200)}`);
    } catch { setMenuPlanOut("Gagal membuat menu plan."); }
  }
  async function onGetMenuPlan() {
    if (!menuPlanId) return;
    try { setMenuPlanOut(JSON.stringify(await getMenuPlan(menuPlanId)).slice(0, 500)); }
    catch { setMenuPlanOut("Gagal memuat plan."); }
  }
  async function onExportMenuPlan() {
    if (!menuPlanId) return;
    try {
      const blob = await exportMenuPlan(menuPlanId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "menu-plan.csv"; a.click();
      URL.revokeObjectURL(url);
    } catch { setMenuPlanOut("Gagal export."); }
  }
  async function onListSppg() {
    try { setSppgList(((await listSppg()) as { items?: Array<Record<string, unknown>> }).items ?? []); }
    catch { /* abaikan */ }
  }
  async function onCreateSppg() {
    try { await createSppg({ ...sppgForm, kapasitas_per_hari: Number(sppgForm.kapasitas_per_hari) }); void onListSppg(); }
    catch { /* abaikan */ }
  }
  async function onGetRoute() {
    try { setRouteOut(JSON.stringify(await getRoute(routeForm.sppg_id)).slice(0, 500)); }
    catch { setRouteOut("Gagal memuat rute."); }
  }
  async function onPutRoute() {
    try {
      await putRoute(routeForm.sppg_id, { sppg_id: routeForm.sppg_id, supplier: routeForm.supplier, sekolah_ids: routeForm.sekolah_ids ? routeForm.sekolah_ids.split(",") : [] });
      setRouteOut("Rute tersimpan.");
    } catch { setRouteOut("Gagal simpan rute."); }
  }
  async function onOptimize() {
    try {
      const r = await optimizeRoute(routeForm.sppg_id, { tanggal: new Date().toISOString().slice(0, 10), mode: "antar", kendaraan: 1, kapasitas: 200 }) as unknown as { routes?: unknown };
      setRouteOut(JSON.stringify(r).slice(0, 500));
    } catch { setRouteOut("Gagal optimize."); }
  }
  async function onPutSchedule() {
    setSchedMsg(null);
    try { await putSchedule(schedForm.sppg_id, schedForm.tanggal, { sppg_id: schedForm.sppg_id, tanggal: schedForm.tanggal, menu: schedForm.menu, porsi: Number(schedForm.porsi) }); setSchedMsg("Jadwal tersimpan."); }
    catch { setSchedMsg("Gagal simpan jadwal."); }
  }
  async function onAddEval() {
    try { await addSupplierEval(evalForm.supplier_id, evalForm); setAggOut("Eval tercatat."); }
    catch { setAggOut("Gagal catat eval."); }
  }
  async function onAgg() {
    try { setAggOut(JSON.stringify(aggItems).slice(0, 500)); }
    catch { setAggOut("Gagal."); }
  }
  async function onAggChart() {
    try {
      const blob = await getWasteAggregationChart(7);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "waste-chart"; a.click();
      URL.revokeObjectURL(url);
    } catch { setAggOut("Gagal chart."); }
  }
  async function onIncidents() {
    try { setIncidentsOut(JSON.stringify(await listIncidentsGlobal()).slice(0, 500)); }
    catch { setIncidentsOut("Gagal."); }
  }
  async function onPurge() {
    try { await purgeLive(); setIncidentsOut("Purge selesai."); }
    catch { setIncidentsOut("Gagal purge."); }
  }
  async function onPutLoc() {
    setLocMsg(null);
    try { await putLocation(locForm.kind, locForm.ref_id, { lat: Number(locForm.lat), lon: Number(locForm.lon) }); setLocMsg("Lokasi tersimpan."); }
    catch { setLocMsg("Gagal simpan lokasi."); }
  }
  async function onPanelO01() {
    try { setPanelO01Out(JSON.stringify(await getPanelO01(firstBatchId ?? undefined)).slice(0, 500)); }
    catch { setPanelO01Out("Gagal."); }
  }
  async function onPredict() {
    try {
      const history = predHist ? JSON.parse(predHist) : [];
      setPredOut(JSON.stringify(await predictWaste(Array.isArray(history) ? history : [])).slice(0, 500));
    } catch { setPredOut("Gagal prediksi."); }
  }

  const { data, loading, error } = useBatchList() as { data: { items?: Array<{ batch_id: string; school_id?: string; status?: string; porsi?: number; tanggal?: string; jumlah_diterima?: number | null }> } | null; loading: boolean; error: string | null };
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState("keputusan"); // keputusan | controlroom | settings | cctv
  const [review, setReview] = useState<Decision | null>(null);
  const [reviewChoice, setReviewChoice] = useState<string>("terima");
  const [sending, setSending] = useState(false);
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);
  const [confirmCount, setConfirmCount] = useState(0);
  const [menuConfirmed, setMenuConfirmed] = useState(false);
  const [suhuVerified, setSuhuVerified] = useState(false); // AC-12: webhook redistribusi I5 (jangan otomatis)
  const [redistMsg, setRedistMsg] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [signalMsg, setSignalMsg] = useState<string | null>(null);
  const [deferred, setDeferred] = useState<Record<string, string>>({});
  const menuIdem = useRef<string | null>(null);
  const signalIdem = useRef<string | null>(null);
  // F07 NL-to-SQL (Norman 4cbdbaf): kartu hanya tampil bila VITE_F07_NL_SQL=1 (default OFF).
  const [nlQ, setNlQ] = useState("");
  const [nlMsg, setNlMsg] = useState("");
  const nlEnabled = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_F07_NL_SQL === "1";
  // AT-12 Slice 3: dashboard supplier; flag fraud_detection OFF default (Labs).
  const supplierEnabled = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_AT12_SUPPLIER === "1";

  const items = data?.items || [];
  const firstBatchId = selected || items[0]?.batch_id || null;
  const wasteState = useWaste(firstBatchId) as { waste: { Q1?: number; Q2?: number; Q3?: number; Q4?: number; total_persen?: number } | null; loading: boolean; error: string | null };
  const waste = wasteState.waste;
  const panelState = useWastePanel(firstBatchId) as { panel: { cards: never[]; status: string } | null; loading: boolean; error: string | null };
  const predState = useWastePrediction(firstBatchId) as {
    pred: { prediksi: Record<string, { p10: number; p50: number; p90: number }> | null; alasan_prediksi_null?: string; model_id?: string; label?: string; sumber_data: string } | null;
    loading: boolean; error: string | null; disabled: boolean;
  };
  const trendState = useWasteTrend(7) as { points: Array<{ tanggal: string; q1: number | null; q2: number | null; q3: number | null; q4: number | null; n: number; sumber_data: string }>; loading: boolean; error: string | null };
  const aggState = useWasteAggregation();
  // Audit hash-chain per batch terpilih (jadwal audit backend + chain_ok).
  const auditState = useBatchAudit(firstBatchId);
  // Cold chain panel global; ringkasan suhu terbaru diambil dari unit normal
  // (kontrak backend: panel.ringkasan/semua_normal; pembacaan dari normal[0]).
  const coldState = useColdchainPanel() as { data: ColdchainPanel | null; loading: boolean; error: string | null; refresh: () => void };
  const signalsState = useSignals(firstBatchId) as { items: Signal[]; loading: boolean; error: string | null };
  const menuState = useMenuPlan(firstBatchId) as { data: MenuPlan | null; loading: boolean; error: string | null };

  // AC-4/AC-5: "Dasar keputusan" = waste + signals + biaya dari menu-plan.
  useEffect(() => {
    setSelected((s) => (s ?? items[0]?.batch_id ?? null));
  }, [items[0]?.batch_id]);

  const batch = items.find((b) => b.batch_id === firstBatchId);
  const q4 = waste?.Q4 ?? null;
  // Delta Q4 vs kemarin: dari tren 7 hari (2 titik terakhir yang non-null).
  // Tanpa angka kemarin = null (P4: jangan mengarang delta).
  const q4Series = trendState.points.map((p) => p.q4).filter((v): v is number => v !== null && v !== undefined);
  const q4Delta = q4Series.length >= 2 ? Math.round(q4Series[q4Series.length - 1] - q4Series[q4Series.length - 2]) : null;
  // Kartu rantai dingin: suhu terakhir dari unit normal pertama (format backend:
  // "48 °C · SDN 05" atau ISO). Tanpa data = null, bukan 0.
  const coldReading = coldState.data?.normal?.[0]?.pembacaan_terakhir ?? null;
  const coldMatch = coldReading ? String(coldReading).match(/([\d.,]+)\s*°?C/) : null;
  const coldSuhu = coldMatch ? Number(coldMatch[1].replace(",", ".")) : null;
  const coldDicatat = coldReading ? String(coldReading).replace(/^[^\d]*/, "").slice(0, 40) : null;

  // KPI: kiriman dhitung dari status nyata (dihitung = sudah dicatat sekolah);
  // "diterima" saja terlalu sempit — batch seed berstatus "dihitung" sehingga
  // KPI lama selalu 0 walau 28 kiriman tercatat. Label: "Kiriman tercatat".
  const diterima = items.filter((b) => b.status === "diterima" || b.status === "dihitung").length;
  const signalsTotal = signalsState.items.length;
  const decisions: Decision[] = [];
  if (firstBatchId) {
    const plan = menuState.data as (MenuPlan & { evidence_ui?: EvidenceUi[] }) | null;
    if (plan) {
      const opt = plan.options[0];
      if (opt) decisions.push({
        id: `menu-${firstBatchId}`,
        kind: "menu",
        title: `Revisi menu: ${opt.nama}`,
        meta: `${opt.alasan} · sisa 7 hari ${opt.sisa_rata7h ?? "-"}%`,
        evidence: plan.evidence || [],
        evidenceUi: plan.evidence_ui || [],
        confidence: plan.confidence,
        gate: plan.gate,
        model: plan.model,
        prompt_version: plan.prompt_version,
        batch_id: firstBatchId,
      });
    }
    for (const s of signalsState.items.slice(0, 3)) {
      const sid = s.signal_id || s.id || "signal";
      // Confidence sinyal diambil dari server bila ada; server signals belum
      // mengembalikan confidence per-baris (kontrak: hanya signal_id/source/
      // text/urgency/created_at) — pakai 0 = needs_review jujur sampai backend
      // m3_triage menyediakan skor. Jangan mengarang angka lama.
      const conf = 0;
      const ev = [`sinyal ${short(sid)}`, SOURCE_LABEL[s.source || ""] || s.source || "sinyal"];
      decisions.push({
        id: `signal-${sid}`,
        kind: "signal",
        title: `Tindak lanjut: ${s.text || "sinyal tanpa teks"}`,
        meta: `${SOURCE_LABEL[s.source || ""] || s.source || "-"} · ${URGENCY_LABEL[s.urgency || "medium"] || s.urgency} · ${s.created_at ? new Date(s.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : ""}`,
        evidence: ev,
        confidence: conf,
        gate: gateFor(conf, ev),
        signal: s,
        batch_id: firstBatchId,
      });
    }
  }

  const onFollowUp = async (s: Signal) => {
    const sid = s.signal_id || s.id;
    if (!sid || !firstBatchId) return;
    const idem = stableIdem(signalIdem);
    return guardedSubmit(sendingId === sid, (v) => setSendingId(v ? sid : null), async () => {
      try {
        await followUpSignal(firstBatchId, sid, { oleh: "owner", tindakan: "ditindaklanjuti" });
        setSignalMsg("Sinyal ditindaklanjuti. Jejak audit bertambah 1.");
        resetIdem(signalIdem);
      } catch (e) {
        setSignalMsg("Gagal menyimpan tindak lanjut. Coba lagi.");
      }
    }, () => setSignalMsg("Sedang mencatat. Tunggu sebentar."));
  };

  const onConfirmReview = async () => {
    if (!review || !firstBatchId) return;
    const action = reviewChoice; // terima | tolak | tunda | medis
    setSending(true); setReviewMsg(null);
    try {
      if (action === "tunda") {
        // AC-6: butuh bukti dulu -> Deferred (customer-facing, bukan error).
        setDeferred((d) => ({ ...d, [review.id]: "Ditunda: minta bukti tambahan" }));
        setReviewMsg("Ditunda: minta bukti tambahan.");
      } else if (action === "tolak") {
        // AC-7: menolak saran AI.
        setDeferred((d) => ({ ...d, [review.id]: "Ditunda: saran AI ditolak" }));
        setReviewMsg("Ditunda: saran AI ditolak.");
      } else if (review.kind === "signal" && review.signal?.signal_id) {
        const idem = stableIdem(signalIdem);
        await followUpSignal(firstBatchId, review.signal.signal_id, { oleh: "owner", tindakan: action });
        resetIdem(signalIdem);
        setConfirmCount((c) => c + 1);
        setReviewMsg("Tercatat.");
      } else if (review.kind === "menu") {
        // AC-3/AC-4: konfirmasi menu-plan tercatat. Backend menu-plan adalah usul AI
        // (advisory); konfirmasi owner dicatat lewat audit menu_plan_proposed saat fetch.
        // Chip rencana 10 hari hanya muncul setelah konfirmasi eksplisit di UI.
        setMenuConfirmed(true);
        setConfirmCount((c) => c + 1);
        setReviewMsg("Rencana ditetapkan (10 hari). Tercatat.");
      } else if (action === "medis") {
        await createIncident(firstBatchId, {
          reported_by: "owner",
          symptoms: [review.title],
          severity: "critical",
        });
        setConfirmCount((c) => c + 1);
        setReviewMsg("Insiden dibuka dan diteruskan ke petugas medis sesuai pengaturan eskalasi. Tercatat.");
      } else {
        setConfirmCount((c) => c + 1);
        setReviewMsg("Tercatat.");
      }
    } catch (e) {
      setReviewMsg("Gagal mencatat. Coba lagi.");
    } finally {
      setSending(false);
    }
  };

  const onRedistribute = async () => {
    if (!firstBatchId) return;
    // AC-12: tanpa verifikasi suhu sekali pun, backend 422 -> tampil pesan + tombol verifikasi.
    // Jangan optimistis ubah status sebelum POST sukses (webhook I5 jangan otomatis).
    setRedistMsg(null);
    try {
      await redistribute(firstBatchId, {
        jumlah_porsi: 40,
        penerima: "yayasan_al_hikmah",
        verifikasi_suhu: suhuVerified,
      });
      setRedistMsg("Dialihkan. Tercatat.");
    } catch (e) {
      if ((e as Error).message.includes("verifikasi_suhu")) {
        setRedistMsg("Verifikasi suhu dulu (48 °C belum diverifikasi petugas).");
      } else {
        setRedistMsg("Gagal mengalihkan. Coba lagi.");
      }
    }
  };

  const kpiQ4 = q4 !== null && q4 !== undefined ? `${q4}%` : "-";

  const aggItems = (aggState as { items: Array<{ school_id: string; sppg_id: string; batches: number; avg_q1: number | null; avg_q2: number | null; avg_q3: number | null; avg_q4: number | null; avg_total_persen: number | null; total_porsi: number }> }).items || [];

  return (
    <>
      <style>{dashboardCss}</style>
      <header>
        <strong className="brand-name"><img src="/logo-mark.png" alt="" width="24" height="24" style={{ borderRadius: "50%", verticalAlign: "-6px", marginRight: 8 }} />Meal QC · Owner</strong>
        <nav>
          <span className="owner-chips">
            <span className="chip tnum">{`${items.length} kiriman`}</span>
            <span className="chip tnum">{`Sisa Q4 ${kpiQ4}`}</span>
            <span className="chip tnum">{`Keputusan menunggu ${Math.max(0, decisions.length - confirmCount)}`}</span>
            <span className="chip tnum">{`Sinyal ${signalsTotal}`}</span>
            <span className="chip tnum">{`Diterima ${diterima}`}</span>
          </span>
          <button className={`btn${page === "keputusan" ? " primary" : ""}`} onClick={() => setPage("keputusan")}>Keputusan</button>
          <button className={`btn${page === "kelola" ? " primary" : ""}`} onClick={() => setPage("kelola")}>Kelola</button>
          <button className={`btn${page === "settings" ? " primary" : ""}`} onClick={() => setPage("settings")}>Pengaturan</button>
          <button className={`btn${page === "cctv" ? " primary" : ""}`} onClick={() => setPage("cctv")}>Pantau dapur</button>
          <Clock className="owner-clock" />
          <LangSwitch />
        </nav>
      </header>
      <main>
        {page === "cctv" ? (
          <>
            <h1>Pantau dapur</h1>
            <p className="hint">Gambar hanya untuk pemantauan, bukan bukti QC.</p>
            <CctvPage />
          </>
        ) : page === "controlroom" ? (
          <>
            <h1>Control-room cold-chain — per unit, severity, penerima</h1>
            <ControlRoomPanel />
          </>
        ) : page === "kelola" ? (
          <>
            <h1>Kelola operasional</h1>
            <p className="hint">Batch, triase, keputusan waste, invoice, menu plan, rute, jadwal, supplier, agregasi, insiden, lokasi, panel, prediksi. Hanya owner.</p>
            {batchMsg && <p className="hint" role="status">{batchMsg}</p>}

            <section className="card">
              <h2>Buat batch</h2>
              <label className="field"><span>SPPG</span><input value={batchForm.sppg_id} onChange={(e) => setBatchForm({ ...batchForm, sppg_id: e.target.value })} /></label>
              <label className="field"><span>Sekolah</span><input value={batchForm.school_id} onChange={(e) => setBatchForm({ ...batchForm, school_id: e.target.value })} /></label>
              <label className="field"><span>Tanggal</span><input type="date" value={batchForm.tanggal} onChange={(e) => setBatchForm({ ...batchForm, tanggal: e.target.value })} /></label>
              <label className="field"><span>Porsi</span><input type="number" value={batchForm.porsi} onChange={(e) => setBatchForm({ ...batchForm, porsi: Number(e.target.value) })} /></label>
              <button className="btn primary" onClick={() => void onCreateBatch()}>Buat batch</button>
              <h2>Detail & triase batch terpilih</h2>
              <button className="btn" onClick={() => void onDetail()}>Detail batch</button>{" "}
              <button className="btn" onClick={() => void onTriage()}>Triase AI</button>
              {detailOut && <p className="mono">{detailOut}</p>}
              {triageOut && <p className="mono">{triageOut}</p>}
            </section>

            <section className="card">
              <h2>Keputusan waste</h2>
              <label className="field"><span>Jenis</span>
                <select value={decForm.jenis} onChange={(e) => setDecForm({ ...decForm, jenis: e.target.value })}><option>revisi_menu</option><option>pertahankan_menu</option><option>perlu_data_tambahan</option></select>
              </label>
              <label className="field"><span>Dicatat oleh</span><input value={decForm.dicatat_oleh} onChange={(e) => setDecForm({ ...decForm, dicatat_oleh: e.target.value })} /></label>
              <label className="field"><span>Evidence ref (koma)</span><input value={decForm.evidence_ref} onChange={(e) => setDecForm({ ...decForm, evidence_ref: e.target.value })} /></label>
              <button className="btn" onClick={() => void onCreateDecision()}>Catat keputusan</button>{" "}
              <button className="btn" onClick={() => void onListDecisions()}>Muat keputusan</button>
              {decisionsList && <p className="mono">{decisionsList}</p>}
              <h2>Prediksi sisa (alias)</h2>
              <button className="btn" onClick={() => void onPredAlias()}>Muat prediksi waste/prediction</button>
              {predAliasOut && <p className="mono">{predAliasOut}</p>}
              <h2>Prediksi pasokan (eksperimen)</h2>
              <label className="field"><span>History (JSON)</span><input value={predHist} onChange={(e) => setPredHist(e.target.value)} placeholder='[{"q4":30}]' /></label>
              <button className="btn" onClick={() => void onPredict()}>Prediksi</button>
              {predOut && <p className="mono">{predOut}</p>}
            </section>

            <section className="card">
              <h2>Invoice (owner bayar & koreksi)</h2>
              <p className="hint">Sekolah tidak boleh membayar invoice; hanya owner.</p>
              <label className="field"><span>Invoice ID</span><input value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} /></label>
              <button className="btn primary" onClick={() => void onPay()}>Bayar</button>{" "}
              <button className="btn" onClick={() => void onCorrect()}>Koreksi</button>
              {invoiceMsg && <p className="hint" role="status">{invoiceMsg}</p>}
            </section>

            <section className="card">
              <h2>Menu plan (2 minggu)</h2>
              <label className="field"><span>SPPG</span><input value={menuPlanForm.sppg_id} onChange={(e) => setMenuPlanForm({ ...menuPlanForm, sppg_id: e.target.value })} /></label>
              <label className="field"><span>Hari sekolah</span><input type="number" value={menuPlanForm.hari_sekolah} onChange={(e) => setMenuPlanForm({ ...menuPlanForm, hari_sekolah: Number(e.target.value) })} /></label>
              <label className="field"><span>Budget max Rp</span><input type="number" value={menuPlanForm.budget_max_rp} onChange={(e) => setMenuPlanForm({ ...menuPlanForm, budget_max_rp: Number(e.target.value) })} /></label>
              <button className="btn primary" onClick={() => void onCreateMenuPlans()}>Buat plan</button>
              <label className="field"><span>Plan ID</span><input value={menuPlanId} onChange={(e) => setMenuPlanId(e.target.value)} /></label>
              <button className="btn" onClick={() => void onGetMenuPlan()}>Lihat plan</button>{" "}
              <button className="btn" onClick={() => void onExportMenuPlan()}>Export CSV</button>
              {menuPlanOut && <p className="mono">{menuPlanOut}</p>}
            </section>

            <section className="card">
              <h2>SPPG</h2>
              <button className="btn" onClick={() => void onListSppg()}>Muat SPPG</button>
              {sppgList.map((s) => <p key={String(s.id ?? s.nama)} className="hint">{String(s.nama ?? "")}</p>)}
              <label className="field"><span>Nama</span><input value={sppgForm.nama} onChange={(e) => setSppgForm({ ...sppgForm, nama: e.target.value })} /></label>
              <label className="field"><span>Alamat</span><input value={sppgForm.alamat} onChange={(e) => setSppgForm({ ...sppgForm, alamat: e.target.value })} /></label>
              <label className="field"><span>Kapasitas/hari</span><input type="number" value={sppgForm.kapasitas_per_hari} onChange={(e) => setSppgForm({ ...sppgForm, kapasitas_per_hari: Number(e.target.value) })} /></label>
              <button className="btn primary" onClick={() => void onCreateSppg()}>Tambah SPPG</button>
            </section>

            <section className="card">
              <h2>Rute SPPG</h2>
              <label className="field"><span>SPPG</span><input value={routeForm.sppg_id} onChange={(e) => setRouteForm({ ...routeForm, sppg_id: e.target.value })} /></label>
              <label className="field"><span>Supplier</span><input value={routeForm.supplier} onChange={(e) => setRouteForm({ ...routeForm, supplier: e.target.value })} /></label>
              <label className="field"><span>Sekolah (koma)</span><input value={routeForm.sekolah_ids} onChange={(e) => setRouteForm({ ...routeForm, sekolah_ids: e.target.value })} /></label>
              <button className="btn" onClick={() => void onGetRoute()}>Lihat rute</button>{" "}
              <button className="btn" onClick={() => void onPutRoute()}>Simpan rute</button>{" "}
              <button className="btn primary" onClick={() => void onOptimize()}>Optimize</button>
              {routeOut && <p className="mono">{routeOut}</p>}
              <h2>Jadwal SPPG</h2>
              <label className="field"><span>Tanggal</span><input type="date" value={schedForm.tanggal} onChange={(e) => setSchedForm({ ...schedForm, tanggal: e.target.value })} /></label>
              <label className="field"><span>Menu</span><input value={schedForm.menu} onChange={(e) => setSchedForm({ ...schedForm, menu: e.target.value })} /></label>
              <label className="field"><span>Porsi</span><input type="number" value={schedForm.porsi} onChange={(e) => setSchedForm({ ...schedForm, porsi: Number(e.target.value) })} /></label>
              <button className="btn primary" onClick={() => void onPutSchedule()}>Simpan jadwal</button>
              {schedMsg && <p className="hint" role="status">{schedMsg}</p>}
            </section>

            <section className="card">
              <h2>Eval supplier</h2>
              <label className="field"><span>Supplier ID</span><input value={evalForm.supplier_id} onChange={(e) => setEvalForm({ ...evalForm, supplier_id: e.target.value })} /></label>
              <select value={evalForm.hasil} onChange={(e) => setEvalForm({ ...evalForm, hasil: e.target.value })}><option>bersih</option><option>perlu_dicek</option><option>tidak_layak</option></select>
              <label className="field"><span>Catatan</span><input value={evalForm.catatan} onChange={(e) => setEvalForm({ ...evalForm, catatan: e.target.value })} /></label>
              <button className="btn primary" onClick={() => void onAddEval()}>Catat eval</button>
              <h2>Agregasi waste</h2>
              <button className="btn" onClick={() => void onAgg()}>Muat agregasi</button>{" "}
              <button className="btn" onClick={() => void onAggChart()}>Unduh chart</button>
              {aggOut && <p className="mono">{aggOut}</p>}
            </section>

            <section className="card">
              <h2>Insiden global & purge live</h2>
              <button className="btn" onClick={() => void onIncidents()}>Muat insiden</button>{" "}
              <button className="btn" onClick={() => void onPurge()}>Purge live</button>
              {incidentsOut && <p className="mono">{incidentsOut}</p>}
              <h2>Lokasi titik</h2>
              {locMsg && <p className="hint" role="status">{locMsg}</p>}
              <label className="field"><span>Kind</span>
                <select value={locForm.kind} onChange={(e) => setLocForm({ ...locForm, kind: e.target.value })}><option>sekolah</option><option>sppg</option><option>supplier</option></select>
              </label>
              <label className="field"><span>Ref ID</span><input value={locForm.ref_id} onChange={(e) => setLocForm({ ...locForm, ref_id: e.target.value })} /></label>
              <label className="field"><span>Lat</span><input type="number" step="any" value={locForm.lat} onChange={(e) => setLocForm({ ...locForm, lat: e.target.value })} /></label>
              <label className="field"><span>Lon</span><input type="number" step="any" value={locForm.lon} onChange={(e) => setLocForm({ ...locForm, lon: e.target.value })} /></label>
              <button className="btn primary" onClick={() => void onPutLoc()}>Simpan lokasi</button>
              <h2>Panel O01</h2>
              <button className="btn" onClick={() => void onPanelO01()}>Muat panel O01</button>
              {panelO01Out && <p className="mono">{panelO01Out}</p>}
            </section>
          </>
        ) : page === "settings" ? (
          <>
            <h1>Pengaturan batas</h1>
            <p>Batas ini dipakai sistem untuk semua dapur. Hanya owner yang bisa mengubahnya.</p>
            <SettingsPage />
          </>
        ) : (
          <>
            <h1>Keputusan pagi ini</h1>
            <p>Sisa ompreng Q1-Q4 dan sinyal lapangan. Hasil AI hanya saran; petugas tetap yang memutuskan.</p>

            {loading || error ? (
              <OwnerDashboard
                loading={loading}
                q4={null}
                q4Delta={null}
                kpi={{ kiriman: 0, menunggu: 0, sinyal: 0, diterima: 0 }}
                trend={{ points: [], loading: false, error: "Gagal memuat kiriman." }}
                decisions={[]}
                onReview={() => {}}
                agg={{ items: [], loading: false, error: null }}
                signalsState={{ items: [], loading: false, error: null }}
                onFollowUp={() => {}}
                sendingId={null}
                cold={{ suhu: null, dicatatPada: null, ambang: "belum diputuskan", loading: false, error: null }}
                audit={{ rows: [], chainOk: null, loading: false, error: null }}
                onVerifyAudit={() => {}}
                review={null}
                reviewChoice={reviewChoice}
                setReviewChoice={setReviewChoice}
                reviewMsg={error ? "Gagal memuat data. Coba lagi." : null}
                onConfirmReview={() => {}}
                onCloseReview={() => {}}
                sending={false}
                deferred={{}}
              />
            ) : (
              <>
                {signalMsg && <p className="hint" role="status">{signalMsg}</p>}
                <OwnerDashboard
                  loading={false}
                  q4={q4}
                  q4Delta={q4Delta}
                  kpi={{
                    kiriman: items.length,
                    menunggu: Math.max(0, decisions.length - confirmCount),
                    sinyal: signalsTotal,
                    diterima,
                  }}
                  trend={{ points: trendState.points, loading: trendState.loading, error: trendState.error }}
                  decisions={decisions}
                  onReview={(dec) => { const full = decisions.find((x) => x.id === dec.id); setReview(full as Decision); setReviewChoice("terima"); setReviewMsg(deferred[dec.id] || null); }}
                  agg={aggState}
                  signalsState={{
                    items: signalsState.items.map((s) => ({
                      id: s.signal_id || s.id || "",
                      source: SOURCE_LABEL[s.source || ""] || s.source || "-",
                      text: s.text || "(tanpa teks)",
                      urgency: s.urgency || "medium",
                      created_at: s.created_at ? new Date(s.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : undefined,
                    })),
                    loading: signalsState.loading,
                    error: signalsState.error,
                  }}
                  onFollowUp={(row) => {
                    const s = signalsState.items.find((x) => (x.signal_id || x.id) === row.id);
                    if (s) void onFollowUp(s);
                  }}
                  sendingId={sendingId}
                  cold={{
                    suhu: coldSuhu,
                    dicatatPada: coldDicatat,
                    ambang: coldState.data?.ambang_status || "belum diputuskan",
                    loading: coldState.loading,
                    error: coldState.error,
                  }}
                  audit={auditState}
                  onVerifyAudit={() => { setSelected(null); setTimeout(() => setSelected(firstBatchId), 0); }}
                  review={review}
                  reviewChoice={reviewChoice}
                  setReviewChoice={setReviewChoice}
                  reviewMsg={reviewMsg}
                  onConfirmReview={() => void onConfirmReview()}
                  onCloseReview={() => setReview(null)}
                  sending={sending}
                  deferred={deferred}
                />
                <section className="card" aria-label="Pilih kiriman">
                  <h2>Kiriman</h2>
                  {items.map((b) => (
                    <button key={b.batch_id} className={`btn batch-pick${b.batch_id === firstBatchId ? " primary" : ""}`} onClick={() => setSelected(b.batch_id)}>
                      {`${b.school_id} · ${b.tanggal || ""} · ${STATUS_LABEL[b.status || ""] || b.status} · ${b.porsi ?? ""} ompreng · ${short(b.batch_id)}`}
                    </button>
                  ))}
                </section>

                <section className="card">
                  <h2>Menu dua mingguan: usulan AI (saran)</h2>
                  <MenuPlanPanel plan={menuState.data} loading={menuState.loading} error={menuState.error} onRetry={() => setSelected(firstBatchId)} />
                  {menuConfirmed && (
                    <p className="hint" role="status"><span className="badge ok">Rencana 10 hari ditetapkan</span> oleh owner.</p>
                    )}
                </section>

                <section className="card">
                  <h2>Dasar keputusan</h2>
                  <p className="hint">Bahan: sisa 7 hari, keluhan, dan biaya di samping usulan, supaya keputusan tidak buta.</p>
                  {menuState.data?.sisa_rata7h && (
                    <table>
                      <thead><tr><th>Kuadran</th><th>Rata-rata 7 hari</th><th>Kiriman</th></tr></thead>
                      <tbody>
                        <tr><td>Q1</td><td><MenuBar value={menuState.data.sisa_rata7h.Q1} /> {menuState.data.sisa_rata7h.Q1 ?? "-"}%</td><td rowSpan={4}>{menuState.data.sisa_rata7h.n_batches ?? 0}</td></tr>
                        <tr><td>Q2</td><td><MenuBar value={menuState.data.sisa_rata7h.Q2} /> {menuState.data.sisa_rata7h.Q2 ?? "-"}%</td></tr>
                        <tr><td>Q3</td><td><MenuBar value={menuState.data.sisa_rata7h.Q3} /> {menuState.data.sisa_rata7h.Q3 ?? "-"}%</td></tr>
                        <tr><td>Q4</td><td><MenuBar value={menuState.data.sisa_rata7h.Q4} /> {menuState.data.sisa_rata7h.Q4 ?? "-"}%</td></tr>
                      </tbody>
                    </table>
                  )}
                  <p className="hint">{`Keluhan: ${menuState.data?.signals_count ?? signalsState.items.length} sinyal · Biaya/porsi: ${menuState.data?.options[0]?.biaya_per_porsi ?? "-"}`}</p>
                </section>

                <section className="card">
                  <h2>Pengalihan sisa (tidak otomatis)</h2>
                  <p className="hint">Sisa hanya dialihkan setelah suhu diverifikasi petugas. Sisa piring bukan otomatis layak donasi.</p>
                  <label>
                    <input type="checkbox" checked={suhuVerified} onChange={(e) => setSuhuVerified(e.target.checked)} /> Suhu telah diverifikasi petugas
                  </label>
                  <button className="btn" disabled={!firstBatchId} onClick={() => void onRedistribute()}>Alihkan 40 ke Yayasan Al-Hikmah</button>
                  {redistMsg && <p className="hint" role="status">{redistMsg}</p>}
                  {!suhuVerified && redistMsg?.includes("Verifikasi suhu") && (
                    <button className="btn" onClick={() => setSuhuVerified(true)}>Verifikasi sekarang</button>
                  )}
                </section>

                <p className="hint">Hasil AI hanya saran. Setiap angka punya bukti; keputusan tetap di tangan petugas.</p>

                {nlEnabled && (
                  <section className="card nl-card" aria-label="Tanya data sisa">
                    <h2>Tanya data sisa (Eksperimen · data simulasi)</h2>
                    <input aria-label="Pertanyaan" placeholder="mis. berapa % sisa Q4 untuk kiriman ini?" value={nlQ} onChange={(e) => setNlQ(e.target.value)} />
                    <button className="btn" disabled={!nlQ.trim()} onClick={() => { void askNl(nlQ, firstBatchId).then((r) => setNlMsg(r.jawaban)).catch(() => setNlMsg("Pertanyaan belum bisa dijawab. Coba lagi.")); }}>
                      Tanya
                    </button>
                    {nlMsg && <p role="status">{nlMsg}</p>}
                  </section>
                )}

                {supplierEnabled && <SupplierDashboard />}
                <section className="card" aria-label="Panel evidence O01">
                  <h2>Panel evidence O01</h2>
                  <p className="hint">Empat kartu bukti Q1-Q4 (kuadran, bukan kuartil). Sinyal bukan bukti selera.</p>
                  <WastePanel batchId={firstBatchId} panel={panelState.panel as { cards: never[]; status: string } | null} loading={panelState.loading} error={panelState.error} />
                </section>
                <section className="card" aria-label="Prediksi sisa">
                  <h2>Prediksi sisa</h2>
                  <WastePredictionCard pred={predState.pred} loading={predState.loading} error={predState.error} disabled={predState.disabled} />
                </section>
                <section className="card" aria-label="Tren sisa 7 hari (tabel)">
                  <h2>Tren sisa 7 hari (tabel)</h2>
                  {trendState.loading ? <p className="hint">Memuat tren…</p> : trendState.error ? <p className="hint">Gagal memuat tren.</p> : <WasteTrendChart points={trendState.points} />}
                </section>
              </>
            )}
          </>
        )}
      </main>
      <AppFooter />
    </>
  );
}
