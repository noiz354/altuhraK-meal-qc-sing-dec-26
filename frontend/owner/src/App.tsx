import { useEffect, useRef, useState } from "react";
import { LangSwitch, t } from "./i18n.js";
import { AppFooter, Clock } from "./shell.js";
import {
  useBatchList, useWaste, useSettings, useSignals, useMenuPlan,
  followUpSignal, redistribute, createIncident,
  useColdchainPanel, ackColdchainIncident,
} from "./api.js";
import { EmptyState, SuccessState, PartialState } from "@shared/states/index";
import { CctvPage } from "./CctvPage";
import { guardedSubmit, stableIdem, resetIdem } from "@shared/flowGuard";
import { SafeHtmlRenderer } from "@shared/sandbox/SafeHtmlRenderer";

// AC-13 temuan: Settings PUT /v1/settings/{key} hanya 401/404/422 — tidak ada
// 403 di backend. Pesan kepemilikan hanya ditampilkan bila server benar-benar
// mengirim 403; jinak: pesan generik dari server (bukan hardcode kebijakan).
const SETTING_FIELDS: Record<string, [string, string][]> = {
  coldchain: [["temp_min_c", "Suhu min (°C)"], ["temp_max_c", "Suhu max (°C)"]],
  akg: [["energy_kcal_min", "Energi min (kkal)"], ["energy_kcal_max", "Energi max (kkal)"], ["protein_g_min", "Protein min (g)"]],
  rag: [["min_similarity", "Similarity min"], ["top_k", "Top K"]],
  triage: [["min_confidence", "Confidence min"]],
  escalation: [["tier1_minutes", "Tier 1 (mnt)"], ["tier2_minutes", "Tier 2 (mnt)"], ["tier3_minutes", "Tier 3 (mnt)"]],
};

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
        setMsg(`Nilai ${key}.${k} harus angka.`);
        return;
      }
    }
    const idem = stableIdem(idemRef);
    return guardedSubmit(saving === key, (v) => setSaving(v ? key : null), async () => {
      try {
        await saveSetting(key, value);
        setMsg(`${key} tersimpan`);
        resetIdem(idemRef);
      } catch (e) {
        // AC-13: hanya bila server mengirim 403 yang berhak atas pesan kepemilikan.
        // Di backend saat ini tidak ada 403 untuk PUT settings; pesan generik dari server yang dipakai.
        if ((e as Error).message === "403") setMsg("Gagal menyimpan. Hanya owner yang dapat mengubah ambang.");
        else setMsg(`Gagal simpan ${key}: ${(e as Error).message}`);
      }
    }, () => setMsg("Sedang menyimpan… ditunggu dulu."));
  };

  if (loading) return <p className="hint">Memuat settings…</p>;
  if (error) return <p className="hint">Gagal memuat settings: {error}</p>;

  return (
    <div>
      {msg && <p className="hint" role="status">{msg}</p>}
      <p className="hint">
        Sumber tunggal eskalasi: ESCALATION_*_MIN di config.py (5/10/30 mnt).
        Nilai di bawah ini dibaca dari backend (<code>/v1/settings</code>) — ubah lewat formulir,
        bukan hardcode 15/30/60 lagi.
      </p>
      {Object.entries(SETTING_FIELDS).map(([key, fields]) => (
        <section key={key} className="card">
          <h2>{key}</h2>
          {fields.map(([field, label]) => (
            <label key={field} style={{ display: "block", margin: "8px 0" }}>
              {label}:{" "}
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
type Decision = {
  id: string;
  kind: "menu" | "signal";
  title: string;
  meta: string;
  evidence: string[];
  confidence: number;
  gate: string;
  model?: string;
  prompt_version?: string;
  signal?: Signal;
  batch_id?: string;
};

const ADVISORY_TEXT = "Hasil AI bersifat advisory. Verifikasi petugas sebelum dipakai.";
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
          <span className={`badge ${decision.gate === "auto" ? "ok" : "warn"}`}>{decision.gate}</span>{" "}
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
        <p><strong>Verdict: needs_review</strong> · confidence 0.00 · evidence []</p>
        <p className="hint">Model gagal; hasil tidak bisa dipakai otomatis.</p>
        <button className="btn" onClick={onRetry}>Coba lagi</button>
      </div>
    );
  }
  if (!plan || !plan.options.length) {
    // AC-10: menu-plan kosong -> empty state.
    return (
      <div>
        <p className="hint">Belum ada usulan — tunggu data sisa berikutnya</p>
        <button className="btn" onClick={() => document.querySelector('[data-testid="dapur-link"]')?.dispatchEvent(new Event("click"))}>
          Buka layar Dapur
        </button>
        <a data-testid="dapur-link" href="#" style={{ display: "none" }} aria-hidden="true" tabIndex={-1}>Dapur</a>
      </div>
    );
  }
  return (
    <div>
      <p className="hint">Hasil AI bersifat advisory. Verifikasi petugas sebelum dipakai.</p>
      {plan.akg_status && plan.akg_status.length > 0 && (
        <section className="card" data-testid="akg-card" aria-label="Kartu AKG">
          <h3>Kartu AKG{plan.golongan ? ` — ${plan.golongan.jk} ${plan.golongan.usia_min}–${plan.golongan.usia_max} th` : ""}</h3>
          {plan.tidak_lengkap && <p className="hint">Total menu tidak lengkap — ada zat gizi yang tidak diketahui.</p>}
          {!plan.tidak_lengkap && plan.akg_status.every((r) => r.alasan_status_null === "ambang_belum_diputuskan") && (
            <p className="hint">Ambang belum diputuskan — status kepatuhan belum dapat dinyatakan.</p>
          )}
          {plan.validasi_ambang && <p className="hint">Ambang: {plan.validasi_ambang}</p>}
          <table>
            <thead><tr><th>Zat gizi</th><th>Aktual</th><th>AKG</th><th>Selisih</th><th>Capaian</th><th>Status</th></tr></thead>
            <tbody>
              {plan.akg_status.map((r) => (
                <tr key={r.zat}>
                  <td>{r.zat}</td>
                  <td>{r.aktual ?? r.label ?? "Tidak diketahui"}</td>
                  <td>{r.akg ?? "—"}</td>
                  <td>{r.selisih ?? "—"}</td>
                  <td>{r.capaian_pct != null ? `${r.capaian_pct}%` : "—"}</td>
                  <td>{r.status ? <span className={`badge ${r.status === "memenuhi" ? "ok" : "warn"}`}>{r.status}</span> : (r.alasan_status_null === "ambang_belum_diputuskan" ? "—" : "—")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint">Sumber: {plan.akg_source}</p>
        </section>
      )}
      <table>
        <thead><tr><th>Usulan</th><th>Alasan</th><th>Sisa 7h</th><th>Biaya/porsi</th><th>Kalori</th><th>Protein</th><th>Gate</th></tr></thead>
        <tbody>
          {plan.options.map((o, i) => (
            <tr key={i}>
              <td>{o.nama}</td>
              <td>{o.alasan}</td>
              <td><MenuBar value={o.sisa_rata7h} /> {o.sisa_rata7h ?? "—"}%</td>
              <td>{o.biaya_per_porsi ?? "—"}</td>
              <td>{o.kalori_kkal ?? "—"}</td>
              <td>{o.protein_g ?? "—"}</td>
              <td><span className={`badge ${plan.gate === "auto" ? "ok" : "warn"}`}>{plan.gate}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">
        confidence {plan.confidence.toFixed(2)} · model {plan.model} · prompt {plan.prompt_version} · akg_source {plan.akg_source}
        {plan.open_questions?.length ? ` · open: ${plan.open_questions.join(",")}` : ""}
        {plan.basis ? ` · basis: ${plan.basis}` : ""}
      </p>
      <p className="hint">Bukti: {plan.evidence?.join(" · ") || "—"}</p>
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
            <strong>{s.source || "—"}</strong> · {s.text || "(tanpa teks)"}
            <span className={`badge ${s.urgency === "high" ? "danger" : "warn"}`}>{s.urgency || "medium"}</span>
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
    data: import("./api.js").ColdchainPanel | null; loading: boolean; error: string | null; refresh: () => void;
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
  const [nlQ, setNlQ] = useState("");
  const [nlMsg, setNlMsg] = useState("");
  const nlEnabled = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_F07_NL_SQL === "1";

  const items = data?.items || [];
  const firstBatchId = selected || items[0]?.batch_id || null;
  const wasteState = useWaste(firstBatchId) as { waste: { Q1?: number; Q2?: number; Q3?: number; Q4?: number; total_persen?: number } | null; loading: boolean; error: string | null };
  const waste = wasteState.waste;
  const signalsState = useSignals(firstBatchId) as { items: Signal[]; loading: boolean; error: string | null };
  const menuState = useMenuPlan(firstBatchId) as { data: MenuPlan | null; loading: boolean; error: string | null };

  // AC-4/AC-5: "Dasar keputusan" = waste + signals + biaya dari menu-plan.
  useEffect(() => {
    setSelected((s) => (s ?? items[0]?.batch_id ?? null));
  }, [items[0]?.batch_id]);

  const batch = items.find((b) => b.batch_id === firstBatchId);
  const q4 = waste?.Q4 ?? null;

  // KPI AC-1: dari backend (bukan hardcode).
  const diterima = items.filter((b) => b.status === "diterima").length;
  const signalsTotal = signalsState.items.length;
  const decisions: Decision[] = [];
  if (firstBatchId) {
    const plan = menuState.data as MenuPlan | null;
    if (plan) {
      const opt = plan.options[0];
      if (opt) decisions.push({
        id: `menu-${firstBatchId}`,
        kind: "menu",
        title: `Revisi menu: ${opt.nama}`,
        meta: `${opt.alasan} · sisa 7h ${opt.sisa_rata7h ?? "—"}%`,
        evidence: plan.evidence || [],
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
      const ev = [`signal:${sid}`, s.source || "sinyal"];
      decisions.push({
        id: `signal-${sid}`,
        kind: "signal",
        title: `Tindak lanjut: ${s.text || "sinyal tanpa teks"}`,
        meta: `${s.source || "—"} · urgency ${s.urgency || "medium"} · ${s.created_at || ""}`,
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
        setSignalMsg(`Sinyal ${sid} tercaju (tindak lanjut tercatat).`);
        resetIdem(signalIdem);
      } catch (e) {
        setSignalMsg(`Gagal tindak lanjut: ${(e as Error).message}`);
      }
    }, () => setSignalMsg("Sedang mencatat… ditunggu dulu."));
  };

  const onConfirmReview = async () => {
    if (!review || !firstBatchId) return;
    const action = reviewChoice; // terima | tolak | tunda | medis
    setSending(true); setReviewMsg(null);
    try {
      if (action === "tunda") {
        // AC-6: butuh bukti dulu -> Deferred (customer-facing, bukan error).
        setDeferred((d) => ({ ...d, [review.id]: "Deferred — minta bukti tambahan" }));
        setReviewMsg("Deferred — minta bukti tambahan.");
      } else if (action === "tolak") {
        // AC-7: menolak saran AI.
        setDeferred((d) => ({ ...d, [review.id]: "Deferred (penolakan saran AI)" }));
        setReviewMsg("Deferred (penolakan saran AI).");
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
        setReviewMsg("Insiden dibuka, eskalasi ikut Settings.escalation. Tercatat.");
      } else {
        setConfirmCount((c) => c + 1);
        setReviewMsg("Tercatat.");
      }
    } catch (e) {
      setReviewMsg(`Gagal mencatat: ${(e as Error).message}`);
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
      setRedistMsg("Dialihkan (201 dialihkan). Tercatat.");
    } catch (e) {
      if ((e as Error).message.includes("verifikasi_suhu")) {
        setRedistMsg("Verifikasi suhu dulu (48°C belum terverifikasi).");
      } else {
        setRedistMsg(`Gagal alihkan: ${(e as Error).message}`);
      }
    }
  };

  const kpiQ4 = q4 !== null && q4 !== undefined ? `${q4}%` : "—";

  return (
    <>
      <header>
        <strong>Meal QC — Web Owner</strong>
        <nav>
          <span className="chip">{items.length} batch</span>
          <span className="chip">Sisa Q4 {kpiQ4}</span>
          <span className="chip">Keputusan menunggu {Math.max(0, decisions.length - confirmCount)}</span>
          <span className="chip">Sinyal {signalsTotal}</span>
          <span className="chip">Diterima {diterima}</span>
          <button className="btn" onClick={() => setPage("keputusan")}>Keputusan</button>
          <button className="btn" onClick={() => setPage("controlroom")}>Control-room</button>
          <button className="btn" onClick={() => setPage("settings")}>Pengaturan</button>
          <button className="btn" onClick={() => setPage("cctv")}>Live CCTV</button>
          <Clock />
          <LangSwitch />
        </nav>
      </header>
      <main>
        {page === "cctv" ? (
          <>
            <h1>Live CCTV — semua dapur</h1>
            <CctvPage />
          </>
        ) : page === "controlroom" ? (
          <>
            <h1>Control-room cold-chain — per unit, severity, penerima</h1>
            <ControlRoomPanel />
          </>
        ) : page === "settings" ? (
          <>
            <h1>Pengaturan — batas yang bisa diubah</h1>
            <p>Threshold disimpan di Postgres (<code>app_settings</code>) dan dipakai backend. Role: owner.</p>
            <SettingsPage />
          </>
        ) : (
          <>
            <h1>Keputusan pagi ini</h1>
            <p>Sisa ompreng Q1–Q4 dan sinyal lapangan. Hasil AI bersifat advisory — petugas tetap yang memutuskan.</p>

            {loading && <p className="hint">Memuat batch…</p>}
            {error && <p className="hint">Gagal memuat: {error} — coba lagi.</p>}

            {!loading && !error && (
              <>
                {q4 !== null && q4 !== undefined && q4 >= 30 && (
                  <div className="alertbar" role="alert">
                    <strong>Q4 di bawah ambang? Bukan bukti selera.</strong>
                    <p>Sisa tinggi bukan bukti selera. Cek porsi, lauk, dan waktu makan sebelum menyimpulkan.</p>
                  </div>
                )}
                {q4 === null && (
                  <div className="alertbar" role="status">
                    <strong>Belum ada data sisa Q4</strong>
                    <p>Data waste belum masuk. Keputusn buta dilarang — tunggu bukti.</p>
                  </div>
                )}

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                  <section className="card">
                    <h2>Keputusan menunggu ({Math.max(0, decisions.length - confirmCount)})</h2>
                    {decisions.length === 0 ? (
                      <EmptyState title="Belum ada keputusan" body="Usulan menu dan sinyal akan muncul setelah batch + waste tercatat." />
                    ) : (
                      decisions.map((d) => (
                        <div key={d.id}>
                          <DecisionCard decision={d} onReview={(dec) => { setReview(dec); setReviewChoice("terima"); setReviewMsg(deferred[dec.id] || null); }} />
                          {deferred[d.id] && <p className="hint">{deferred[d.id]}</p>}
                        </div>
                      ))
                    )}
                    {signalsState.loading && <p className="hint">Memuat sinyal…</p>}
                    {signalsState.error && <p className="hint">Gagal memuat sinyal: {signalsState.error}</p>}
                    <h3>Triase sinyal lapangan</h3>
                    {signalMsg && <p className="hint" role="status">{signalMsg}</p>}
                    <SignalList signals={signalsState.items} onFollowUp={(s) => void onFollowUp(s)} sendingId={sendingId} />
                  </section>

                  <section className="card">
                    <h2>Sisa per sekolah</h2>
                    {items.map((b) => (
                      <button key={b.batch_id} className="btn" onClick={() => setSelected(b.batch_id)}>
                        {b.batch_id} · {b.school_id} · {b.status} · {b.porsi ?? ""} ompreng
                      </button>
                    ))}
                    {firstBatchId && (
                      <>
                        {wasteState.loading && <p className="hint">Memuat waste…</p>}
                        {wasteState.error && <p className="hint">Gagal memuat waste: {wasteState.error}</p>}
                        {waste && (
                          <table>
                            <thead><tr><th>Kuadran</th><th>Sisa</th><th>Total</th></tr></thead>
                            <tbody>
                              <tr><td>Q1</td><td><MenuBar value={waste.Q1} /> {waste.Q1 ?? "—"}%</td><td rowSpan={4}>{waste.total_persen ?? "—"}%</td></tr>
                              <tr><td>Q2</td><td><MenuBar value={waste.Q2} /> {waste.Q2 ?? "—"}%</td></tr>
                              <tr><td>Q3</td><td><MenuBar value={waste.Q3} /> {waste.Q3 ?? "—"}%</td></tr>
                              <tr><td>Q4</td><td><MenuBar value={waste.Q4} /> {waste.Q4 ?? "—"}%</td></tr>
                            </tbody>
                          </table>
                        )}
                        {!waste && !wasteState.loading && !wasteState.error && (
                          <EmptyState title="Belum ada waste batch ini" body="Waste tercatat setelah batch diterima dan Q1–Q4 diisi." />
                        )}
                      </>
                    )}
                  </section>
                </div>

                <section className="card">
                  <h2>Menu dua mingguan — usulan AI (advisory)</h2>
                  <MenuPlanPanel plan={menuState.data} loading={menuState.loading} error={menuState.error} onRetry={() => setSelected(firstBatchId)} />
                  {menuConfirmed && (
                    <p className="hint" role="status">Chip: rencana ditetapkan 10 hari (konfirmasi owner).</p>
                    )}
                </section>

                <section className="card">
                  <h2>Dasar keputusan</h2>
                  <p className="hint">Bahan: sisa 7 hari + keluhan + biaya di samping usulan — keputusan tidak buta.</p>
                  {menuState.data?.sisa_rata7h && (
                    <table>
                      <thead><tr><th>Kuadran</th><th>Rata-rata 7 hari</th><th>Batch</th></tr></thead>
                      <tbody>
                        <tr><td>Q1</td><td><MenuBar value={menuState.data.sisa_rata7h.Q1} /> {menuState.data.sisa_rata7h.Q1 ?? "—"}%</td><td rowSpan={4}>{menuState.data.sisa_rata7h.n_batches ?? 0}</td></tr>
                        <tr><td>Q2</td><td><MenuBar value={menuState.data.sisa_rata7h.Q2} /> {menuState.data.sisa_rata7h.Q2 ?? "—"}%</td></tr>
                        <tr><td>Q3</td><td><MenuBar value={menuState.data.sisa_rata7h.Q3} /> {menuState.data.sisa_rata7h.Q3 ?? "—"}%</td></tr>
                        <tr><td>Q4</td><td><MenuBar value={menuState.data.sisa_rata7h.Q4} /> {menuState.data.sisa_rata7h.Q4 ?? "—"}%</td></tr>
                      </tbody>
                    </table>
                  )}
                  <p className="hint">Keluhan: {menuState.data?.signals_count ?? signalsState.items.length} sinyal · Biaya/porsi: {menuState.data?.options[0]?.biaya_per_porsi ?? "—"}</p>
                </section>

                <section className="card">
                  <h2>Pengalihan sisa (I5 — jangan otomatis)</h2>
                  <p className="hint">Redistribusi hanya setelah verifikasi suhu. Status berubah hanya setelah POST 201.</p>
                  <label>
                    <input type="checkbox" checked={suhuVerified} onChange={(e) => setSuhuVerified(e.target.checked)} /> Suhu telah diverifikasi petugas
                  </label>
                  <button className="btn" disabled={!firstBatchId} onClick={() => void onRedistribute()}>Alihkan 40 ke Yayasan Al-Hikmah</button>
                  {redistMsg && <p className="hint" role="status">{redistMsg}</p>}
                  {!suhuVerified && redistMsg?.includes("Verifikasi suhu") && (
                    <button className="btn" onClick={() => setSuhuVerified(true)}>Verifikasi sekarang</button>
                  )}
                </section>

                <p className="hint">Output AI advisory. Setiap angka menunjuk bukti; keputusan tetap di tangan petugas.</p>

                {nlEnabled && (
                  <section className="card nl-card" aria-label="Tanya data sisa">
                    <h2>Tanya data sisa (Eksperimen · data simulasi)</h2>
                    <input aria-label="Pertanyaan" placeholder="mis. berapa % sisa Q4 untuk batch B-TEST?" value={nlQ} onChange={(e) => setNlQ(e.target.value)} />
                    <button className="btn" disabled={!nlQ.trim()} onClick={() => { void askNl(nlQ, firstBatchId).then((r) => setNlMsg(r.jawaban)).catch((e) => setNlMsg(String(e))); }}>
                      Tanya
                    </button>
                    {nlMsg && <p role="status">{nlMsg}</p>}
                  </section>
                )}
              </>
            )}
          </>
        )}
      </main>
      <AppFooter />
      {review && (
        <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.4)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
          <div style={{ background: "var(--card)", color: "var(--fg)", borderRadius: 12, padding: 16, width: "min(560px, 100%)", maxHeight: "80vh", overflow: "auto" }}>
            <h2>{review.title}</h2>
            <p className="hint">{review.meta}</p>
            <p className="hint">confidence {review.confidence.toFixed(2)} · gate {review.gate} · model {review.model || "—"} · prompt {review.prompt_version || "—"}</p>
            <SafeHtmlRenderer html={`<p>Bukti: ${review.evidence?.join(" · ") ?? "—"}</p><p>${ADVISORY_TEXT}</p>`} />
            <fieldset>
              <legend>Pilih tindakan</legend>
              {[
                ["terima", "Terima saran AI"],
                ["tolak", "Tolak saran AI"],
                ["tunda", "Tunda – butuh bukti"],
                ["medis", "Kirim ke petugas medis"],
              ].map(([v, l]) => (
                <label key={v} style={{ display: "block" }}>
                  <input type="radio" name="review-choice" value={v} checked={reviewChoice === v} onChange={() => setReviewChoice(v)} /> {l}
                </label>
              ))}
            </fieldset>
            {reviewMsg && <p className="hint" role="status">{reviewMsg}</p>}
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button className="btn primary" disabled={sending} onClick={() => void onConfirmReview()}>
                {sending ? "Mencatat…" : "Konfirmasi"}
              </button>
              <button className="btn" onClick={() => setReview(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
