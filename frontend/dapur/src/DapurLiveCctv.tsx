import { Suspense, lazy, useState } from "react";
import { useCctvDashboard } from "@shared/cctv/useCctvDashboard";

const CameraGrid = lazy(() => import("@shared/cctv/CameraTile").then((m) => ({ default: m.CameraGrid })));

export function DapurLiveCctv({ dapurId }: { dapurId?: string }) {
  const [show, setShow] = useState(false);
  const { cameras, alertsByCamera, realtimeState } = useCctvDashboard();
  if (!show) {
    return (
      <section className="card">
        <h2>Tile CCTV dapur (flag live_monitor)</h2>
        <p>HLS via MediaMTX. Flag OFF = 0 byte.</p>
        <button className="btn" onClick={() => setShow(true)}>Tampilkan tile CCTV</button>
      </section>
    );
  }
  return (
    <section>
      <h2>Tile kamera dapur <span className="hint">({realtimeState})</span></h2>
      <Suspense fallback={<p className="hint">Memuat…</p>}>
        <CameraGrid cameras={cameras} alertsByCamera={alertsByCamera} dapurId={dapurId} />
      </Suspense>
    </section>
  );
}
