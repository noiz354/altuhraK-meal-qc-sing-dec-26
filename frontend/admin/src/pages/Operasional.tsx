// Operasional: kesehatan platform (metrics), antrian job + SSE, outbox,
// cache, dan registry provider. Aksi destruktif (bersihkan cache) minta konfirmasi.
import { useEffect, useRef, useState } from "react";
import { enqueueJob, getJob, getPlatformMetrics, invalidateCache, jobEventsUrl, listJobs, listOutbox } from "../api";
import Providers from "../Providers";
import { Empty, Feedback, Kpi, Tag, useAction } from "../lib/action";

type Job = Record<string, unknown>;

export function Operasional() {
  const metrics = useAction();
  const [m, setM] = useState<Record<string, unknown> | null>(null);

  const cache = useAction();
  const [confirmCache, setConfirmCache] = useState(false);

  const jobs = useAction();
  const [items, setItems] = useState<Job[]>([]);
  const [kind, setKind] = useState("vision");

  const detail = useAction();
  const [jobId, setJobId] = useState("");
  const [job, setJob] = useState<Job | null>(null);
  const [events, setEvents] = useState<string[]>([]);
  const esRef = useRef<EventSource | null>(null);

  const outbox = useAction();
  const [out, setOut] = useState<Job[]>([]);

  useEffect(() => () => { esRef.current?.close(); }, []);

  async function loadMetrics() {
    await metrics.run(async () => {
      const r = await getPlatformMetrics();
      if (!r.error) setM((r.result ?? null) as Record<string, unknown> | null);
      return r;
    }, "Metrik dimuat.");
  }

  async function clearCache() {
    setConfirmCache(false);
    await cache.run(async () => {
      const r = await invalidateCache();
      if (!r.error) {
        const n = (r.result as { removed?: number } | undefined)?.removed ?? 0;
        cache.setState({ kind: "ok", msg: `Cache dibersihkan: ${n} entri.` });
      }
      return r;
    });
  }

  async function loadJobs() {
    await jobs.run(async () => {
      const r = await listJobs();
      if (!r.error) setItems((r.result as { items?: Job[] })?.items ?? []);
      return r;
    }, "Daftar job dimuat.");
  }

  async function enqueue() {
    const idem = `job-${Date.now()}-admin`;
    await jobs.run(async () => {
      const r = await enqueueJob(kind, {}, idem);
      if (!r.error) {
        const l = await listJobs();
        if (!l.error) setItems((l.result as { items?: Job[] })?.items ?? []);
      }
      return r;
    }, `Job “${kind}” masuk antrean.`);
  }

  async function loadJob(id: string) {
    setJobId(id);
    await detail.run(async () => {
      const r = await getJob(id);
      if (!r.error) setJob((r.result ?? null) as Job | null);
      return r;
    });
  }

  async function follow() {
    if (!jobId) { detail.setState({ kind: "err", msg: "Pilih job dulu.", next: "Klik salah satu baris di tabel" }); return; }
    esRef.current?.close();
    setEvents([`Membuka stream ${jobEventsUrl(jobId)}…`]);
    const t = await fetch("/v1/sse/tickets", {
      method: "POST",
      headers: { "X-Api-Key": (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token" },
    }).catch(() => null);
    const ticket = t?.ok ? ((await t.json()) as { ticket?: string }).ticket : undefined;
    const es = new EventSource(`${jobEventsUrl(jobId)}${ticket ? `?ticket=${encodeURIComponent(ticket)}` : ""}`);
    esRef.current = es;
    es.onmessage = (e) => setEvents((s) => [...s.slice(-20), e.data]);
    es.onerror = () => { setEvents((s) => [...s, "stream tertutup/gagal"]); es.close(); };
    window.setTimeout(() => es.close(), 15000);
  }

  async function loadOutbox() {
    await outbox.run(async () => {
      const r = await listOutbox();
      if (!r.error) setOut((r.result as { items?: Job[] })?.items ?? []);
      return r;
    }, "Outbox dimuat.");
  }

  return (
    <div className="grid">
      <section className="card">
        <div className="row">
          <h2 style={{ margin: 0 }}>Kesehatan platform</h2>
          <button className="btn" style={{ marginLeft: "auto" }} onClick={() => void loadMetrics()} disabled={metrics.busy}>Muat metrik</button>
          {!confirmCache && <button className="btn" onClick={() => setConfirmCache(true)}>Bersihkan cache</button>}
          {confirmCache && (
            <>
              <Tag tone="alert">yakin?</Tag>
              <button className="btn danger" onClick={() => void clearCache()}>Ya, bersihkan</button>
              <button className="btn" onClick={() => setConfirmCache(false)}>Batal</button>
            </>
          )}
        </div>
        <Feedback state={metrics.state} />
        <Feedback state={cache.state} />
        {!m && <Empty>Metrik belum dimuat.</Empty>}
        {m && (
          <>
            <div className="kpi-strip" style={{ marginTop: 10 }}>
              <Kpi label="Rasio hit cache" value={String(m.cache_hit_ratio ?? "—")} />
              <Kpi label="Panggilan inferensi" value={String(m.inference_calls ?? "—")} />
              <Kpi label="Proyek" value={String(m.project ?? "—")} />
            </div>
            <details style={{ marginTop: 10 }}>
              <summary className="hint" style={{ cursor: "pointer" }}>Lihat payload mentah</summary>
              <pre className="mono" style={{ whiteSpace: "pre-wrap", margin: 0 }}>{JSON.stringify(m, null, 2)}</pre>
            </details>
          </>
        )}
      </section>

      <section className="card">
        <div className="row">
          <h2 style={{ margin: 0 }}>Antrian kerja</h2>
          <button className="btn" style={{ marginLeft: "auto" }} onClick={() => void loadJobs()} disabled={jobs.busy}>Muat daftar</button>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <label className="field" htmlFor="ops-kind" style={{ margin: 0 }}>
            <span>Jenis job</span>
            <input id="ops-kind" value={kind} onChange={(e) => setKind(e.target.value)} />
          </label>
          <button className="btn primary" onClick={() => void enqueue()} disabled={jobs.busy}>Enqueue</button>
        </div>
        <Feedback state={jobs.state} />
        {items.length === 0 && <Empty>Belum ada job di antrean.</Empty>}
        {items.length > 0 && (
          <div className="table-scroll" style={{ marginTop: 10 }}>
            <table>
              <thead><tr><th>Job</th><th>Jenis</th><th>Status</th><th /></tr></thead>
              <tbody>
                {items.map((j, i) => (
                  <tr key={i}>
                    <td className="mono">{String(j.job_id ?? "").slice(0, 12)}…</td>
                    <td>{String(j.kind ?? "")}</td>
                    <td><Tag tone={j.status === "pending" ? "queued" : "ok"}>{String(j.status ?? "")}</Tag></td>
                    <td><button className="btn" onClick={() => void loadJob(String(j.job_id ?? ""))}>Detail</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h3>Detail job</h3>
        <div className="row">
          <input id="ops-jobid" value={jobId} onChange={(e) => setJobId(e.target.value)} placeholder="job id" style={{ maxWidth: 320 }} aria-label="Job ID" />
          <button className="btn" onClick={() => void loadJob(jobId)} disabled={!jobId}>Muat detail</button>
          <button className="btn" onClick={() => void follow()} disabled={!jobId}>Ikuti SSE</button>
        </div>
        <Feedback state={detail.state} />
        {job && (
          <div className="row" style={{ marginTop: 8 }}>
            <Tag tone={job.status === "pending" ? "queued" : "ok"}>{String(job.status ?? "—")}</Tag>
            <span className="hint" style={{ margin: 0 }}>percobaan {String(job.attempts ?? 0)} · galat {String(job.error ?? "tidak ada")}</span>
          </div>
        )}
        {events.length > 0 && (
          <ul className="mono" style={{ marginTop: 8, paddingLeft: 16, maxHeight: 160, overflow: "auto" }}>
            {events.map((e, i) => <li key={i}>{e.slice(0, 160)}</li>)}
          </ul>
        )}
      </section>

      <section className="card">
        <div className="row">
          <h2 style={{ margin: 0 }}>Outbox webhook</h2>
          <button className="btn" style={{ marginLeft: "auto" }} onClick={() => void loadOutbox()} disabled={outbox.busy}>Muat outbox</button>
        </div>
        <Feedback state={outbox.state} />
        {out.length === 0 && <Empty>Outbox kosong — tidak ada webhook tertunda.</Empty>}
        {out.length > 0 && (
          <div className="table-scroll" style={{ marginTop: 10 }}>
            <table>
              <thead><tr><th>Idempotency key</th><th>Status</th></tr></thead>
              <tbody>
                {out.map((o, i) => (
                  <tr key={i}><td className="mono">{String(o.idempotency_key ?? "")}</td><td>{String(o.status ?? "")}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Providers />
    </div>
  );
}
