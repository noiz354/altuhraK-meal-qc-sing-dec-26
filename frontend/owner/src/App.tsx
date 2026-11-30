// @ts-nocheck
// Layar Owner: "Keputusan pagi ini" (flow PDF 04). Menggabungkan versi sebelum migrasi TSX (label ramah, logo)
// dengan tambahan PR #9 (halaman CCTV, flowGuard) dan celah flow: KPI, sisa nyata, sheet tinjau, sinyal lapangan.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LangSwitch } from "./i18n.js";
import { AppFooter, Clock } from "./shell.js";
import { useBatchList, useSettings } from "./api.js";
import { CctvPage } from "./CctvPage";
import { guardedSubmit, stableIdem, resetIdem } from "@shared/flowGuard";

const API_KEY = import.meta.env?.VITE_API_KEY || "dev-admin-token";
const H = { "X-Api-Key": API_KEY };
const getJson = (path) => fetch(path, { headers: H }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

const SETTING_FIELDS = {
  coldchain: [["temp_min_c", "Suhu terendah (°C)"], ["temp_max_c", "Suhu tertinggi (°C)"]],
  akg: [["energy_kcal_min", "Energi terendah (kkal)"], ["energy_kcal_max", "Energi tertinggi (kkal)"], ["protein_g_min", "Protein terendah (g)"]],
  rag: [["min_similarity", "Kemiripan jawaban minimum"], ["top_k", "Jumlah dokumen rujukan"]],
  triage: [["min_confidence", "Keyakinan AI minimum"]],
  escalation: [["tier1_minutes", "Tahap 1 (menit)"], ["tier2_minutes", "Tahap 2 (menit)"], ["tier3_minutes", "Tahap 3 (menit)"]],
};
const SETTING_TITLES = { coldchain: "Rantai dingin", akg: "Angka gizi (AKG)", rag: "Tanya SOP", triage: "Triase sinyal", escalation: "Eskalasi" };
const STATUS_LABEL = { dikirim: "Dikirim", diterima: "Diterima", dihitung: "Dihitung", dibalikkan: "Ompreng kembali", tidak_diterima: "Ditolak sekolah" };
const URGENCY = { high: { label: "Kritis", tone: "danger", rank: 0 }, medium: { label: "Peringatan", tone: "warn", rank: 1 }, low: { label: "Info", tone: "ok", rank: 2 } };
const short = (id) => `#${String(id).slice(-6)}`;

function SettingsPage() {
  const { settings, loading, error, saveSetting } = useSettings();
  const [drafts, setDrafts] = useState({});
  const [saving, setSaving] = useState(null);
  const [msg, setMsg] = useState(null);
  const idemRef = useRef(null);

  const val = (key, field) => drafts[key]?.[field] ?? String(settings[key]?.[field] ?? "");

  const save = async (key) => {
    const value = { ...(settings[key] || {}) };
    for (const [k, v] of Object.entries(drafts[key] || {})) value[k] = Number(v);
    if (Object.values(value).some((v) => !Number.isFinite(v))) { setMsg(`${SETTING_TITLES[key]}: isi dengan angka saja.`); return; }
    stableIdem(idemRef);
    return guardedSubmit(saving === key, (v) => setSaving(v ? key : null), async () => {
      try { await saveSetting(key, value); setMsg(`${SETTING_TITLES[key]} tersimpan`); resetIdem(idemRef); }
      catch { setMsg(`Gagal menyimpan ${SETTING_TITLES[key]}. Coba lagi.`); }
    }, () => setMsg("Sedang menyimpan. Tunggu sebentar."));
  };

  if (loading) return <p className="hint">Memuat pengaturan…</p>;
  if (error) return <p className="hint">Gagal memuat pengaturan. Coba lagi.</p>;

  return (
    <div>
      {msg && <p className="hint" role="status">{msg}</p>}
      {Object.entries(SETTING_FIELDS).map(([key, fields]) => (
        <section key={key} className="card">
          <h2>{SETTING_TITLES[key]}</h2>
          {fields.map(([field, label]) => (
            <label key={field} style={{ display: "block", margin: "8px 0" }}>
              {label}{" "}
              <input type="number" step="any" inputMode="decimal" value={val(key, field)}
                onChange={(e) => setDrafts((d) => ({ ...d, [key]: { ...(d[key] || {}), [field]: e.target.value } }))} />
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

// Data keputusan contoh (flow 2.1-2.3). Belum ada endpoint keputusan; ditandai data simulasi.
const DECISIONS = [
  { id: "menu", title: "Revisi menu: porsi nasi −10%, ganti lauk asin", meta: "Q3 58% · Q4 31% · 3 hari data", evidence: ["AI", "foto Q4", "catatan chef"], confidence: 0.72,
    options: ["Terapkan revisi menu", "Uji di 1 sekolah dulu"] },
  { id: "alih", title: "Alihkan 40 ompreng ke Yayasan Al-Hikmah", meta: "Suhu 48 °C · 09.40 · belum diverifikasi petugas", evidence: ["AI", "bukan otomatis layak donasi"], confidence: 0.64,
    options: ["Tahan sampai petugas memverifikasi", "Alihkan setelah diverifikasi"] },
  { id: "insiden", title: "Buka insiden: 3 siswa SDN 05 melaporkan mual", meta: "Laporan guru 12.10 · belum ada konfirmasi medis", evidence: ["AI", "jangan sebut keracunan"], confidence: 0.81,
    options: ["Buka insiden dan kabari petugas medis", "Pantau dulu, minta laporan lanjutan"] },
];
const ALWAYS = ["Minta bukti tambahan", "Tutup tanpa tindak lanjut"];

function DecisionCard({ decision, done, onReview }) {
  return (
    <article className={`card decision-card${done ? " done" : ""}`}>
      <strong className="kpi-value">{decision.confidence.toFixed(2)}</strong>
      <div className="decision-body">
        <h3>{decision.title}</h3>
        <p className="hint">{decision.meta}</p>
        <div>{decision.evidence.map((e) => <span key={e} className="chip">{e}</span>)}</div>
        {done && <p className="hint"><span className="badge ok">Tercatat</span> {done.note ? `${done.choice}: ${done.note}` : done.choice}</p>}
      </div>
      {!done && <button className="btn primary" onClick={() => onReview(decision)}>Tinjau</button>}
    </article>
  );
}

// Sheet tinjau (flow 2.4-2.8, 8.4): pilih satu opsi, konfirmasi. Menutup tanpa tindak lanjut wajib catatan.
function ReviewSheet({ decision, onCancel, onConfirm }) {
  const [choice, setChoice] = useState(null);
  const [note, setNote] = useState("");
  const needsNote = choice === "Tutup tanpa tindak lanjut";
  const ok = choice && (!needsNote || note.trim().length >= 3);
  return (
    <div className="sheet-backdrop" role="presentation" onClick={onCancel}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="rev-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="rev-title">{decision.title}</h2>
        <p className="hint">{decision.meta}</p>
        <p className="hint">{`Saran AI, keyakinan ${decision.confidence.toFixed(2)}. Bukti: ${decision.evidence.join(" · ")}. Keputusan tetap di tangan owner.`}</p>
        <fieldset className="options">
          <legend>Pilih tindakan</legend>
          {[...decision.options, ...ALWAYS].map((o) => (
            <label key={o} className={`option${choice === o ? " on" : ""}`}>
              <input type="radio" name="opsi" checked={choice === o} onChange={() => setChoice(o)} /> {o}
            </label>
          ))}
        </fieldset>
        {needsNote && (
          <label className="field-block">Catatan alasan
            <textarea rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        )}
        <div className="sheet-actions">
          <button className="btn" onClick={onCancel}>Batal</button>
          <button className="btn primary" disabled={!ok} onClick={() => onConfirm({ choice, note: note.trim() })}>Konfirmasi keputusan</button>
        </div>
      </div>
    </div>
  );
}

function SisaTable({ rows }) {
  if (!rows.length) return <p className="hint">Belum ada kiriman hari ini. Mulai dari unggah bukti pertama di layar Dapur.</p>;
  const cell = (v, tone) => (
    <td><span className={`qbar${tone ? ` ${tone}` : ""}`}><i style={{ width: `${v ?? 0}%` }} /></span>{v != null ? `${v}%` : "-"}</td>
  );
  return (
    <div className="table-scroll"><table>
      <thead><tr><th>Sekolah</th><th>Q1</th><th>Q2</th><th>Q3</th><th>Q4</th><th>Status</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.batch_id}>
            <th>{r.school_id}<small>{`${r.porsi} ompreng · ${r.tanggal || ""} · ${short(r.batch_id)}`}</small>{r.driver && <small className="driver">{r.driver}</small>}</th>
            {cell(r.waste?.Q1)}{cell(r.waste?.Q2)}{cell(r.waste?.Q3, "warn")}{cell(r.waste?.Q4, "danger")}
            <td><span className={`badge ${r.status === "tidak_diterima" ? "danger" : r.status === "dikirim" ? "warn" : "ok"}`}>{STATUS_LABEL[r.status] || r.status}</span></td>
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}

// Sinyal lapangan (flow 1.6, 4.1-4.4): urut kritis, peringatan, info; filter chip; konfirmasi dua tap; audit +1.
function SignalPanel({ signals, handled, onFollowUp }) {
  const [filter, setFilter] = useState("semua");
  const [armed, setArmed] = useState(null);
  const shown = signals.filter((s) => filter === "semua" || s.urgency === filter);
  const FILTERS = [["semua", "Semua"], ["high", "Kritis"], ["medium", "Peringatan"], ["low", "Info"]];
  return (
    <section className="card">
      <h2>{`Sinyal lapangan (${signals.filter((s) => !handled[s.signal_id]).length} baru)`}</h2>
      <div className="filters" role="group" aria-label="Saring sinyal">
        {FILTERS.map(([k, l]) => <button key={k} className={`chip${filter === k ? " on" : ""}`} aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}
      </div>
      {!shown.length && <p className="hint">Belum ada sinyal untuk saringan ini.</p>}
      <ul className="signals">
        {shown.slice(0, 12).map((s) => {
          const u = URGENCY[s.urgency] || URGENCY.low;
          const done = handled[s.signal_id];
          return (
            <li key={s.signal_id} className={done ? "done" : ""}>
              <span className={`badge ${u.tone}`}>{u.label}</span>
              <div>
                <p>{s.text}</p>
                <small className="hint">{`${s.school_id} · ${s.source === "sopir" ? "Sopir" : s.source === "sekolah" ? "Sekolah" : s.source} · ${new Date(s.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`}</small>
              </div>
              {done ? <span className="badge ok">Ditindaklanjuti</span> : (
                <button className={`btn${armed === s.signal_id ? " primary" : ""}`}
                  onClick={() => { if (armed === s.signal_id) { setArmed(null); onFollowUp(s); } else setArmed(s.signal_id); }}>
                  {armed === s.signal_id ? "Tap lagi untuk konfirmasi" : "Tindak lanjut"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function App() {
  const { data, loading, error } = useBatchList();
  const [page, setPage] = useState("keputusan"); // keputusan | settings | cctv
  const [review, setReview] = useState(null);
  const [done, setDone] = useState({});
  const [waste, setWaste] = useState({});
  const [signals, setSignals] = useState([]);
  const [handled, setHandled] = useState({});
  const [toast, setToast] = useState("");

  const items = data?.items || [];

  // Sisa Q1-Q4 + sinyal per kiriman (maks. 20 kiriman terbaru).
  const loadDetails = useCallback(async () => {
    const top = items.slice(0, 20);
    const ws = await Promise.all(top.map((b) => getJson(`/v1/batches/${b.batch_id}/waste`)));
    setWaste(Object.fromEntries(top.map((b, i) => [b.batch_id, ws[i]])));
    const ss = await Promise.all(top.map((b) => getJson(`/v1/batches/${b.batch_id}/signals`)));
    const all = top.flatMap((b, i) => (ss[i]?.items || []).map((s) => ({ ...s, batch_id: b.batch_id, school_id: b.school_id })));
    all.sort((a, b) => ((URGENCY[a.urgency]?.rank ?? 3) - (URGENCY[b.urgency]?.rank ?? 3)) || String(b.created_at).localeCompare(String(a.created_at)));
    setSignals(all);
  }, [items.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (items.length) void loadDetails(); }, [items.length, loadDetails]);

  // Status sopir (flow Sopir 5.3): laporan "Tiba" atau kendala terakhir dari sopir per kiriman.
  const driverOf = useMemo(() => {
    const m = {};
    for (const s of [...signals].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))) {
      if (s.source !== "sopir") continue;
      if (s.text.startsWith("Tiba")) m[s.batch_id] = "Sopir: tiba di sekolah";
      else if (s.text.startsWith("Kendala jalan: ")) m[s.batch_id] = `Sopir: ${s.text.slice("Kendala jalan: ".length)}`;
    }
    return m;
  }, [signals]);

  const rows = items.map((b) => ({ ...b, waste: waste[b.batch_id], driver: b.status === "dikirim" ? driverOf[b.batch_id] : null }));
  const pending = DECISIONS.filter((d) => !done[d.id]).length;
  const kpis = [
    ["Kiriman", items.length],
    ["Diterima sekolah", items.filter((b) => ["diterima", "dihitung", "dibalikkan"].includes(b.status)).length],
    ["Keputusan menunggu", pending],
    ["Sinyal baru", signals.filter((s) => !handled[s.signal_id]).length],
  ];

  function say(text) { setToast(text); setTimeout(() => setToast(""), 4000); }

  async function followUp(s) {
    const r = await fetch(`/v1/batches/${s.batch_id}/signals/${s.signal_id}/follow-up`, {
      method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ oleh: "owner", tindakan: "ditindaklanjuti" }),
    }).catch(() => null);
    if (r?.ok) { setHandled((h) => ({ ...h, [s.signal_id]: true })); say("Sinyal ditindaklanjuti. Jejak audit bertambah 1."); }
    else say("Gagal menyimpan. Coba lagi.");
  }

  return (
    <>
      <header>
        <strong className="brand-name"><img src="/logo-mark.png" alt="" width="24" height="24" style={{ borderRadius: "50%", verticalAlign: "-6px", marginRight: 8 }} />Meal QC · Owner</strong>
        <nav>
          <span className="owner-chips"><span className="chip">{`${new Set(items.map((b) => b.school_id)).size} sekolah`}</span><span className="chip">{`${items.reduce((n, b) => n + (b.porsi || 0), 0)} ompreng`}</span></span>
          <button className={`btn${page === "keputusan" ? " primary" : ""}`} onClick={() => setPage("keputusan")}>Keputusan</button>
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

            <div className="alertbar" role="alert">
              <strong>Q4 SDN 05 di bawah 35% tiga hari berturut</strong>
              <p>Sisa tinggi bukan bukti selera. Cek porsi, lauk, dan waktu makan sebelum menyimpulkan.</p>
            </div>

            <div className="kpis" aria-label="Ringkasan hari ini">
              {kpis.map(([label, value]) => <div key={label} className="card kpi"><span className="kpi-value">{value}</span><span className="hint">{label}</span></div>)}
            </div>

            <div className="owner-grid">
              <section className="card">
                <h2>{`Keputusan menunggu (${pending})`}</h2>
                <p className="hint"><span className="chip">Data simulasi</span></p>
                {DECISIONS.map((d) => <DecisionCard key={d.id} decision={d} done={done[d.id]} onReview={setReview} />)}
              </section>
              <section className="card">
                <h2>Sisa per sekolah</h2>
                {loading && <p className="hint">Memuat kiriman…</p>}
                {error && <p className="hint">Gagal memuat data. Coba lagi.</p>}
                {!loading && !error && <SisaTable rows={rows} />}
              </section>
            </div>

            <SignalPanel signals={signals} handled={handled} onFollowUp={followUp} />

            <p className="hint">Hasil AI hanya saran. Setiap angka punya bukti; keputusan tetap di tangan petugas.</p>
          </>
        )}
      </main>
      <AppFooter />
      {toast && <div className="toast" role="status">{toast}</div>}
      {review && (
        <ReviewSheet decision={review} onCancel={() => setReview(null)}
          onConfirm={(r) => { setDone((d) => ({ ...d, [review.id]: r })); setReview(null); say("Keputusan tercatat."); }} />
      )}
    </>
  );
}
