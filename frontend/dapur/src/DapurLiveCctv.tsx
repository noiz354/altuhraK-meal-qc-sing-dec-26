import { Suspense, lazy, useState } from "react";
import { hlsUrlFor, snapshotUrlFor } from "@shared/cctv/LiveTile";

// AT-07: flag live_monitor OFF = 0 byte; LiveTile memuat hls.js lazy.
const LiveTile = lazy(() => import("@shared/cctv/LiveTile").then((m) => ({ default: m.LiveTile })));
const LiveAlertForm = lazy(() => import("@shared/cctv/LiveTile").then((m) => ({ default: m.LiveAlertForm })));

const apiKey = () =>
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY ||
  localStorage.getItem("mealqc.apiKey") ||
  "dev-admin-token";

export function DapurLiveCctv({ dapurId }: { dapurId?: string }) {
  const [show, setShow] = useState(false);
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
      <Suspense fallback={<p className="hint">Memuat…</p>}>
        <LiveTile cameraId={dapurId ?? "cctv1"} hlsUrl={hlsUrlFor(dapurId ?? "cctv1")} jpgUrl={snapshotUrlFor(dapurId ?? "cctv1")} apiKey={key} />
        <LiveAlertForm cameraId={dapurId ?? "cctv1"} apiKey={key} />
      </Suspense>
    </section>
  );
}
