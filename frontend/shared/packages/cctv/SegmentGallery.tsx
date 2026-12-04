// Gallery segmen video + analisa VLM lintas peran (owner/admin/medis).
// Sumber: LiveGallery (frame grid) + digest dapur. Pola ditulis ulang.
import { useEffect, useState } from "react";

export interface Segmen { segmen: number; mulai_s: number; akhir_s: number }
export interface SegmenHasil {
  segmen?: number; segmen_n?: number; mulai_s?: number;
  snapshot?: string; verdict?: string; confidence?: number;
  evidence?: string[]; status?: string;
}

const apiKey = () =>
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY ||
  localStorage.getItem("mealqc.apiKey") ||
  "dev-admin-token";

function snapUrl(snap: string | undefined, videoId: string, seg: number): string | null {
  if (!snap) return null;
  if (snap.startsWith("s3://")) return `/v1/qc/videos/${videoId}/segmen/${seg}/snapshot`;
  return snap;
}

export function SegmentGallery({ videoId, api }: { videoId?: string; api?: string }) {
  const key = api ?? apiKey();
  const [vid, setVid] = useState(videoId ?? "");
  // Bila prop videoId tiba belakangan (mis. klip terbaru kamera ter-join),
  // pakai sebagai default — tanpa menimpa ketikan user.
  useEffect(() => { if (videoId && !vid) setVid(videoId); }, [videoId]); // eslint-disable-line react-hooks/exhaustive-deps
  const [segs, setSegs] = useState<Segmen[]>([]);
  const [hasil, setHasil] = useState<SegmenHasil[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [calls, setCalls] = useState(0); // jumlah panggilan vision (≤ segmen)
  const [vlm, setVlm] = useState<Array<{ segmen?: number; verdict?: string; confidence?: number; evidence?: string[]; model?: string; status?: string }>>([]);

  async function muat() {
    if (!vid) { setMsg("Isi Video ID dulu."); return; }
    setMsg("");
    const r = await fetch(`/v1/qc/videos/${vid}/digest`, { headers: { "X-Api-Key": key } }).catch(() => null);
    if (!r?.ok) { setMsg("Gagal memuat digest."); return; }
    const j = (await r.json()) as { temuan?: string[]; n_hasil?: number };
    void j;
    const r2 = await fetch(`/v1/qc/videos/${vid}`, { headers: { "X-Api-Key": key } }).catch(() => null);
    const j2 = r2?.ok ? ((await r2.json()) as { results?: Array<{ hasil?: SegmenHasil }> }) : null;
    const rows = (j2?.results ?? []).map((x) => x.hasil ?? {}).filter((h) => h.segmen_n || h.segmen);
    setHasil(rows as SegmenHasil[]);
    setSegs(rows.map((h) => ({ segmen: h.segmen_n ?? h.segmen ?? 0, mulai_s: h.mulai_s ?? 0, akhir_s: h.mulai_s ?? 0 })));
  }

  async function potong() {
    setBusy(true); setMsg("");
    const r = await fetch(`/v1/qc/videos/${vid}/segments`, {
      method: "POST", headers: { "X-Api-Key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ segmen_detik: 10 }),
    }).catch(() => null);
    setBusy(false);
    if (!r?.ok) { setMsg("Gagal memotong segmen."); return; }
    const j = (await r.json()) as { segmen?: Segmen[] };
    setSegs(j.segmen ?? []);
    setMsg(`${j.segmen?.length ?? 0} segmen tersimpan.`);
  }

  async function analisa() {
    setBusy(true); setMsg("");
    const r = await fetch(`/v1/qc/videos/${vid}/analyze`, {
      method: "POST", headers: { "X-Api-Key": key, "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }).catch(() => null);
    setBusy(false);
    if (!r) { setMsg("Layanan tidak terjangkau."); return; }
    if (r.status === 502) { setMsg("VLM belum tersedia (provider vision belum terdaftar)."); return; }
    if (!r.ok) { setMsg("Gagal analisa VLM."); return; }
    const j = (await r.json()) as { hasil?: typeof vlm };
    setVlm(j.hasil ?? []);
    // 1 panggilan analyze per klik (backend: maks 1 vision per segmen).
    setCalls((n) => n + 1);
    setMsg(`${j.hasil?.length ?? 0} segmen dianalisa VLM.`);
  }

  return (
    <section className="card" aria-label="Galeri segmen video">
      <h2>Galeri segmen + analisa VLM</h2>
      <p className="hint">Tiap segmen tersimpan + snapshot. Advisory VLM, bukan vonis.</p>
      <label className="field" htmlFor="seg-video-id"><span>Video ID</span><input id="seg-video-id" value={vid} onChange={(e) => setVid(e.target.value)} placeholder="isi dari tab video dapur" /></label>
      <button className="btn" disabled={busy} onClick={() => void muat()}>Muat galeri</button>{" "}
      <button className="btn" disabled={busy} onClick={() => void potong()}>{busy ? "Memproses…" : "Potong per 10 dtk"}</button>{" "}
      <button className="btn primary" disabled={busy} onClick={() => void analisa()}>{busy ? "Menganalisa…" : "Analisa VLM"}</button>
      {msg && <p className="hint" role="status">{msg}</p>}
      {calls > 0 && <p className="hint">Panggilan vision: {calls} (maks 1 per segmen, bukan per frame).</p>}
      {segs.length > 0 && <p className="hint">{segs.length} segmen: {segs.map((s) => `#${s.segmen} ${s.mulai_s}-${s.akhir_s} dtk`).join(" · ").slice(0, 200)}</p>}
      <div className="live-gallery-grid">
        {hasil.filter((h) => h.snapshot).map((h, i) => (
          <figure key={i}>
            <img src={snapUrl(h.snapshot, vid, h.segmen_n ?? h.segmen ?? 0) ?? ""} alt={`segmen ${h.segmen_n ?? h.segmen}`} />
            <figcaption>Segmen {h.segmen_n ?? h.segmen} · {h.mulai_s ?? ""} dtk{h.verdict ? ` · ${h.verdict} ${Math.round((h.confidence ?? 0) * 100)}%` : ""}</figcaption>
          </figure>
        ))}
      </div>
      {vlm.length > 0 && (
        <ul className="feed">
          {vlm.map((v, i) => (
            <li key={i}>
              <span className={`dot ${v.verdict === "PASS" ? "ok" : v.verdict === "FAIL" ? "danger" : "warn"}`} aria-hidden="true" />
              <div>
                <strong>Segmen {v.segmen}: {v.verdict ?? v.status}</strong>
                <p>{v.confidence !== undefined ? `keyakinan ${Math.round(v.confidence * 100)}%` : ""}{v.evidence?.length ? ` · ${v.evidence[0]}` : ""}{v.model ? ` · ${v.model}` : ""}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
