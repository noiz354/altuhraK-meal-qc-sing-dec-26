import { useEffect, useRef, useState } from "react";
import { LangSwitch, t } from "./i18n.js";
import { AppFooter, Clock } from "./shell.js";
import { useBatchList, useWaste, useSettings } from "./api.js";
import { BatchListSchema, WasteSchema, type Batch, type Waste } from "@shared/schemas";
import { SettingValueSchema } from "@shared/forms";
import { EmptyState, SuccessState, PartialState } from "@shared/states/index";
import { CctvPage } from "./CctvPage";
import { guardedSubmit, stableIdem, resetIdem } from "@shared/flowGuard";
import { SafeHtmlRenderer } from "@shared/sandbox/SafeHtmlRenderer";

const SETTING_FIELDS: Record<string, [string, string][]> = {
  coldchain: [["temp_min_c", "Suhu min (°C)"], ["temp_max_c", "Suhu max (°C)"]],
  akg: [["energy_kcal_min", "Energi min (kkal)"], ["energy_kcal_max", "Energi max (kkal)"], ["protein_g_min", "Protein min (g)"]],
  rag: [["min_similarity", "Similarity min"], ["top_k", "Top K"]],
  triage: [["min_confidence", "Confidence min"]],
  escalation: [["tier1_minutes", "Tier 1 (mnt)"], ["tier2_minutes", "Tier 2 (mnt)"], ["tier3_minutes", "Tier 3 (mnt)"]],
};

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
    const value: Record<string, number> = { ...(settings[key] || {}), ...(Object.fromEntries(Object.entries(drafts[key] ?? {}).map(([k, v]) => [k, Number(v)]))) };
    const parsed = SettingValueSchema.safeParse(value);
    if (!parsed.success) { setMsg(`Nilai ${key} tidak valid: ${parsed.error.issues[0]?.message ?? "angka saja"}`); return; }
    const idem = stableIdem(idemRef);
    return guardedSubmit(saving === key, (v) => setSaving(v ? key : null), async () => {
      try { await saveSetting(key, parsed.data); setMsg(`${key} tersimpan`); resetIdem(idemRef); }
      catch (e) { setMsg(`Gagal simpan ${key}: ${(e as Error).message}`); }
    }, () => setMsg("Sedang menyimpan… ditunggu dulu."));
  };

  if (loading) return <p className="hint">Memuat settings…</p>;
  if (error) return <p className="hint">Gagal memuat settings: {error}</p>;

  return (
    <div>
      {msg && <p className="hint">{msg}</p>}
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

function DecisionCard({ decision, onReview }: { decision: { title: string; meta: string; evidence?: string[]; confidence?: number; actionHint?: string }; onReview: (d: { title: string; meta: string; evidence?: string[]; confidence?: number }) => void }) {
  return (
    <article className="card" style={{ display: "flex", gap: 12 }}>
      <strong className="kpi-value">{decision.confidence?.toFixed(2) ?? "—"}</strong>
      <div style={{ flex: 1 }}>
        <h3>{decision.title}</h3>
        <p className="hint">{decision.meta}</p>
        <div>{decision.evidence?.map((e, i) => <span key={i} className="chip">{e}</span>)}</div>
      </div>
      <button className="btn primary" onClick={() => onReview(decision)}>
        Tinjau
      </button>
    </article>
  );
}

function SisaTable({ rows }: { rows: Array<Batch & { Q1?: number | null; Q2?: number | null; Q3?: number | null; Q4?: number | null }> }) {
  if (!rows?.length) return <EmptyState title="Belum ada batch hari ini" body="Mulai dari unggah bukti pertama di layar Dapur." />;
  const wasteParsed = rows.map((r) => {
    const parsed = WasteSchema.safeParse({ Q1: r.Q1, Q2: r.Q2, Q3: r.Q3, Q4: r.Q4 });
    return parsed.success ? parsed.data : { Q1: null, Q2: null, Q3: null, Q4: null };
  });
  const hasPartial = wasteParsed.some((w) => [w.Q1, w.Q2, w.Q3, w.Q4].some((v) => v === null));
  return (
    <div>
      {hasPartial && <PartialState title="Data sebagian" body="Belum semua kuadran terisi di sekolah ini." />}
      <table>
      <thead><tr><th>Sekolah</th><th>Q1</th><th>Q2</th><th>Q3</th><th>Q4</th><th>Status</th></tr></thead>
      <tbody>
        {rows.map((r, i) => {
          const w = wasteParsed[i];
          return (
            <tr key={r.batch_id}>
              <th>{r.school_id}<small>{r.porsi} ompreng</small></th>
              <td><span className="qbar"><i style={{ width: `${w.Q1 ?? 0}%` }} /></span>{w.Q1 ?? "—"}%</td>
              <td><span className="qbar"><i style={{ width: `${w.Q2 ?? 0}%` }} /></span>{w.Q2 ?? "—"}%</td>
              <td><span className="qbar warn"><i style={{ width: `${w.Q3 ?? 0}%` }} /></span>{w.Q3 ?? "—"}%</td>
              <td><span className="qbar danger"><i style={{ width: `${w.Q4 ?? 0}%` }} /></span>{w.Q4 ?? "—"}%</td>
              <td><span className={`badge ${r.status === "diterima" ? "ok" : "warn"}`}>{r.status}</span></td>
            </tr>
          );
        })}
      </tbody>
    </table>
      <SuccessState title="Semua batch tampil" />
    </div>
  );
}

export default function App() {
  const { data, loading, error } = useBatchList() as { data: { items?: Batch[] } | null; loading: boolean; error: string | null };
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState("keputusan"); // keputusan | settings | cctv
  const [review, setReview] = useState<{ title: string; meta: string; evidence?: string[] } | null>(null);
  const waste = useWaste(selected) as Waste | null;

  const [decisions] = useState([
    { title: "Revisi menu: porsi nasi −10%, ganti lauk asin", meta: "Q3 58% · Q4 31% · 3 hari data", evidence: ["AI", "foto Q4", "catatan chef"], confidence: 0.72 },
    { title: "Alihkan 40 ompreng ke Yayasan Al-Hikmah", meta: "Suhu 48 °C · 09.40 · belum diverifikasi petugas", evidence: ["AI", "bukan otomatis layak donasi"], confidence: 0.64 },
    { title: "Buka insiden: 3 siswa SDN 05 melaporkan mual", meta: "Laporan guru 12.10 · belum ada konfirmasi medis", evidence: ["AI", "jangan sebut keracunan"], confidence: 0.81 },
  ]);

  const parsed = BatchListSchema.safeParse(data ?? {});
  const items = parsed.success ? parsed.data.items : [];

  return (
    <>
      <header>
        <strong>Meal QC — Web Owner</strong>
        <nav>
          <span className="chip">12 sekolah</span>
          <span className="chip">1.240 ompreng</span>
          <span className="chip">Sinkron 12.41</span>
          <button className="btn" onClick={() => setPage("keputusan")}>Keputusan</button>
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

            <div className="alertbar" role="alert">
              <strong>Q4 SDN 05 di bawah 35% tiga hari berturut</strong>
              <p>Sisa tinggi bukan bukti selera. Cek porsi, lauk, dan waktu makan sebelum menyimpulkan.</p>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <section className="card">
                <h2>Keputusan menunggu (3)</h2>
                {decisions.map((d, i) => <DecisionCard key={i} decision={d} onReview={setReview} />)}
              </section>
              <section className="card">
                <h2>Sisa per sekolah</h2>
                {loading && <p className="hint">Memuat batch…</p>}
                {error && <p className="hint">Gagal memuat: {error} — coba lagi.</p>}
                {!loading && !error && (
                  <>
                    <SisaTable rows={items.map((b) => ({ ...b, Q1: null, Q2: null, Q3: null, Q4: null }))} />
                    <p className="hint">Klik batch untuk detail waste via API.</p>
                    {items.map((b) => (
                      <button key={b.batch_id} className="btn" onClick={() => setSelected(b.batch_id)}>
                        {b.batch_id} · {b.school_id}
                      </button>
                    ))}
                    {selected && waste && <p className="hint">Waste {selected}: Q1 {waste.Q1}% · Q2 {waste.Q2}% · Q3 {waste.Q3}% · Q4 {waste.Q4}%</p>}
                  </>
                )}
              </section>
            </div>

            <p className="hint">Output AI advisory. Setiap angka menunjuk bukti; keputusan tetap di tangan petugas.</p>
          </>
        )}
      </main>
      <AppFooter />
      {review && (
        <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.4)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
          <div style={{ background: "var(--card)", color: "var(--fg)", borderRadius: 12, padding: 16, width: "min(560px, 100%)", maxHeight: "80vh", overflow: "auto" }}>
            <h2>{review.title}</h2>
            <p className="hint">{review.meta}</p>
            <SafeHtmlRenderer html={`<p>Bukti: ${review.evidence?.join(" · ") ?? "—"}</p><p>Keputusan tetap di tangan petugas (P4 advisory).</p>`} />
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button className="btn primary" onClick={() => setReview(null)}>Tandai diterima</button>
              <button className="btn warn" onClick={() => setReview(null)}>Tolak dengan alasan</button>
              <button className="btn" onClick={() => setReview(null)}>Kirim ke petugas medis</button>
              <button className="btn" onClick={() => setReview(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
