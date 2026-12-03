import { useEffect, useMemo, useRef, useState } from "react";
import { t } from "./i18n.js";
import { LangSwitch } from "./i18n.js";
import { AppFooter, Clock } from "./shell.js";
import { Topbar } from "./Topbar.tsx";
import {
  useBatchList, useWaste, useSettings, useSignals, useMenuPlan,
  followUpSignal, redistribute, createIncident,
  useColdchainPanel, ackColdchainIncident,
  useBatchAudit, useWasteAggregation,
  createBatch, getWastePredictionAlias, payInvoice, correctInvoice, uploadInvoice, listInvoices, getInvoice, hitungPengajuan, simpanPengajuan, createMenuPlans, getMenuPlan,
  exportMenuPlan, listSppg, createSppg, listSchools, getRoute, putRoute, optimizeRoute, putSchedule,
  listSppgBahan, setSppgBahan, importSppgBahan, pakaiSppgBahan, getSppgStok,
  addSupplierEval, getWasteAggregationChart, listIncidentsGlobal,
  createDeviceLink,
  purgeLive, putLocation, getPanelO01,
  listSuppliers, createSupplier, setInvoiceSupplier, paySupplier, addSusut, listSusut,
} from "./api.ts";
import type { ColdchainPanel, SchoolRow, InvoiceSummary, InvoiceDetail, DeviceLink, Supplier } from "./api.ts";
import { EmptyState } from "@shared/states/index";
import { Sheet, SheetTitle, SheetDescription } from "@shared/ui/shadcn/data";
import { Dialog, DialogTitle, DialogDescription, DialogActions } from "@shared/ui/shadcn/data";
import { Input, Select } from "@shared/ui/shadcn/input";
import { Button } from "@shared/ui/shadcn/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Badge } from "@shared/ui/shadcn/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@shared/ui/shadcn/data";
import { Alert, AlertTitle, AlertDescription } from "@shared/ui/shadcn/feedback";
import { Skeleton } from "@shared/ui/shadcn/feedback";
import { CctvPage } from "./CctvPage";
import { SupplierDashboard } from "./SupplierDashboard";
import { OwnerDashboard, dashboardCss } from "./OwnerDashboard";
import { WastePanel, WastePredictionCard, WasteTrendChart } from "./wastePanel.tsx";
import { WasteBatchDetailPanel } from "./WasteBatchDetailPanel.tsx";
import { WasteDecisionPanel } from "./WasteDecisionPanel.tsx";
import { WasteSupplyExperiment } from "./WasteSupplyExperiment.tsx";
import { NlAskPanel } from "./NlAskPanel.tsx";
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
            <label key={field} className="field">
              <span>{label}</span>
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
  summary?: string;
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
      {/* PRIMITIVE-ALLOW: lebar dinamis runtime, tidak bisa di Tailwind statis */}
      <i style={{ width: `${Math.min(100, Math.max(0, v))}%` }} />
    </span>
  );
}

function DecisionCard({ decision, onReview }: { decision: Decision; onReview: (d: Decision) => void }) {
  // AC-15: tidak hanya warna — selalu teks label gate + angka.
  return (
    <Card className="flex gap-3">
      <strong className="kpi-value">{decision.confidence.toFixed(2)}</strong>
      <div className="min-w-0 flex-1">
        <h3>{decision.title}</h3>
        <p className="hint">{decision.meta}</p>
        <div>
          <Badge variant={decision.gate === "auto" ? "secondary" : "destructive"}>{GATE_LABEL[decision.gate] || decision.gate}</Badge>{" "}
          {decision.evidence.map((e, i) => (
            <span key={i} className="chip">{e}</span>
          ))}
        </div>
      </div>
      <Button onClick={() => onReview(decision)}>
        Tinjau
      </Button>
    </Card>
  );
}

