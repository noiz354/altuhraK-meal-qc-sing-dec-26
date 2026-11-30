import { Suspense, lazy, useState } from "react";
import { useCctvDashboard } from "@shared/cctv/useCctvDashboard";

const CameraGrid = lazy(() => import("@shared/cctv/CameraTile").then((m) => ({ default: m.CameraGrid })));

export function DapurLiveCctv({ dapurId }: { dapurId?: string }) {
  const [show, setShow] = useState(false);
  const { cameras, alertsByCamera, realtimeState } = useCctvDashboard();
  if (!show) {
    return (
      <section className="card">
        <h2>Kamera dapur</h2>
        <p>Tampilan kamera baru dimuat setelah tombol ditekan, supaya hemat kuota.</p>
        <button className="btn" onClick={() => setShow(true)}>Tampilkan kamera</button>
      </section>
    );
  }
  return (
    <section>
      <h2>Kamera dapur</h2>
      <Suspense fallback={<p className="hint">Memuat…</p>}>
        <CameraGrid cameras={cameras} alertsByCamera={alertsByCamera} dapurId={dapurId} />
      </Suspense>
    </section>
  );
}
