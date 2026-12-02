// Ringkasan: satu layar untuk tahu keadaan sistem sebelum menyentuh fitur.
// Semua angka berasal dari endpoint nyata; tidak ada nilai contoh.
import { useEffect, useState } from "react";
import { Activity, ClipboardCheck, Sparkles } from "lucide-react";
import type { Batch, Provider } from "@shared/schemas";
import { Skeleton } from "@shared/ui/index";
import { getPlatformMetrics, listJobs, listOutbox, listProviders } from "../api";
import { Feedback, Kpi, Tag, useAction } from "../lib/action";

type Loaded = {
  metrics: Record<string, unknown> | null;
  jobs: number;
  outbox: number;
  providers: Provider[];
};

export function Ringkasan({ batches }: { batches: Batch[] }) {
  const load = useAction();
  const [data, setData] = useState<Loaded | null>(null);

  async function refresh() {
    await load.run(async () => {
      const [m, j, o, p] = await Promise.all([getPlatformMetrics(), listJobs(), listOutbox(), listProviders()]);
      setData({
        metrics: m.error ? null : ((m.result ?? null) as Record<string, unknown> | null),
        jobs: j.error ? 0 : ((j.result as { items?: unknown[] })?.items?.length ?? 0),
        outbox: o.error ? 0 : ((o.result as { items?: unknown[] })?.items?.length ?? 0),
        providers: p.error ? [] : ((p.result as { items?: Provider[] })?.items ?? []),
      });
      return m.error ? m : undefined;
    }, "Ringkasan dimuat.");
  }

  useEffect(() => { void refresh(); }, []);

  const embedReady = !!data?.providers.some((p) => Object.keys(p.models ?? {}).includes("embed"));
  const chatReady = !!data?.providers.some((p) => Object.keys(p.models ?? {}).includes("chat"));

  return (
    <div className="grid">
      <Feedback state={load.state} />
      {!data && <Skeleton rows={4} label="Memuat ringkasan…" />}
      {data && (
        <>
          <div className="kpi-strip">
            <Kpi label="Batch" value={batches.length} hint="terdaftar di sistem" />
            <Kpi label="Job antre" value={data.jobs} hint="menunggu worker" />
            <Kpi label="Outbox" value={data.outbox} hint="webhook tertunda" />
            <Kpi label="Inferensi" value={String(data.metrics?.inference_calls ?? "—")} hint="total panggilan" />
            <Kpi label="Hit cache" value={String(data.metrics?.cache_hit_ratio ?? "—")} hint="rasio" />
          </div>

          <section className="card">
            <h2>Kesiapan layanan</h2>
            <div className="row">
              <Tag tone={data.metrics ? "ok" : "alert"}>{data.metrics ? "API & database menjawab" : "API/database tidak menjawab"}</Tag>
              <Tag tone={chatReady ? "ok" : "warn"}>{chatReady ? "provider chat siap" : "belum ada model chat"}</Tag>
              <Tag tone={embedReady ? "ok" : "warn"}>{embedReady ? "embedding siap" : "embedding belum ada"}</Tag>
            </div>
            {!embedReady && (
              <p className="hint">
                Tanpa provider <span className="mono">embed</span>, Tanya korpus dan Ingest dokumen akan menjawab 503.
                Daftarkan provider di <a href="#/operasional">Operasional → Providers</a>.
              </p>
            )}
          </section>

          <section className="card">
            <h2>Aksi cepat</h2>
            <div className="grid grid-2">
              <a className="card" href="#/sidak" style={{ marginBottom: 0, textDecoration: "none", color: "inherit" }}>
                <div className="row"><ClipboardCheck size={16} aria-hidden /><strong>Catat sidak / verifikasi rantai</strong></div>
                <p className="hint">A01 + A02 · butuh batch untuk jejak audit.</p>
              </a>
              <a className="card" href="#/ai" style={{ marginBottom: 0, textDecoration: "none", color: "inherit" }}>
                <div className="row"><Sparkles size={16} aria-hidden /><strong>Sisa ompreng Q1–Q4 & triase</strong></div>
                <p className="hint">Panel O01, eval RAG, tanya korpus.</p>
              </a>
              <a className="card" href="#/operasional" style={{ marginBottom: 0, textDecoration: "none", color: "inherit" }}>
                <div className="row"><Activity size={16} aria-hidden /><strong>Antrian job & outbox</strong></div>
                <p className="hint">Pantau worker, cache, dan registry provider.</p>
              </a>
              <a className="card" href="#/master" style={{ marginBottom: 0, textDecoration: "none", color: "inherit" }}>
                <div className="row"><strong>Data master</strong></div>
                <p className="hint">SPPG, sekolah, koordinat lokasi.</p>
              </a>
            </div>
          </section>

          <section className="card">
            <h2>Perlu perhatian</h2>
            {(data.jobs > 0 || data.outbox > 0 || !embedReady || batches.length === 0) ? (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {batches.length === 0 && <li className="hint">Belum ada batch — buat lewat API atau alur dapur sebelum menguji A02.</li>}
                {data.jobs > 0 && <li className="hint">{data.jobs} job menunggu di antrean.</li>}
                {data.outbox > 0 && <li className="hint">{data.outbox} webhook tertunda di outbox.</li>}
                {!embedReady && <li className="hint">Embedding belum tersedia — RAG/ingest belum bisa dipakai.</li>}
              </ul>
            ) : (
              <p className="hint" style={{ margin: 0 }}>Tidak ada yang menunggu tindakan.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