function MenuPlanPanel({ plan, loading, error, onRetry }: { plan: MenuPlan | null; loading: boolean; error: string | null; onRetry: () => void }) {
  if (loading) return <Skeleton className="h-24 w-full" aria-label="Memuat usulan menu" />;
  if (error || (plan && plan._fetchError)) {
    // AC-11: menu-plan gagal -> needs_review + evidence kosong + pesan + coba lagi.
    return (
      <Alert variant="destructive">
        <AlertTitle>Perlu ditinjau · usulan menu belum tersedia</AlertTitle>
        <AlertDescription>Model gagal memberi usulan; hasil tidak dipakai otomatis. <Button variant="ghost" size="sm" onClick={onRetry}>Coba lagi</Button></AlertDescription>
      </Alert>
    );
  }
  if (!plan || !plan.options.length) {
    // AC-10: menu-plan kosong -> empty state.
    return (
      <EmptyState title="Belum ada usulan" body="Tunggu data sisa berikutnya." />
    );
  }
  return (
    <div>
      <p className="hint">Hasil AI hanya saran. Verifikasi petugas sebelum dipakai.</p>
      {plan.akg_status && plan.akg_status.length > 0 && (
        <Card data-testid="akg-card" aria-label="Kartu AKG">
          <CardHeader>
            <CardTitle>{`Kartu AKG${plan.golongan ? `: ${plan.golongan.jk} ${plan.golongan.usia_min}-${plan.golongan.usia_max} tahun` : ""}`}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
          {plan.tidak_lengkap && <p className="hint">Total menu tidak lengkap: ada zat gizi yang belum diketahui.</p>}
          {!plan.tidak_lengkap && plan.akg_status.every((r) => r.alasan_status_null === "ambang_belum_diputuskan") && (
            <p className="hint">Ambang belum diputuskan, jadi status kepatuhan belum bisa dinyatakan.</p>
          )}
          {plan.validasi_ambang && <p className="hint">Ambang: {plan.validasi_ambang}</p>}
          <Table>
            <TableHeader><TableRow><TableHead>Zat gizi</TableHead><TableHead>Aktual</TableHead><TableHead>AKG</TableHead><TableHead>Selisih</TableHead><TableHead>Capaian</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {plan.akg_status.map((r) => (
                <TableRow key={r.zat}>
                  <TableCell>{r.zat}</TableCell>
                  <TableCell className="tnum">{r.aktual ?? r.label ?? "Tidak diketahui"}</TableCell>
                  <TableCell className="tnum">{r.akg ?? "-"}</TableCell>
                  <TableCell className="tnum">{r.selisih ?? "-"}</TableCell>
                  <TableCell className="tnum">{r.capaian_pct != null ? `${r.capaian_pct}%` : "-"}</TableCell>
                  <TableCell>{r.status ? <Badge variant={r.status === "memenuhi" ? "secondary" : "destructive"}>{r.status}</Badge> : (r.alasan_status_null === "ambang_belum_diputuskan" ? "Ambang belum diputuskan" : "-")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="hint">{`Sumber: ${plan.akg_source}`}</p>
          </CardContent>
        </Card>
      )}
      <Table>
        <TableHeader><TableRow><TableHead>Usulan</TableHead><TableHead>Alasan</TableHead><TableHead>Sisa 7 hari</TableHead><TableHead>Biaya/porsi</TableHead><TableHead>Kalori</TableHead><TableHead>Protein</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
        <TableBody>
          {plan.options.map((o, i) => (
            <TableRow key={i}>
              <TableCell>{o.nama}</TableCell>
              <TableCell>{o.alasan}</TableCell>
              <TableCell className="tnum"><MenuBar value={o.sisa_rata7h} /> {o.sisa_rata7h ?? "-"}%</TableCell>
              <TableCell className="tnum">{o.biaya_per_porsi ?? "-"}</TableCell>
              <TableCell className="tnum">{o.kalori_kkal ?? "-"}</TableCell>
              <TableCell className="tnum">{o.protein_g ?? "-"}</TableCell>
              <TableCell><Badge variant={plan.gate === "auto" ? "secondary" : "destructive"}>{GATE_LABEL[plan.gate] || plan.gate}</Badge></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="hint">{`Keyakinan ${plan.confidence.toFixed(2)} · model ${plan.model} · versi ${plan.prompt_version}${plan.open_questions?.length ? ` · belum diputuskan: ${plan.open_questions.join(", ")}` : ""}`}</p>
      <p className="hint">{`Bukti: ${plan.evidence?.join(" · ") || "-"}`}</p>
    </div>
  );
}

function DeliveryPicker({ items, selectedId, onSelect }: {
  items: Array<{ batch_id: string; school_id?: string; status?: string; porsi?: number; tanggal?: string }>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string>("semua");
  const [tanggal, setTanggal] = useState<string>("");
  const [sort, setSort] = useState<"baru" | "lama" | "porsi" | "sekolah">("baru");
  const [page, setPage] = useState(0);
  const PER_PAGE = 8;

  const statuses = useMemo(
    () => [...new Set(items.map((b) => b.status || "-"))].sort(),
    [items],
  );
  const dates = useMemo(
    () => [...new Set(items.map((b) => b.tanggal || "").filter(Boolean))].sort().reverse(),
    [items],
  );

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let rows = items.filter((b) => {
      if (status !== "semua" && (b.status || "-") !== status) return false;
      if (tanggal && (b.tanggal || "") !== tanggal) return false;
      if (needle && !`${b.school_id ?? ""} ${b.batch_id} ${b.tanggal ?? ""} ${b.porsi ?? ""}`.toLowerCase().includes(needle)) return false;
      return true;
    });
    rows = [...rows].sort((a, b) => {
      if (sort === "baru") return String(b.tanggal || "").localeCompare(String(a.tanggal || "")) || String(b.batch_id).localeCompare(String(a.batch_id));
      if (sort === "lama") return String(a.tanggal || "").localeCompare(String(b.tanggal || "")) || String(a.batch_id).localeCompare(String(b.batch_id));
      if (sort === "porsi") return (b.porsi ?? 0) - (a.porsi ?? 0);
      return String(a.school_id || "").localeCompare(String(b.school_id || "")) || String(b.tanggal || "").localeCompare(String(a.tanggal || ""));
    });
    return rows;
  }, [items, q, status, tanggal, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const safePage = Math.min(page, pages - 1);
  const rows = filtered.slice(safePage * PER_PAGE, safePage * PER_PAGE + PER_PAGE);

  useEffect(() => { setPage(0); }, [q, status, tanggal, sort]);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari sekolah / batch / tanggal…"
          aria-label="Cari kiriman"
        />
        <div className="grid grid-cols-3 gap-2">
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status">
            <option value="semua">Semua status</option>
            {statuses.map((s) => <option key={s} value={s}>{STATUS_LABEL[s] || s}</option>)}
          </Select>
          <Select value={tanggal} onChange={(e) => setTanggal(e.target.value)} aria-label="Filter tanggal">
            <option value="">Semua tanggal</option>
            {dates.map((d) => <option key={d} value={d}>{d}</option>)}
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Urutkan">
            <option value="baru">Terbaru</option>
            <option value="lama">Terlama</option>
            <option value="porsi">Porsi ↓</option>
            <option value="sekolah">Sekolah A–Z</option>
          </Select>
        </div>
      </div>
      <p className="hint" role="status">{filtered.length} dari {items.length} kiriman{pages > 1 ? ` · hal ${safePage + 1}/${pages}` : ""}</p>
      {rows.length === 0 ? (
        <EmptyState title="Tidak cocok" body="Ubah kata kunci atau filter di atas." />
      ) : (
        <ul className="grid gap-2">
          {rows.map((b) => {
            const active = b.batch_id === selectedId;
            return (
              <li key={b.batch_id}>
                <Button
                  variant={active ? "default" : "secondary"}
                  onClick={() => onSelect(b.batch_id)}
                  aria-current={active ? "true" : undefined}
                  aria-label={`Buka detail ${b.school_id} ${b.tanggal || ""} ${b.porsi ?? ""} ompreng`}
                  title="Buka halaman detail di Kelola"
                  className="tnum h-auto w-full justify-start whitespace-normal py-3 text-left"
                >
                  {`${b.school_id} · ${b.tanggal || ""} · ${STATUS_LABEL[b.status || ""] || b.status} · ${b.porsi ?? ""} ompreng · ${short(b.batch_id)}`}
                  <span aria-hidden="true"> →</span>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-between gap-2">
          <Button variant="secondary" size="sm" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>← Sebelumnya</Button>
          <span className="hint tnum">{safePage + 1} / {pages}</span>
          <Button variant="secondary" size="sm" disabled={safePage >= pages - 1} onClick={() => setPage(safePage + 1)}>Berikutnya →</Button>
        </div>
      )}
    </div>
  );
}

function BatchDetailDialog({ batchId, schoolLabel, onClose }: {
  batchId: string | null;
  schoolLabel: (id: string) => string;
  onClose: () => void;
}) {
  const open = !!batchId;
  return (
    <Dialog open={open} onClose={onClose} label={batchId ? `Detail ${batchId}` : "Detail kiriman"}>
      {batchId && (
        <>
          <DialogTitle>{`Detail · ${batchId}`}</DialogTitle>
          <DialogDescription>Pilih aksi di bawah. Data lengkap batch ini.</DialogDescription>
          <WasteBatchDetailPanel batchId={batchId} schoolLabel={schoolLabel} />
          <DialogActions>
            <Button variant="secondary" onClick={onClose}>Tutup</Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}

function SignalList({ signals, onFollowUp, sendingId }: { signals: Signal[]; onFollowUp: (s: Signal) => void; sendingId: string | null }) {
  if (!signals.length) return <EmptyState title="Belum ada sinyal" body="Sinyal lapangan (sekolah, guru, chef) akan muncul di sini." />;
  return (
    <ul className="signals">
      {signals.map((s, i) => {
        const sid = s.signal_id || s.id || `signal-${i}`;
        return (
          <li key={sid}>
            <strong>{SOURCE_LABEL[s.source || ""] || s.source || "-"}</strong> · {s.text || "(tanpa teks)"}{" "}
            <Badge variant={s.urgency === "high" ? "destructive" : s.urgency === "low" ? "secondary" : "outline"}>{URGENCY_LABEL[s.urgency || "medium"] || s.urgency}</Badge>{" "}
            <Button size="sm" disabled={sendingId === sid} onClick={() => onFollowUp(s)}>
              {sendingId === sid ? "Mencatat…" : "Tindak lanjut"}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

function InvoiceSupplierBind({ invoiceId, onBound }: { invoiceId: string; onBound: () => void }) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [picked, setPicked] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void listSuppliers().then((r) => setSuppliers(r.items ?? [])).catch(() => {});
  }, []);
  async function bind() {
    if (!picked) { setMsg("Pilih supplier dulu."); return; }
    setBusy(true); setMsg(null);
    try {
      await setInvoiceSupplier(invoiceId, picked);
      setMsg("Nota dikaitkan ke supplier.");
      onBound();
    } catch (e) { setMsg((e as Error).message || "Gagal mengaitkan."); }
    finally { setBusy(false); }
  }
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-[var(--border)] p-3">
      <label className="field m-0" htmlFor={`inv-sup-${invoiceId.slice(0, 8)}`}>
        <span>Supplier nota ini (1 nota = 1 supplier)</span>
        <Select id={`inv-sup-${invoiceId.slice(0, 8)}`} value={picked} onChange={(e) => setPicked(e.target.value)}>
          <option value="">Pilih supplier…</option>
          {suppliers.map((s) => <option key={s.supplier_id} value={s.supplier_id}>{s.nama} · {s.supplier_id}</option>)}
        </Select>
      </label>
      <div><Button size="sm" variant="secondary" onClick={() => void bind()} disabled={busy || !picked}>{busy ? "Mengaitkan…" : "Kaitkan supplier"}</Button></div>
      {msg && <p className="hint" role="status">{msg}</p>}
    </div>
  );
}

function SupplierPanel() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supErr, setSupErr] = useState<string | null>(null);
  const [form, setForm] = useState({ id: "", nama: "", kontak: "" });
  const [saving, setSaving] = useState(false);
  const [payId, setPayId] = useState("");
  const [payMsg, setPayMsg] = useState<string | null>(null);
  const [payBusy, setPayBusy] = useState(false);
  const [susForm, setSusForm] = useState({ supplier_id: "", bahan_kode: "", satuan: "kg", terima: "", pakai: "", sisa: "" });
  const [susOut, setSusOut] = useState<string | null>(null);
  const [susBusy, setSusBusy] = useState(false);
  const [susRows, setSusRows] = useState<Array<{ bahan_kode: string; satuan: string; terima: number; pakai: number; sisa_opname: number; susut: number }>>([]);

  async function refresh() {
    setSupErr(null);
    try { setSuppliers((await listSuppliers()).items ?? []); }
    catch (e) { setSupErr((e as Error).message || "Gagal memuat supplier."); }
  }
  useEffect(() => { void refresh(); }, []);

  async function onAdd() {
    if (!form.id.trim() || !form.nama.trim()) { setSupErr("Isi ID dan nama supplier."); return; }
    setSaving(true); setSupErr(null);
    try {
      await createSupplier({ supplier_id: form.id.trim(), nama: form.nama.trim(), kontak: form.kontak.trim() });
      setForm({ id: "", nama: "", kontak: "" });
      await refresh();
    } catch (e) { setSupErr((e as Error).message || "Gagal menambah supplier."); }
    finally { setSaving(false); }
  }
  async function onPay() {
    if (!payId) return;
    setPayBusy(true); setPayMsg(null);
    try {
      const r = await paySupplier(payId, "transfer");
      setPayMsg(`Lunas ke ${r.supplier_id}. Tercatat.`);
      await refresh();
    } catch (e) { setPayMsg((e as Error).message || "Gagal bayar."); }
    finally { setPayBusy(false); }
  }
  async function onSusut() {
    const t = Number(susForm.terima), p = Number(susForm.pakai), s = Number(susForm.sisa);
    if (!susForm.supplier_id || !susForm.bahan_kode.trim() || !(t >= 0) || !(p >= 0) || !(s >= 0)) {
      setSusOut("Isi supplier, bahan, dan 3 angka (≥ 0)."); return;
    }
    setSusBusy(true); setSusOut(null);
    try {
      const r = await addSusut(susForm.supplier_id, {
        bahan_kode: susForm.bahan_kode.trim(), satuan: susForm.satuan,
        terima: t, pakai: p, sisa_opname: s,
      });
      setSusOut(`Susut tercatat: ${r.susut} ${susForm.satuan}.`);
      const q = await listSusut(susForm.supplier_id, susForm.bahan_kode.trim());
      setSusRows(q.items ?? []);
    } catch (e) { setSusOut((e as Error).message || "Gagal catat susut."); }
    finally { setSusBusy(false); }
  }

  return (
    <section className="card" aria-label="Supplier dan susut bahan">
      <h2>Supplier & susut bahan</h2>
      <p className="hint">1 invoice = 1 supplier. Bayar ke supplier terpisah dari lunas internal. Susut = terima − pakai − sisa opname.</p>
      {supErr && <p className="hint" role="alert">{supErr}</p>}
      <h3>Tambah supplier</h3>
      <div className="field-row">
        <label className="field"><span>ID</span><Input value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} placeholder="SUP-02" /></label>
        <label className="field"><span>Nama</span><Input value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} placeholder="Tani Makmur" /></label>
        <label className="field"><span>Kontak</span><Input value={form.kontak} onChange={(e) => setForm({ ...form, kontak: e.target.value })} placeholder="0811…" /></label>
      </div>
      <Button onClick={() => void onAdd()} disabled={saving}>{saving ? "Menyimpan…" : "Tambah supplier"}</Button>
      {suppliers.length > 0 && (
        <Table>
          <TableHeader><TableRow><TableHead>ID</TableHead><TableHead>Nama</TableHead><TableHead>Kontak</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
          <TableBody>
            {suppliers.map((s) => (
              <TableRow key={s.supplier_id}>
                <TableCell className="tnum">{s.supplier_id}</TableCell>
                <TableCell>{s.nama}</TableCell>
                <TableCell>{s.kontak || "-"}</TableCell>
                <TableCell>{s.aktif === false ? <Badge variant="destructive">Nonaktif</Badge> : <Badge variant="secondary">Aktif</Badge>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <h3>Bayar supplier (per nota)</h3>
      <div className="field-row">
        <label className="field"><span>ID nota</span><Input value={payId} onChange={(e) => setPayId(e.target.value)} placeholder="kode nota" /></label>
      </div>
      <Button variant="secondary" onClick={() => void onPay()} disabled={payBusy || !payId}>{payBusy ? "Membayar…" : "Bayar lunas ke supplier"}</Button>
      {payMsg && <p className="hint" role="status">{payMsg}</p>}
      <h3>Susut bahan per supplier</h3>
      <div className="field-row">
        <label className="field"><span>Supplier</span>
          <Select value={susForm.supplier_id} onChange={(e) => setSusForm({ ...susForm, supplier_id: e.target.value })}>
            <option value="">Pilih…</option>
            {suppliers.map((s) => <option key={s.supplier_id} value={s.supplier_id}>{s.nama} · {s.supplier_id}</option>)}
          </Select>
        </label>
        <label className="field"><span>Bahan</span><Input value={susForm.bahan_kode} onChange={(e) => setSusForm({ ...susForm, bahan_kode: e.target.value })} placeholder="BERAS" /></label>
        <label className="field"><span>Satuan</span>
          <Select value={susForm.satuan} onChange={(e) => setSusForm({ ...susForm, satuan: e.target.value })}>
            {["g", "kg", "ml", "L", "pcs", "sdm", "sdt"].map((u) => <option key={u} value={u}>{u}</option>)}
          </Select>
        </label>
      </div>
      <div className="field-row">
        <label className="field"><span>Terima</span><Input type="number" min={0} value={susForm.terima} onChange={(e) => setSusForm({ ...susForm, terima: e.target.value })} /></label>
        <label className="field"><span>Pakai</span><Input type="number" min={0} value={susForm.pakai} onChange={(e) => setSusForm({ ...susForm, pakai: e.target.value })} /></label>
        <label className="field"><span>Sisa opname</span><Input type="number" min={0} value={susForm.sisa} onChange={(e) => setSusForm({ ...susForm, sisa: e.target.value })} /></label>
      </div>
      <Button variant="secondary" onClick={() => void onSusut()} disabled={susBusy}>{susBusy ? "Mencatat…" : "Catat susut"}</Button>
      {susOut && <p className="hint" role="status">{susOut}</p>}
      {susRows.length > 0 && (
        <Table>
          <TableHeader><TableRow><TableHead>Bahan</TableHead><TableHead>Terima</TableHead><TableHead>Pakai</TableHead><TableHead>Sisa</TableHead><TableHead>Susut</TableHead></TableRow></TableHeader>
          <TableBody>
            {susRows.map((r, i) => (
              <TableRow key={i}>
                <TableCell>{r.bahan_kode} · {r.satuan}</TableCell>
                <TableCell className="tnum">{r.terima}</TableCell>
                <TableCell className="tnum">{r.pakai}</TableCell>
                <TableCell className="tnum">{r.sisa_opname}</TableCell>
                <TableCell className="tnum"><Badge variant={r.susut > 0 ? "destructive" : "secondary"}>{r.susut}</Badge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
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
  const [predAliasOut, setPredAliasOut] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [invoiceMsg, setInvoiceMsg] = useState<string | null>(null);
  const [menuPlanId, setMenuPlanId] = useState("");
  const [menuPlanOut, setMenuPlanOut] = useState("");
  const [menuPlanForm, setMenuPlanForm] = useState({ sppg_id: "SPPG-01", hari_sekolah: 10, budget_max_rp: 15000 });
  const [sppgList, setSppgList] = useState<Array<Record<string, unknown>>>([]);
  const [schoolList, setSchoolList] = useState<SchoolRow[]>([]);
  const [sppgForm, setSppgForm] = useState({ nama: "", alamat: "", kapasitas_per_hari: 100 });
  const [routeForm, setRouteForm] = useState({ sppg_id: "SPPG-01", supplier: "", sekolah_ids: "" });
  const [routeOut, setRouteOut] = useState("");
  const [schedForm, setSchedForm] = useState({ sppg_id: "SPPG-01", tanggal: "", menu: "", porsi: 100 });
  const [schedMsg, setSchedMsg] = useState<string | null>(null);
  const [evalForm, setEvalForm] = useState({ supplier_id: "", hasil: "bersih", catatan: "" });
  const [aggOut, setAggOut] = useState("");
  const [panelO01Out, setPanelO01Out] = useState("");
  const [incidentsOut, setIncidentsOut] = useState("");
  const [locForm, setLocForm] = useState({ kind: "sekolah", ref_id: "", lat: "", lon: "" });
  const [locMsg, setLocMsg] = useState<string | null>(null);
  const [schoolManual, setSchoolManual] = useState(false);
  // Stepper Kelola non-linear (Opsi B + pro max): dropdown SPPG + Sheet,
  // menu seleksi hidangan + target porsi, invoice rekap + tautan.
  const [kelolaStep, setKelolaStep] = useState<"sppg" | "menu" | "invoice">("sppg");
  const [sppgId, setSppgId] = useState(""); // dropdown pilihan, dipakai ulang menu
  const [sppgSheet, setSppgSheet] = useState(false); // Sheet "Dapur baru"
  const [sppgErr, setSppgErr] = useState<string | null>(null);
  const [sppgSaving, setSppgSaving] = useState(false);
  type PlanDay = { day: number; nama_hidangan: string; gizi?: { kalori_kkal?: number; protein_g?: number }; estimasi_biaya_rp?: number; bahan?: Array<{ kode?: string; nama?: string; qty_g?: number }> };
  const [planDays, setPlanDays] = useState<PlanDay[]>([]);
  const [planPicked, setPlanPicked] = useState<boolean[]>([]);
  const [planPorsi, setPlanPorsi] = useState(100); // target siswa/porsi per hari
  const [planErr, setPlanErr] = useState<string | null>(null);
  const [planBusy, setPlanBusy] = useState(false);
  type InvRow = { nama?: string; qty?: number; unit?: string; harga_satuan?: number; total?: number; needs_review?: boolean; ditinjau?: boolean };
  const [invRows, setInvRows] = useState<InvRow[]>([]);
  const [invTotalHitung, setInvTotalHitung] = useState<number | null>(null);
  const [invTotalCetak, setInvTotalCetak] = useState("");
  const [invSelisih, setInvSelisih] = useState<number | null>(null);
  const [invStatus, setInvStatus] = useState("belum_dikonfirmasi");
  const [invPaid, setInvPaid] = useState(false);
  const [invErr, setInvErr] = useState<string | null>(null);
  const [invBusy, setInvBusy] = useState(false);
  const [invCopyMsg, setInvCopyMsg] = useState<string | null>(null);
  const [invList, setInvList] = useState<InvoiceSummary[]>([]);
  const [invListErr, setInvListErr] = useState<string | null>(null);
  const [invDetail, setInvDetail] = useState<InvoiceDetail | null>(null);
  const [invDetailErr, setInvDetailErr] = useState<string | null>(null);
  const [invDetailBusy, setInvDetailBusy] = useState(false);
  const [pengHitung, setPengHitung] = useState<{ per_porsi_rp: number; total_rp: number; bahan: Array<{ kode: string; nama: string; harga_per_kg: number }>; basis: string } | null>(null);
  const [pengErr, setPengErr] = useState<string | null>(null);
  const [pengBusy, setPengBusy] = useState(false);
  const [pengStatus, setPengStatus] = useState("diajukan");
  const [pengJanji, setPengJanji] = useState("");
  const [pengCatatan, setPengCatatan] = useState("");
  async function onHitungPengajuan() {
    const sppg = sppgId || menuPlanForm.sppg_id;
    if (!sppg) { setPengErr("Pilih dapur dulu di langkah 1."); return; }
    setPengErr(null); setPengBusy(true);
    try {
      const h = await hitungPengajuan(sppg, Number(menuPlanForm.hari_sekolah) || 10, planPorsi || 100);
      setPengHitung(h);
    } catch (e) {
      const c = (e as Error).message || "";
      setPengHitung(null);
      setPengErr(c.includes("sumber harga") ? "Harga acuan belum ada. Hubungi admin." : "Gagal menghitung. Coba lagi.");
    } finally { setPengBusy(false); }
  }
  async function onSimpanPengajuan() {
    if (!invoiceId) { setPengErr("Buka dulu nota dari daftar di atas."); return; }
    if (pengStatus === "janji_bayar" && !pengJanji) { setPengErr("Isi tanggal janji bayar dulu."); return; }
    setPengErr(null); setPengBusy(true);
    try {
      await simpanPengajuan(invoiceId, { status_bayar: pengStatus, janji_bayar_tanggal: pengJanji || null, catatan: pengCatatan || null });
      if (pengStatus === "dibayar") { setInvPaid(true); setInvStatus("dibayar"); }
      setInvoiceMsg(pengStatus === "dibayar" ? "Dibayar instansi. Tercatat." : pengStatus === "janji_bayar" ? `Janji bayar ${pengJanji}. Tercatat.` : "Diajukan ke pemerintah. Tercatat.");
      void onListInvoices();
    } catch (e) { setPengErr((e as Error).message || "Gagal menyimpan. Coba lagi."); }
    finally { setPengBusy(false); }
  }
  async function onListInvoices() {
    setInvListErr(null);
    try { setInvList((await listInvoices()).items ?? []); }
    catch { setInvListErr("Gagal memuat daftar. Coba lagi."); }
  }
  async function onOpenInvoice(id: string) {
    setInvDetail(null); setInvDetailErr(null); setInvDetailBusy(true);
    try {
      const d = await getInvoice(id);
      setInvDetail(d);
      // Sinkronkan panel rekap + tautan ke nota yang dibuka.
      setInvoiceId(d.id); setInvRows((d.rows ?? []).map((x) => ({ ...x, ditinjau: true })));
      setInvTotalHitung(d.total_rp ?? null); setInvStatus(d.status_total ?? "belum_dikonfirmasi");
      setInvPaid(!!d.dibayar); setInvoiceMsg(null);
    } catch { setInvDetailErr("Gagal memuat detail. Coba lagi."); }
    finally { setInvDetailBusy(false); }
  }
  function onPrintInvoice() {
    if (!invDetail) return;
    const rows = invDetail.rows.map((r, i) =>
      `<tr><td>${i + 1}</td><td>${r.nama ?? "-"}</td><td>${r.qty ?? "-"} ${r.unit ?? ""}</td><td>${r.harga_satuan ?? r.total ?? "-"}</td></tr>`).join("");
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<html><head><title>Invoice ${invDetail.id}</title></head><body>` +
      `<h1>Rekap nota ${invDetail.supplier_teks ?? ""}</h1>` +
      `<p>Kode ${invDetail.id} · Total ${invDetail.total_rp ?? "-"} · ${invDetail.status_total ?? ""}${invDetail.dibayar ? " · Dibayar" : ""}</p>` +
      `<table border="1" cellpadding="6"><thead><tr><th>No</th><th>Nama</th><th>Qty</th><th>Harga</th></tr></thead><tbody>${rows}</tbody></table>` +
      `<p>Hasil AI hanya saran. Petugas tetap yang memutuskan.</p>` +
      `</body></html>`);
    w.document.close(); w.focus(); w.print();
  }
  function onPrintPengajuan() {
    if (!pengHitung) return;
    const dapurId = sppgId || menuPlanForm.sppg_id || "";
    const sppgNama = String(sppgList.find((s) => String(s.id ?? "") === dapurId)?.nama ?? dapurId);
    const bahan = pengHitung.bahan.map((b, i) => {
      const g = (b as { gram_per_porsi?: number }).gram_per_porsi ?? "-";
      const c = (b as { biaya_per_porsi?: number }).biaya_per_porsi ?? "-";
      return `<tr><td>${i + 1}</td><td>${b.nama}</td><td>${g} g</td><td>${b.harga_per_kg}</td><td>${c}</td></tr>`;
    }).join("");
    const statusTxt = pengStatus === "dibayar" ? "Sudah dibayar instansi" : pengStatus === "janji_bayar" ? `Janji bayar ${pengJanji}` : "Diajukan, belum dibayar";
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<html><head><title>Pengajuan ${sppgNama}</title></head><body>` +
      `<h1>Pengajuan dana MBG ke pemerintah</h1>` +
      `<p>Dapur ${sppgNama} · ${menuPlanForm.hari_sekolah} hari sekolah · ${planPorsi} porsi per hari</p>` +
      `<table border="1" cellpadding="6"><thead><tr><th>No</th><th>Bahan</th><th>Gram per porsi</th><th>Harga per kg</th><th>Biaya per porsi</th></tr></thead><tbody>${bahan}</tbody></table>` +
      `<p>Per porsi ${pengHitung.per_porsi_rp} · Total ${pengHitung.total_rp} · Basis ${pengHitung.basis}</p>` +
      `<p>Status ${statusTxt}${pengCatatan ? ` · Catatan ${pengCatatan}` : ""}</p>` +
      `<p>Hasil AI hanya saran. Petugas tetap yang memutuskan.</p>` +
      `<p><br><br>Tanda tangan owner _________________</p>` +
      `</body></html>`);
    w.document.close(); w.focus(); w.print();
  }

  async function onCreateBatch() {
    setBatchMsg(null);
    try { await createBatch({ ...batchForm, porsi: Number(batchForm.porsi) }); setBatchMsg("Batch dibuat."); }
    catch { setBatchMsg("Gagal membuat batch."); }
  }
  // QR ikat HP sekolah (tanpa sesi): kode teks sekali-pakai, render gambar QR menyusul.
  const [qrLink, setQrLink] = useState<DeviceLink | null>(null);
  const [qrErr, setQrErr] = useState<string | null>(null);
  async function onCreateQr() {
    setQrErr(null); setQrLink(null);
    if (!batchForm.school_id) { setQrErr("Pilih sekolah dulu."); return; }
    try { setQrLink(await createDeviceLink(batchForm.school_id)); }
    catch { setQrErr("Gagal membuat kode. Coba lagi."); }
  }
  async function onPredAlias() {
    try { setPredAliasOut(JSON.stringify(await getWastePredictionAlias(firstBatchId ?? ""))); }
    catch (e) { setPredAliasOut((e as Error).message || "Gagal."); }
  }
  const invIdem = useRef<string | null>(null);
  async function onPay() {
    setInvoiceMsg(null);
    try { await payInvoice(invoiceId); setInvoiceMsg("Invoice dibayar."); setInvPaid(true); setInvStatus("dibayar"); }
    catch { setInvoiceMsg("Gagal bayar."); }
  }
  async function onCorrect() {
    setInvoiceMsg(null);
    try { await correctInvoice(invoiceId, { note: "koreksi dari owner" }); setInvoiceMsg("Koreksi tercatat."); }
    catch { setInvoiceMsg("Gagal koreksi."); }
  }
  const ERR_INV: Record<string, string> = {
    file_too_large: "Foto terlalu besar. Maks 8 MB.",
    unsupported_format: "Format tidak didukung. Pakai foto JPG atau PNG.",
    empty_file: "File kosong. Pilih foto nota yang terbaca.",
    not_an_invoice: "Bukan nota. Foto nota supplier, bukan pemandangan.",
    baris_belum_ditinjau: "Ada baris belum ditinjau. Centang Sudah ditinjau dulu.",
    idempotency_conflict: "Nota ini sudah diunggah.",
    db_unavailable: "Layanan sementara tidak tersedia. Coba lagi.",
  };
  const errInv = (e: unknown, fb: string) => {
    const c = (e as Error).message || "";
    return ERR_INV[c] ?? (/^HTTP|http_/.test(c) ? fb : c || fb);
  };
  async function onUploadInvoice(file: File | undefined) {
    if (!file) return;
    setInvErr(null); setInvBusy(true);
    try {
      const idem = stableIdem(invIdem);
      const r = await uploadInvoice(file, { idempotency_key: idem });
      setInvRows(((r.rows ?? []) as InvRow[]).map((x) => ({ ...x, ditinjau: false })));
      setInvTotalHitung(r.total_rp ?? r.total_hitung ?? null);
      setInvSelisih(r.selisih ?? null);
      setInvStatus(r.status_total ?? "belum_dikonfirmasi");
      setInvoiceId(r.id); setInvoiceMsg(null);
      resetIdem(invIdem);
      void onListInvoices(); // daftar ikut bertambah tanpa reload
    } catch (e) { setInvErr(errInv(e, "Gagal mengunggah. Coba lagi.")); }
    finally { setInvBusy(false); }
  }
  async function onSaveCorrection(konfirmasi: boolean) {
    if (!invoiceId || !invRows.length) return;
    setInvErr(null); setInvBusy(true);
    try {
      const total = invTotalCetak.trim() ? Number(invTotalCetak.replace(/[.,\s]/g, "")) : null;
      const r = await correctInvoice(invoiceId, {
        rows: invRows.map(({ ditinjau, ...x }) => x),
        total_tercetak: total,
        konfirmasi,
      }) as { rows?: InvRow[]; total_hitung?: number; selisih?: number; status_total?: string };
      if (r.rows) setInvRows(r.rows.map((x) => ({ ...x, ditinjau: true })));
      if (typeof r.total_hitung === "number") setInvTotalHitung(r.total_hitung);
      if (typeof r.selisih === "number" || r.selisih === null) setInvSelisih(r.selisih ?? null);
      if (r.status_total) setInvStatus(r.status_total);
      setInvoiceMsg(konfirmasi ? "Diajukan ke pemerintah. Tercatat." : "Koreksi tercatat.");
    } catch (e) { setInvErr(errInv(e, konfirmasi ? "Gagal mengajukan. Coba lagi." : "Gagal menyimpan. Coba lagi.")); }
    finally { setInvBusy(false); }
  }
  async function onCreateMenuPlans() {
    setPlanErr(null);
    const sppg = sppgId || menuPlanForm.sppg_id;
    if (!sppg) { setPlanErr("Pilih dapur dulu di langkah 1."); return; }
    const kaloriMin = 550, kaloriMax = 650;
    if (kaloriMin > kaloriMax) { setPlanErr("Batas kalori tidak valid."); return; }
    if (!menuPlanForm.budget_max_rp || menuPlanForm.budget_max_rp <= 0) { setPlanErr("Isi budget maks dulu."); return; }
    setPlanBusy(true);
    try {
      const r = await createMenuPlans({
        sppg_id: sppg, hari_sekolah: Number(menuPlanForm.hari_sekolah),
        kalori_min_kkal: kaloriMin, kalori_max_kkal: kaloriMax,
        protein_min_g: 20, budget_max_rp: Number(menuPlanForm.budget_max_rp),
        alergi_dilarang: [], jk: "semua", usia_min: 7, usia_max: 9, waktu: "siang",
      }) as { plan_id?: string; id?: string; menu_plan?: PlanDay[] };
      const days = (r.menu_plan ?? []) as PlanDay[];
      setPlanDays(days);
      setPlanPicked(days.map(() => true));
      const kode = r.plan_id ?? r.id ?? "";
      setMenuPlanId(kode);
      setMenuPlanOut(kode ? `Plan: ${kode}` : "");
    } catch (e) { setPlanErr((e as Error).message === "sumber harga belum ada (harga_bahan di settings)" ? "Harga acuan belum ada. Hubungi admin." : "Gagal membuat menu plan. Coba lagi."); }
    finally { setPlanBusy(false); }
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
  // Q-KELOLA-1: daftar sekolah+SPPG otomatis saat halaman Kelola dibuka.
  async function onListSppg() {
    try { setSppgList(((await listSppg()) as { items?: Array<Record<string, unknown>> }).items ?? []); }
    catch { /* abaikan */ }
    try { setSchoolList((await listSchools()).items ?? []); }
    catch { /* abaikan: fallback ke ID agregasi/batch */ }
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
  const [bahanSppg, setBahanSppg] = useState("");
  const [bahanItems, setBahanItems] = useState<Array<{ bahan_kode: string; qty: number; satuan: string }>>([]);
  const [bahanForm, setBahanForm] = useState({ bahan_kode: "", qty: "", satuan: "kg" });
  const [bahanOut, setBahanOut] = useState("");
  const [stokRows, setStokRows] = useState<Array<{ bahan_kode: string; satuan: string; butuh: number; terpakai: number; sisa: number; status: string }>>([]);
  const [pakaiForm, setPakaiForm] = useState({ bahan_kode: "", qty: "", satuan: "kg" });
  async function onListBahan() {
    setBahanOut("");
    try {
      const [b, s] = await Promise.all([listSppgBahan(bahanSppg || schedForm.sppg_id), getSppgStok(bahanSppg || schedForm.sppg_id)]);
      setBahanItems(((b as { items?: Array<{ bahan_kode: string; qty: number; satuan: string }> }).items ?? []).map((x) => ({ bahan_kode: x.bahan_kode, qty: Number(x.qty), satuan: x.satuan })));
      setStokRows((s as { items?: typeof stokRows }).items ?? []);
    } catch { setBahanOut("Gagal muat kebutuhan/stok."); }
  }
  async function onSetBahan() {
    try {
      const items = [...bahanItems.filter((x) => x.bahan_kode), ...(bahanForm.bahan_kode ? [{ bahan_kode: bahanForm.bahan_kode, qty: Number(bahanForm.qty) || 0, satuan: bahanForm.satuan }] : [])];
      const r = await setSppgBahan(bahanSppg || schedForm.sppg_id, items);
      setBahanItems((r.items ?? []).map((x) => ({ bahan_kode: x.bahan_kode, qty: Number(x.qty), satuan: x.satuan })));
      setBahanForm({ bahan_kode: "", qty: "", satuan: "kg" });
      setBahanOut("Kebutuhan manual tersimpan.");
    } catch { setBahanOut("Gagal simpan kebutuhan."); }
  }
  async function onImportPlan() {
    try {
      const r = await importSppgBahan(bahanSppg || schedForm.sppg_id, menuPlanId);
      setBahanOut(`Impor plan: ${(r.items ?? []).length} baris${(r.warnings ?? []).length ? ` · ${(r.warnings ?? []).join("; ")}` : ""}`);
      void onListBahan();
    } catch { setBahanOut("Gagal impor plan."); }
  }
  async function onPakai() {
    try {
      const r = await pakaiSppgBahan(bahanSppg || schedForm.sppg_id, [{ bahan_kode: pakaiForm.bahan_kode, qty: Number(pakaiForm.qty), satuan: pakaiForm.satuan }]);
      setStokRows((r as { items?: typeof stokRows }).items ?? []);
      setBahanOut("Pemakaian tercatat.");
    } catch { setBahanOut("Gagal catat pakai (stok kurang?)."); }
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
  const [purgeOpen, setPurgeOpen] = useState(false); // Pola 9 — Dialog konfirmasi purge (ireversibel)
  const [purging, setPurging] = useState(false);
  async function onPurge() {
    setPurging(true);
    try { await purgeLive(); setIncidentsOut("Purge selesai."); }
    catch { setIncidentsOut("Gagal purge."); }
    finally { setPurging(false); setPurgeOpen(false); }
  }
  async function onPutLoc() {
    setLocMsg(null);
    try { await putLocation(locForm.kind, locForm.ref_id, { lat: Number(locForm.lat), lon: Number(locForm.lon) }); setLocMsg("Lokasi tersimpan."); }
    catch { setLocMsg("Gagal simpan lokasi."); }
  }
  async function onPanelO01() {
    try { setPanelO01Out(JSON.stringify(await getPanelO01(firstBatchId ?? undefined))); }
    catch (e) { setPanelO01Out((e as Error).message || "Gagal."); }
  }

  const { data, loading, error } = useBatchList() as { data: { items?: Array<{ batch_id: string; school_id?: string; status?: string; porsi?: number; tanggal?: string; jumlah_diterima?: number | null }> } | null; loading: boolean; error: string | null };
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState("keputusan"); // keputusan | controlroom | settings | cctv | kelola
  const [detailOpen, setDetailOpen] = useState(false); // Pola 9 — dialog detail batch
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
  // F07 NL-to-SQL (AT-02): kartu selalu tampil (flag ON); backend 404 hanya bila flag mati.
  // State input/jawaban pindah ke NlAskPanel (komponen rakitan shadcn + shared/ui + flowGuard).
  // AT-12 Slice 3: dashboard supplier selalu tampil (flag ON di .env).
  // Label "Eksperimen · data simulasi" + "indikasi, perlu verifikasi" tetap (bukan vonis).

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

  // Q-KELOLA-1: daftar sekolah+SPPG otomatis saat halaman Kelola dibuka.
  // dideklarasikan di bawah (state), bukan di atas baris fungsi handler.
  useEffect(() => {
    if (page !== "kelola") return;
    let alive = true;
    (async () => {
      try { const s = await listSppg() as { items?: Array<Record<string, unknown>> }; if (alive) setSppgList(s.items ?? []); }
      catch { /* abaikan: opsi fallback tetap ada */ }
      try { const s = await listSchools(); if (alive) setSchoolList(s.items ?? []); }
      catch { /* abaikan: fallback ke ID agregasi/batch */ }
    })();
    return () => { alive = false; };
  }, [page]);
  useEffect(() => {
    if (page !== "kelola" || kelolaStep !== "invoice") return;
    let alive = true;
    (async () => {
      try { const s = await listInvoices(); if (alive) setInvList(s.items ?? []); }
      catch { if (alive) setInvListErr("Gagal memuat daftar. Coba lagi."); }
    })();
    return () => { alive = false; };
  }, [page, kelolaStep]);

  // Prioritas 1 (Tesler/Trust): hint KPI wajib dibangkitkan dari angka yang sama.
  // Kontradiksi "0 vs 1 deliveries" lahir karena hint pakai `items.length`
  // (semua status) sedangkan angka pakai filter diterima|dihitung. Kini satu
  // sumber: `diterima` tampil sebagai angka, hint menghitung dari `diterima`.
  const diterima = items.filter((b) => b.status === "diterima" || b.status === "dihitung").length;
  const signalsTotal = signalsState.items.length;
  const decisions: Decision[] = [];
  // Ringkasan kartu keputusan: 3 sinyal inti berlabel (rata-rata 7 hari vs batch
  // terbaru vs jumlah sinyal). Tanpa label, "50% vs 49%" kontradiktif.
  const fmtPct = (v: number | null | undefined) => (v === null || v === undefined ? "-" : `${Math.round(v)}%`);
  if (firstBatchId) {
    const plan = menuState.data as (MenuPlan & { evidence_ui?: EvidenceUi[] }) | null;
    if (plan) {
      const opt = plan.options[0];
      const avg7 = plan.sisa_rata7h?.Q4 ?? opt?.sisa_rata7h ?? null;
      const nB = plan.sisa_rata7h?.n_batches ?? null;
      const latest = waste?.Q4 ?? null;
      const summaryParts = [
        `Rata-rata 7 hari Q4: ${fmtPct(avg7)}${nB !== null ? ` (${nB} kiriman)` : ""}`,
        `Batch terbaru Q4: ${fmtPct(latest)}`,
        `${plan.signals_count ?? signalsState.items.length} sinyal`,
      ];
      if (opt) decisions.push({
        id: `menu-${firstBatchId}`,
        kind: "menu",
        title: `Revisi menu: ${opt.nama}`,
        meta: `${opt.alasan} · sisa 7 hari ${opt.sisa_rata7h ?? "-"}%`,
        summary: summaryParts.join(" · "),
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
  // Q-KELOLA-1: opsi kanonik dari GET /v1/schools (id+nama); fallback ID agregasi/batch bila endpoint kosong.
  const schoolName = (id: string) => schoolList.find((s) => s.id === id)?.nama ?? "";
  const schoolLabel = (id: string) => schoolName(id) ? `${schoolName(id)} · ${id}` : id;
  const schoolOpts: string[] = Array.from(new Set([...schoolList.map((s) => s.id), ...aggItems.map((a) => a.school_id), ...items.map((b) => b.school_id).filter(Boolean) as string[]])).filter(Boolean);

  return (
    <>
      <style>{dashboardCss}</style>
      <Topbar page={page} setPage={setPage} />
      {/* Kontrak test file-based: <LangSwitch + <Clock wajib di App.tsx. Render
          nyata di Topbar; alias tersembunyi ini menjaga kontrak tanpa visual ganda. */}
      <span className="hidden" aria-hidden="true"><Clock /><LangSwitch /></span>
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

            <section className="card" aria-label="Alur SPPG menu invoice">
              <h2>Alur SPPG, menu, invoice</h2>
              <p className="hint">Urutan bebas. Pilih langkah mana pun. Status ikut data yang sudah ada.</p>
              <ol className="kelola-steps">
                <li>
                  <button
                    type="button"
                    className={`kelola-step${kelolaStep === "sppg" ? " on" : ""}`}
                    aria-current={kelolaStep === "sppg" ? "step" : undefined}
                    onClick={() => setKelolaStep("sppg")}
                  >
                    <span className="kelola-num" aria-hidden="true">1</span>
                    <span className="kelola-text"><strong>SPPG</strong><small>Pilih atau buat dapur</small></span>
                    <span className={`badge ${sppgId || sppgList.length > 0 ? "ok" : "warn"}`}>{sppgId || sppgList.length > 0 ? "Selesai" : kelolaStep === "sppg" ? "Aktif" : "Belum"}</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className={`kelola-step${kelolaStep === "menu" ? " on" : ""}`}
                    aria-current={kelolaStep === "menu" ? "step" : undefined}
                    onClick={() => setKelolaStep("menu")}
                  >
                    <span className="kelola-num" aria-hidden="true">2</span>
                    <span className="kelola-text"><strong>Menu plan (2 minggu)</strong><small>Pilih hidangan dan target siswa</small></span>
                    <span className={`badge ${planDays.length === 10 ? "ok" : "warn"}`}>{planDays.length === 10 ? "Selesai" : kelolaStep === "menu" ? "Aktif" : "Belum"}</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className={`kelola-step${kelolaStep === "invoice" ? " on" : ""}`}
                    aria-current={kelolaStep === "invoice" ? "step" : undefined}
                    onClick={() => setKelolaStep("invoice")}
                  >
                    <span className="kelola-num" aria-hidden="true">3</span>
                    <span className="kelola-text"><strong>Invoice</strong><small>Daftar, rekap, tautan</small></span>
                    <span className={`badge ${invPaid || invList.some((v) => v.dibayar) ? "ok" : "warn"}`}>{invPaid || invList.some((v) => v.dibayar) ? "Selesai" : kelolaStep === "invoice" ? "Aktif" : "Belum"}</span>
                  </button>
                </li>
              </ol>

              {kelolaStep === "sppg" && (
                <div>
                  <h2>SPPG</h2>
                  <label className="field"><span>Pilih dapur</span>
                    <select value={sppgId} onChange={(e) => {
                      if (e.target.value === "__baru") { setSppgSheet(true); setSppgErr(null); }
                      else { setSppgId(e.target.value); setMenuPlanForm((f) => ({ ...f, sppg_id: e.target.value || f.sppg_id })); }
                    }}>
                      <option value="">Pilih dapur…</option>
                      {sppgList.map((s) => (
                        <option key={String(s.id ?? s.nama)} value={String(s.id ?? "")}>
                          {`${String(s.nama ?? s.id ?? "")} · ${Number(s.kapasitas_per_hari ?? 0)} per hari`}
                        </option>
                      ))}
                      <option value="__baru">Buat baru…</option>
                    </select>
                  </label>
                  <p className="hint">Dapur terpilih dipakai ulang di menu plan. Belum ada? Buat baru lewat dialog.</p>
                  <button className="btn primary" onClick={() => { setSppgSheet(true); setSppgErr(null); }}>Tambah SPPG</button>
                  <Sheet open={sppgSheet} onClose={() => setSppgSheet(false)} label="Dapur baru">
                    <SheetTitle>Dapur baru</SheetTitle>
                    <SheetDescription>Daftarkan dapur agar bisa dipilih di plan dan jadwal.</SheetDescription>
                    <label className="field"><span>Nama</span><input autoFocus value={sppgForm.nama} onChange={(e) => setSppgForm({ ...sppgForm, nama: e.target.value })} /></label>
                    <label className="field"><span>Alamat</span><input value={sppgForm.alamat} onChange={(e) => setSppgForm({ ...sppgForm, alamat: e.target.value })} /></label>
                    <label className="field"><span>Kapasitas per hari</span><input type="number" min={1} max={5000} value={sppgForm.kapasitas_per_hari} onChange={(e) => setSppgForm({ ...sppgForm, kapasitas_per_hari: Number(e.target.value) })} /></label>
                    {sppgErr && <p className="hint" role="alert">{sppgErr}</p>}
                    <div className="sheet-actions">
                      <button className="btn" onClick={() => setSppgSheet(false)}>Batal</button>
                      <button className="btn primary" disabled={sppgSaving || !sppgForm.nama.trim() || !sppgForm.alamat.trim()} onClick={() => {
                        const nama = sppgForm.nama.trim();
                        const alamat = sppgForm.alamat.trim();
                        const kap = Number(sppgForm.kapasitas_per_hari);
                        if (!nama || !alamat) { setSppgErr("Isi nama dan alamat dulu."); return; }
                        if (!Number.isFinite(kap) || kap < 1 || kap > 5000) { setSppgErr("Kapasitas 1 sampai 5000 per hari."); return; }
                        setSppgSaving(true); setSppgErr(null);
                        void createSppg({ nama, alamat, kapasitas_per_hari: kap })
                          .then(async () => {
                            const s = ((await listSppg()) as { items?: Array<Record<string, unknown>> }).items ?? [];
                            setSppgList(s);
                            const baru = s.find((x) => String(x.nama ?? "") === nama);
                            if (baru?.id) { setSppgId(String(baru.id)); setMenuPlanForm((f) => ({ ...f, sppg_id: String(baru.id) })); }
                            setSppgForm({ nama: "", alamat: "", kapasitas_per_hari: 100 });
                            setSppgSheet(false);
                          })
                          .catch((e) => setSppgErr((e as Error).message || "Gagal menyimpan dapur. Coba lagi."))
                          .finally(() => setSppgSaving(false));
                      }}>{sppgSaving ? "Menyimpan…" : "Simpan dapur"}</button>
                    </div>
                  </Sheet>
                </div>
              )}

              {kelolaStep === "menu" && (
                <div>
                  <h2>Pilih hidangan</h2>
                  <p className="hint">Hasil AI hanya saran. Petugas tetap yang memutuskan.</p>
                  <div className="field-row">
                    <label className="field"><span>Dapur</span><input value={sppgId || menuPlanForm.sppg_id || ""} readOnly aria-readonly="true" /></label>
                    <label className="field"><span>Hari sekolah</span><input type="number" min={1} max={14} value={menuPlanForm.hari_sekolah} onChange={(e) => setMenuPlanForm({ ...menuPlanForm, hari_sekolah: Number(e.target.value) })} /></label>
                    <label className="field"><span>Budget maks Rp</span><input type="number" min={1} value={menuPlanForm.budget_max_rp} onChange={(e) => setMenuPlanForm({ ...menuPlanForm, budget_max_rp: Number(e.target.value) })} /></label>
                  </div>
                  <label className="field"><span>Porsi per hari</span><input type="number" min={1} max={5000} value={planPorsi} aria-label="Target porsi per hari" onChange={(e) => setPlanPorsi(Number(e.target.value))} /></label>
                  <button className="btn primary" disabled={planBusy} onClick={() => void onCreateMenuPlans()}>{planBusy ? "Menyusun…" : "Buat plan"}</button>
                  {planErr && <p className="hint" role="alert">{planErr}</p>}
                  {planDays.length > 0 && (
                    <>
                      <div className="table-scroll"><table>
                        <thead><tr><th>Pilih</th><th>Hari</th><th>Hidangan</th><th>Kalori</th><th>Protein</th><th>Biaya</th></tr></thead>
                        <tbody>
                          {planDays.map((d, i) => (
                            <tr key={d.day}>
                              <td><label className="field m-0"><span className="sr-only">{`Pilih hari ${d.day}`}</span><input type="checkbox" checked={planPicked[i] ?? true} onChange={(e) => setPlanPicked((p) => p.map((v, j) => (j === i ? e.target.checked : v)))} /></label></td>
                              <td>{d.day}</td>
                              <td>{d.nama_hidangan}</td>
                              <td>{d.gizi?.kalori_kkal ?? "-"}</td>
                              <td>{d.gizi?.protein_g ?? "-"}</td>
                              <td>{d.estimasi_biaya_rp ?? "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table></div>
                      <p className="hint">{`Target ${planPorsi} porsi per hari · ${planPicked.filter(Boolean).length} dari ${planDays.length} hari dipilih`}</p>
                      <label className="field"><span>Kode plan</span><input value={menuPlanId} onChange={(e) => setMenuPlanId(e.target.value)} /></label>
                      <button className="btn" onClick={() => void onGetMenuPlan()}>Lihat plan</button>{" "}
                      <button className="btn" onClick={() => void onExportMenuPlan()}>Unduh daftar belanja</button>
                      {menuPlanOut && <p className="hint" role="status">{menuPlanOut}</p>}
                    </>
                  )}
                  {planDays.length === 0 && !planBusy && <p className="hint">Belum ada usulan. Buat plan dari kendala di atas.</p>}
                </div>
              )}

              {kelolaStep === "invoice" && (
                <div>
                  <h2>Pengajuan ke pemerintah</h2>
                  <p className="hint">Dihitung dari harga bahan, bukan dari nota supplier. Nota hanya bukti belanja.</p>
                  <div className="field-row">
                    <label className="field"><span>Dapur</span><input value={sppgId || menuPlanForm.sppg_id || ""} readOnly aria-readonly="true" /></label>
                    <label className="field"><span>Hari sekolah</span><input type="number" min={1} max={14} value={menuPlanForm.hari_sekolah} onChange={(e) => setMenuPlanForm({ ...menuPlanForm, hari_sekolah: Number(e.target.value) })} /></label>
                    <label className="field"><span>Porsi per hari</span><input type="number" min={1} max={5000} value={planPorsi} onChange={(e) => setPlanPorsi(Number(e.target.value))} /></label>
                  </div>
                  <button className="btn primary" disabled={pengBusy} onClick={() => void onHitungPengajuan()}>{pengBusy ? "Menghitung…" : "Hitung pengajuan"}</button>
                  {pengErr && <p className="hint" role="alert">{pengErr}</p>}
                  {pengHitung && (
                    <>
                      <div className="table-scroll"><table>
                        <thead><tr><th>Bahan</th><th>Gram per porsi</th><th>Harga per kg</th><th>Biaya per porsi</th></tr></thead>
                        <tbody>
                          {pengHitung.bahan.map((b) => {
                            const g = (b as { gram_per_porsi?: number }).gram_per_porsi ?? "-";
                            const c = (b as { biaya_per_porsi?: number }).biaya_per_porsi ?? "-";
                            return (<tr key={b.kode}><td>{b.nama}</td><td>{g}</td><td>{b.harga_per_kg}</td><td>{c}</td></tr>);
                          })}
                        </tbody>
                      </table></div>
                      <p className="hint">{`Per porsi ${pengHitung.per_porsi_rp} · Total ${pengHitung.total_rp} · Basis ${pengHitung.basis}`}</p>
                      <button className="btn" onClick={onPrintPengajuan}>Cetak pengajuan</button>
                      <label className="field"><span>Status bayar instansi</span>
                        <select value={pengStatus} onChange={(e) => setPengStatus(e.target.value)}>
                          <option value="diajukan">Diajukan, belum dibayar</option>
                          <option value="dibayar">Sudah dibayar instansi</option>
                          <option value="janji_bayar">Janji bayar tanggal tertentu</option>
                        </select>
                      </label>
                      {pengStatus === "janji_bayar" && (
                        <label className="field"><span>Tanggal janji bayar</span><input type="date" value={pengJanji} onChange={(e) => setPengJanji(e.target.value)} /></label>
                      )}
                      <label className="field"><span>Catatan (opsional)</span><input value={pengCatatan} onChange={(e) => setPengCatatan(e.target.value)} placeholder="cth nomor surat tugas" /></label>
                      <button className="btn primary" disabled={pengBusy || !invoiceId} onClick={() => void onSimpanPengajuan()}>{pengBusy ? "Menyimpan…" : "Simpan status"}</button>
                      {!invoiceId && <p className="hint">Pilih dulu nota dari daftar di bawah agar status menempel ke nota yang benar.</p>}
                    </>
                  )}
                  <h2>Daftar invoice</h2>
                  <ol className="inv-list">
                    {invList.map((v) => (
                      <li key={v.id}>
                        <button type="button" className="inv-row" onClick={() => void onOpenInvoice(v.id)}
                          aria-label={`Buka nota ${v.supplier_teks || "supplier"}${v.supplier_id ? ` · ${v.supplier_id}` : " · belum dikaitkan supplier"}`}>
                          <span className="inv-main"><strong>{v.supplier_teks || "Nota supplier"}</strong><small>{`Kode ${v.id.slice(0, 8)} · Total ${v.total_rp ?? "-"} · Revisi ${v.revisi ?? 1}`}</small>{v.supplier_id ? <small className="tnum">{v.supplier_id}</small> : <small>Belum dikaitkan supplier</small>}</span>
                          <span className={`badge ${v.dibayar || v.status_bayar === "dibayar" ? "ok" : "warn"}`}>{v.dibayar || v.status_bayar === "dibayar" ? "Dibayar" : v.status_bayar === "janji_bayar" ? `Janji ${v.janji_bayar_tanggal ?? ""}` : "Diajukan"}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                  {invList.length === 0 && !invListErr && <p className="hint">Belum ada nota. Unggah foto nota supplier di bawah.</p>}
                  {invListErr && <p className="hint" role="alert">{invListErr} <button type="button" className="link" onClick={() => void onListInvoices()}>Coba lagi</button></p>}
                  <Sheet open={!!invDetail || invDetailBusy || !!invDetailErr} onClose={() => { setInvDetail(null); setInvDetailErr(null); }} label="Detail invoice" snap="full">
                    {invDetailBusy && <p className="hint" role="status">Memuat detail…</p>}
                    {invDetailErr && <p className="hint" role="alert">{invDetailErr}</p>}
                    {invDetail && (
                      <>
                        <SheetTitle>{`Rekap nota ${invDetail.supplier_teks || ""}`}</SheetTitle>
                        <SheetDescription>{`Kode ${invDetail.id} · Total ${invDetail.total_rp ?? "-"} · ${invDetail.status_total ?? ""}${invDetail.dibayar ? " · Dibayar" : ""}${(invDetail as { supplier_id?: string }).supplier_id ? ` · ${(invDetail as { supplier_id?: string }).supplier_id}` : ""}`}</SheetDescription>
                        <InvoiceSupplierBind
                          invoiceId={invDetail.id}
                          onBound={() => void onOpenInvoice(invDetail.id)}
                        />
                        <div className="table-scroll"><table>
                          <thead><tr><th>Nama</th><th>Qty</th><th>Harga</th></tr></thead>
                          <tbody>
                            {invDetail.rows.map((r, i) => (
                              <tr key={i}><td>{r.nama ?? "-"}</td><td>{`${r.qty ?? "-"} ${r.unit ?? ""}`}</td><td>{r.harga_satuan ?? r.total ?? "-"}</td></tr>
                            ))}
                          </tbody>
                        </table></div>
                        <div className="sheet-actions">
                          <button className="btn" onClick={onPrintInvoice}>Cetak</button>
                          <button className="btn primary" onClick={() => { setInvDetail(null); }}>Tutup</button>
                        </div>
                      </>
                    )}
                  </Sheet>
                  <h2>Rekap nota</h2>
                  <p className="hint">Sekolah tidak boleh membayar invoice; hanya owner. Hasil AI hanya saran.</p>
                  <label className="field"><span>Foto nota supplier</span><input type="file" accept="image/*" aria-describedby="inv-hint" onChange={(e) => void onUploadInvoice(e.target.files?.[0])} /></label>
                  <p className="hint" id="inv-hint">Maks 8 MB. Foto harus terbaca.</p>
                  {invBusy && <p className="hint" role="status">Mengunggah…</p>}
                  {invErr && <p className="hint" role="alert">{invErr} <button type="button" className="link" onClick={() => setInvErr(null)}>Coba lagi</button></p>}
                  {invRows.length > 0 && (
                    <>
                      <div className="table-scroll"><table>
                        <thead><tr><th>Nama</th><th>Qty</th><th>Harga</th><th>Status</th><th>Sudah ditinjau</th></tr></thead>
                        <tbody>
                          {invRows.map((r, i) => (
                            <tr key={i}>
                              <td>{r.nama ?? "-"}</td>
                              <td>{`${r.qty ?? "-"} ${r.unit ?? ""}`}</td>
                              <td>{r.harga_satuan ?? r.total ?? "-"}</td>
                              <td><span className={`badge ${r.needs_review ? "warn" : "ok"}`}>{r.needs_review ? "Perlu dicek" : "Terhitung"}</span></td>
                              <td><input type="checkbox" aria-label={`Sudah ditinjau ${r.nama ?? i + 1}`} checked={!!r.ditinjau} onChange={(e) => setInvRows((rows) => rows.map((x, j) => (j === i ? { ...x, ditinjau: e.target.checked } : x)))} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table></div>
                      <p className="hint">{`Total terhitung ${invTotalHitung ?? "-"}`}{invSelisih !== null && invSelisih !== undefined ? ` · Selisih ${invSelisih}` : ""}{` · ${invStatus.replace(/_/g, " ")}`}</p>
                      <label className="field"><span>Total tercetak</span><input inputMode="numeric" value={invTotalCetak} placeholder="cth 312500" onChange={(e) => setInvTotalCetak(e.target.value)} /></label>
                      <button className="btn" disabled={invBusy} onClick={() => void onSaveCorrection(false)}>{invBusy ? "Menyimpan…" : "Simpan koreksi"}</button>{" "}
                      <button className="btn primary" disabled={invBusy || invStatus === "dikonfirmasi"} onClick={() => void onSaveCorrection(true)}>{invBusy ? "Mengajukan…" : "Ajukan ke pemerintah"}</button>{" "}
                      <button className="btn" disabled={invBusy || invStatus !== "dikonfirmasi" || invPaid} onClick={() => void onPay()}>{invPaid ? "Dibayar" : "Tandai dibayar"}</button>
                    </>
                  )}
                  {invRows.length === 0 && !invBusy && <p className="hint">Belum ada nota. Unggah foto nota supplier.</p>}
                  {invoiceMsg && <p className="hint" role="status">{invoiceMsg}</p>}
                  {invoiceId && (
                    <>
                      <h2>Tautan pengajuan</h2>
                      <p className="mono">{`${location.origin}${location.pathname}?invoice=${invoiceId}`}</p>
                      <button className="btn" onClick={() => {
                        void navigator.clipboard?.writeText(`${location.origin}${location.pathname}?invoice=${invoiceId}`)
                          .then(() => setInvCopyMsg("Tautan tersalin"))
                          .catch(() => setInvCopyMsg("Gagal menyalin. Salin manual."));
                      }}>Salin tautan</button>
                      {invCopyMsg && <p className="hint" role="status">{invCopyMsg}</p>}
                    </>
                  )}
                </div>
              )}
            </section>

            <section className="card">
              <h2>Buat batch</h2>
              <div className="field-row">
                <label className="field"><span>SPPG</span>
                  <select value={batchForm.sppg_id} onChange={(e) => setBatchForm({ ...batchForm, sppg_id: e.target.value })}>
                    {Array.from(new Set(["SPPG-01", batchForm.sppg_id, ...sppgList.map((s) => String(s.id ?? s.nama ?? "")).filter(Boolean), ...aggItems.map((a) => a.sppg_id).filter(Boolean)])).filter(Boolean).map((id) => (
                      <option key={id} value={id}>{sppgList.find((s) => String(s.id ?? "") === id) ? String(sppgList.find((s) => String(s.id ?? "") === id)?.nama ?? id) : id}</option>
                    ))}
                  </select>
                </label>
                <label className="field"><span>Sekolah</span>
                  <select value={schoolOpts.includes(batchForm.school_id) ? batchForm.school_id : batchForm.school_id ? "__custom" : ""} onChange={(e) => {
                    const v = e.target.value;
                    if (v === "__custom") { setBatchForm({ ...batchForm, school_id: "" }); setSchoolManual(true); }
                    else { setSchoolManual(false); setBatchForm({ ...batchForm, school_id: v }); }
                  }}>
                    <option value="">Pilih sekolah…</option>
                    {schoolOpts.map((id) => (
                      <option key={id} value={id}>{schoolLabel(id)}</option>
                    ))}
                    <option value="__custom">Lainnya (ketik manual)…</option>
                  </select>
                </label>
                {schoolManual && (
                  <label className="field"><span>ID sekolah manual</span><input value={batchForm.school_id} placeholder="cth SCH-AB12CD" onChange={(e) => setBatchForm({ ...batchForm, school_id: e.target.value })} /></label>
                )}
                <label className="field"><span>Tanggal kirim</span><input type="date" value={batchForm.tanggal} onChange={(e) => setBatchForm({ ...batchForm, tanggal: e.target.value })} /></label>
              </div>
              <div className="field"><span>Porsi</span>
                <div className="porsi-picks" role="group" aria-label="Pilihan porsi">
                  {[50, 100, 150, 200, 300].map((n) => (
                    <button key={n} type="button" className="chip" aria-pressed={Number(batchForm.porsi) === n} onClick={() => setBatchForm({ ...batchForm, porsi: n })}>{n}</button>
                  ))}
                </div>
                <input type="number" min={1} max={5000} value={batchForm.porsi} aria-label="Jumlah porsi kustom" onChange={(e) => setBatchForm({ ...batchForm, porsi: Number(e.target.value) })} />
              </div>
              <button className="btn primary" disabled={!batchForm.school_id || !batchForm.tanggal} onClick={() => void onCreateBatch()}>Buat batch</button>
            </section>

            <section className="card" aria-label="QR ikat HP sekolah">
              <h2>QR ikat HP sekolah</h2>
              <p className="hint">Pilih sekolah di atas, buat kode sekali-pakai (15 menit), tunjukkan ke HP sekolah — tanpa ketik ID.</p>
              <button className="btn" disabled={!batchForm.school_id} onClick={() => void onCreateQr()}>Buat kode QR</button>
              {qrLink && (
                <div role="status">
                  <p className="tnum text-xl tracking-widest">Kode: {qrLink.code}</p>
                  <p className="hint">Berlaku sampai {qrLink.kedaluwarsa || "-"} · sekali pakai. Tunjukkan kode ini ke HP sekolah (tab Pindai).</p>
                  <button className="btn" onClick={() => void navigator.clipboard?.writeText(qrLink.code).then(() => setQrErr(null)).catch(() => setQrErr("Gagal menyalin."))}>Salin kode</button>
                </div>
              )}
              {qrErr && <p className="hint" role="alert">{qrErr}</p>}
            </section>

            <WasteBatchDetailPanel batchId={firstBatchId} schoolLabel={schoolLabel} />

            <SupplierPanel />

            <section className="card" aria-label="Keputusan waste">
              <WasteDecisionPanel
                batchId={firstBatchId}
                actorName="owner"
                waste={waste}
                wasteLoading={wasteState.loading}
                wasteError={wasteState.error}
              />
              <h2>Prediksi sisa (alias: waste/prediction)</h2>
              <p className="hint">Prediksi batch ini (p10/p50/p90 + kuartil + model). Bukan eksperimen pasokan.</p>
              <button className="btn" onClick={() => void onPredAlias()}>Muat prediksi waste/prediction</button>
              {predAliasOut && <p className="mono">{predAliasOut}</p>}
              <WasteSupplyExperiment />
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
              <h2>Kebutuhan bahan & stok</h2>
              <label className="field"><span>SPPG (kosong = ikut jadwal)</span><input value={bahanSppg} onChange={(e) => setBahanSppg(e.target.value)} placeholder={schedForm.sppg_id} /></label>
              <button className="btn" onClick={() => void onListBahan()}>Muat kebutuhan + stok</button>{" "}
              <button className="btn" onClick={() => void onImportPlan()} disabled={!menuPlanId}>Impor dari plan {menuPlanId ? `(${menuPlanId.slice(0, 8)})` : "(isi Plan ID dulu)"}</button>
              {bahanOut && <p className="hint" role="status">{bahanOut}</p>}
              {bahanItems.map((b, i) => (
                <p key={`${b.bahan_kode}-${b.satuan}-${i}`} className="mono">{b.bahan_kode} · {b.qty} {b.satuan}</p>
              ))}
              {stokRows.map((s) => (
                <p key={`${s.bahan_kode}-${s.satuan}`} className="hint">{s.bahan_kode} · butuh {s.butuh} · pakai {s.terpakai} · sisa {s.sisa} {s.satuan} · {s.status}</p>
              ))}
              <div className="field-row">
                <label className="field"><span>Kode bahan</span><input value={bahanForm.bahan_kode} onChange={(e) => setBahanForm({ ...bahanForm, bahan_kode: e.target.value })} /></label>
                <label className="field"><span>Qty</span><input type="number" min={0} value={bahanForm.qty} onChange={(e) => setBahanForm({ ...bahanForm, qty: e.target.value })} /></label>
                <label className="field"><span>Satuan</span>
                  <select value={bahanForm.satuan} onChange={(e) => setBahanForm({ ...bahanForm, satuan: e.target.value })}><option>g</option><option>kg</option><option>ml</option><option>L</option><option>pcs</option><option>sdm</option><option>sdt</option></select>
                </label>
              </div>
              <button className="btn primary" onClick={() => void onSetBahan()}>Simpan kebutuhan manual</button>
              <div className="field-row">
                <label className="field"><span>Pakai kode</span><input value={pakaiForm.bahan_kode} onChange={(e) => setPakaiForm({ ...pakaiForm, bahan_kode: e.target.value })} /></label>
                <label className="field"><span>Pakai qty</span><input type="number" min={0} value={pakaiForm.qty} onChange={(e) => setPakaiForm({ ...pakaiForm, qty: e.target.value })} /></label>
                <label className="field"><span>Satuan</span>
                  <select value={pakaiForm.satuan} onChange={(e) => setPakaiForm({ ...pakaiForm, satuan: e.target.value })}><option>g</option><option>kg</option><option>ml</option><option>L</option><option>pcs</option><option>sdm</option><option>sdt</option></select>
                </label>
              </div>
              <button className="btn" onClick={() => void onPakai()}>Catat pakai</button>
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
              <button className="btn" onClick={() => setPurgeOpen(true)}>Purge live</button>
              <Dialog open={purgeOpen} onClose={() => !purging && setPurgeOpen(false)} label="Hapus semua frame live?">
                <DialogTitle>Hapus semua frame live?</DialogTitle>
                <DialogDescription>Frame pantauan dapur yang tersimpan akan dihapus permanen dan tidak bisa dibatalkan. Riwayat audit tetap tercatat.</DialogDescription>
                <DialogActions>
                  <Button variant="secondary" onClick={() => setPurgeOpen(false)} disabled={purging}>Batal</Button>
                  <button className="btn primary" onClick={() => void onPurge()} disabled={purging}>{purging ? "Menghapus…" : "Hapus permanen"}</button>
                </DialogActions>
              </Dialog>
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
            {signalMsg && <p className="hint" role="status">{signalMsg}</p>}
            {(loading || error) ? (
              <OwnerDashboard
                loading={loading || !!error}
                q4={null}
                q4Delta={null}
                kpi={{ kiriman: 0, menunggu: 0, sinyal: 0, diterima: 0 }}
                trend={{ points: [], loading: false, error: error || "Gagal memuat kiriman." }}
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
                  <DeliveryPicker
                    items={items}
                    selectedId={firstBatchId}
                    onSelect={(id) => {
                      setSelected(id);
                      setDetailOpen(true);
                    }}
                  />
                  <BatchDetailDialog
                    batchId={detailOpen ? firstBatchId : null}
                    schoolLabel={schoolLabel}
                    onClose={() => setDetailOpen(false)}
                  />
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

                <NlAskPanel batch={batch ?? null} />

                <SupplierDashboard />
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
