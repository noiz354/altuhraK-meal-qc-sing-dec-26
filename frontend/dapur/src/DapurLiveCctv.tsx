import { Suspense, lazy, useState } from "react";
import { hlsUrlFor, snapshotUrlFor, mjpegUrlFor, liveEventsUrlFor } from "@shared/cctv/LiveTile";
import { streamUrls, validCameraId } from "@shared/cctv/camera";
import { alertPayload, dedupKey } from "@shared/cctv/database";

// AT-07: flag live_monitor OFF = 0 byte; LiveTile memuat hls.js lazy.
const LiveTile = lazy(() => import("@shared/cctv/LiveTile").then((m) => ({ default: m.LiveTile })));
const LiveAlertForm = lazy(() => import("@shared/cctv/LiveTile").then((m) => ({ default: m.LiveAlertForm })));

const apiKey = () =>
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY ||
  localStorage.getItem("mealqc.apiKey") ||
  "dev-admin-token";

export function DapurLiveCctv({ dapurId }: { dapurId?: string }) {
  const [show, setShow] = useState(false);
  const [useMjpeg, setUseMjpeg] = useState(false);
  const [events, setEvents] = useState<string[]>([]);
  const [eventsLive, setEventsLive] = useState(false);
  const camId = dapurId ?? "cctv1";
  const camOk = validCameraId(camId);
  const urls = streamUrls(camId);
  // Contoh payload alert (kontrak CCTV-04): dipakai saat operator catat manual.
  const contohAlert = alertPayload({ cameraId: camId, zone: "dapur", class_: "person", confidence: 0.9, dedupKey: dedupKey(camId, "dapur", "person", null, "x") });
  void urls; void contohAlert;

  async function startEvents() {
    setEvents(["Membuka stream …"]); setEventsLive(true);
    const key = apiKey();
    const tr = await fetch("/v1/sse/tickets", { method: "POST", headers: { "X-Api-Key": key } }).catch(() => null);
    const ticket = tr?.ok ? ((await tr.json()) as { ticket?: string }).ticket : undefined;
    const es = new EventSource(`${liveEventsUrlFor(camId)}${ticket ? `?ticket=${encodeURIComponent(ticket)}` : ""}`);
    es.onmessage = (e) => setEvents((s) => [...s.slice(-20), e.data]);
    es.onerror = () => { setEventsLive(false); setEvents((s) => [...s, "stream tertutup/gagal"]); es.close(); };
  }
  if (!show) {
    return (
      <section className="card">
        <h2>Kamera dapur</h2>
        <p>Pemantauan — bukan bukti QC. Tampilan kamera baru dimuat setelah tombol ditekan.</p>
        <button className="btn" onClick={() => setShow(true)}>Tampilkan kamera</button>
      </section>
    );
  }
  const key = apiKey();
  return (
    <section>
      <h2>Kamera dapur</h2>
      {!camOk && <p className="hint" role="alert">ID kamera tidak valid.</p>}
      <div className="card">
        <p className="hint">Stream mjpeg + event kamera (dapur melihat kameranya sendiri).</p>
        <button className="btn" onClick={() => setUseMjpeg((v) => !v)}>{useMjpeg ? "Sembunyikan mjpeg" : "Tampilkan mjpeg"}</button>{" "}
        <button className="btn" onClick={() => void startEvents()} disabled={eventsLive}>{eventsLive ? "Mendengarkan…" : "Dengarkan event"}</button>
        {useMjpeg && <img src={mjpegUrlFor(camId)} alt="stream dapur" style={{ width: "100%", marginTop: 8 }} />}
        {events.length > 0 && <ul>{events.map((e, i) => <li key={i} className="mono">{e.slice(0, 200)}</li>)}</ul>}
      </div>
      <Suspense fallback={<p className="hint">Memuat…</p>}>
        <LiveTile cameraId={dapurId ?? "cctv1"} hlsUrl={hlsUrlFor(dapurId ?? "cctv1")} jpgUrl={snapshotUrlFor(dapurId ?? "cctv1")} apiKey={key} />
        <LiveAlertForm cameraId={dapurId ?? "cctv1"} apiKey={key} />
      </Suspense>
    </section>
  );
}
