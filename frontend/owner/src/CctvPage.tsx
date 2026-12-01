import { Suspense, lazy, useState } from "react";
import { EmptyState, LoadingState, ErrorState } from "@shared/states/index";

// AT-07: flag live_monitor OFF = 0 byte; komponen dimuat lazy
// (LiveTile mengimpor HlsPlayer -> hls.js hanya bila halaman dibuka).
import { hlsUrlFor, snapshotUrlFor, mjpegUrlFor, liveEventsUrlFor } from "@shared/cctv/LiveTile";

const LiveTile = lazy(() => import("@shared/cctv/LiveTile").then((m) => ({ default: m.LiveTile })));
const LiveGallery = lazy(() => import("@shared/cctv/LiveTile").then((m) => ({ default: m.LiveGallery })));
const LiveAlertForm = lazy(() => import("@shared/cctv/LiveTile").then((m) => ({ default: m.LiveAlertForm })));

const apiKey = () =>
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY ||
  localStorage.getItem("mealqc.apiKey") ||
  "dev-admin-token";

export function CctvPage() {
  const [show, setShow] = useState(false);
  const [frames, setFrames] = useState<{ id: string; captured_at?: string; camera_id?: string }[]>([]);
  // Gap wiring: penonton SSE qc/live/{cam}/events + stream mjpeg cctv1.
  const [events, setEvents] = useState<string[]>([]);
  const [useMjpeg, setUseMjpeg] = useState(false);
  const [eventsLive, setEventsLive] = useState(false);

  async function startEvents() {
    setEvents(["Membuka stream …"]);
    setEventsLive(true);
    const tr = await fetch("/v1/sse/tickets", { method: "POST", headers: { "X-Api-Key": apiKey() } }).catch(() => null);
    const ticket = tr?.ok ? ((await tr.json()) as { ticket?: string }).ticket : undefined;
    const es = new EventSource(`${liveEventsUrlFor("cctv1")}${ticket ? `?ticket=${encodeURIComponent(ticket)}` : ""}`);
    es.onmessage = (e) => setEvents((s) => [...s.slice(-20), e.data]);
    es.onerror = () => { setEventsLive(false); setEvents((s) => [...s, "stream tertutup/gagal"]); es.close(); };
  }
  if (!show) {
    return (
      <section className="card">
        <h2>Kamera dapur</h2>
        <p>Pemantauan — bukan bukti QC. Tampilan kamera baru dimuat setelah tombol ditekan.</p>
        <button
          className="btn"
          onClick={() => {
            setShow(true);
            fetch("/v1/qc/live/frames?camera_id=cctv1", { headers: { "X-Api-Key": apiKey() } })
              .then((r) => (r.ok ? r.json() : null))
              .then((j) => j && setFrames(Array.isArray(j.items) ? j.items : []))
              .catch(() => {});
          }}
        >
          Tampilkan kamera
        </button>
      </section>
    );
  }
  return (
    <section>
      <h2>Kamera dapur</h2>
      <div className="card">
        <h3>Stream mjpeg & event kamera</h3>
        <button className="btn" onClick={() => setUseMjpeg((v) => !v)}>{useMjpeg ? "Sembunyikan mjpeg" : "Tampilkan mjpeg"}</button>{" "}
        <button className="btn" onClick={() => void startEvents()} disabled={eventsLive}>{eventsLive ? "Mendengarkan…" : "Dengarkan event kamera"}</button>
        {useMjpeg && <img src={mjpegUrlFor("cctv1")} alt="stream dapur mjpeg" style={{ width: "100%", marginTop: 8 }} />}
        {events.length > 0 && <ul>{events.map((e, i) => <li key={i} className="mono">{e.slice(0, 200)}</li>)}</ul>}
      </div>
      <Suspense fallback={<LoadingState label="Memuat kamera…" />}>
        <LiveTile
          cameraId="cctv1"
          hlsUrl={hlsUrlFor("cctv1")}
          jpgUrl={snapshotUrlFor("cctv1")}
          apiKey={apiKey()}
        />
        <LiveAlertForm cameraId="cctv1" apiKey={apiKey()} />
        <LiveGallery items={frames} />
      </Suspense>
    </section>
  );
}
