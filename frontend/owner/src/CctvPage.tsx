import { Suspense, lazy, useState } from "react";
import { useCctvDashboard } from "@shared/cctv/useCctvDashboard";
import { EmptyState, LoadingState, ErrorState } from "@shared/states/index";

const CameraGrid = lazy(() => import("@shared/cctv/CameraTile").then((m) => ({ default: m.CameraGrid })));
const AlertGallery = lazy(() => import("@shared/cctv/AlertGallery").then((m) => ({ default: m.AlertGallery })));

export function CctvPage() {
  const [show, setShow] = useState(false);
  const { cameras, alertsByCamera, alerts, error, realtimeState } = useCctvDashboard();
  if (!show) {
    return (
      <section className="card">
        <h2>Live CCTV per dapur</h2>
        <p>Tile grid CCTV (MediaMTX → HLS). Flag <code>live_monitor</code> OFF = 0 byte — klik untuk memuat viewer.</p>
        <button className="btn" onClick={() => setShow(true)}>Tampilkan live CCTV</button>
      </section>
    );
  }
  if (error) return <ErrorState title="Gagal memuat CCTV" body={error} onRetry={() => window.location.reload()} />;
  return (
    <section>
      <h2>Live CCTV per dapur <span className="hint">(realtime: {realtimeState})</span></h2>
      <Suspense fallback={<LoadingState label="Memuat viewer CCTV…" />}>
        {cameras.length === 0 ? <EmptyState title="Belum ada kamera" body="Tambah kamera di admin (CCTV-04)." /> : (
          <>
            <CameraGrid cameras={cameras} alertsByCamera={alertsByCamera} />
            <AlertGallery alerts={alerts ?? []} />
          </>
        )}
      </Suspense>
    </section>
  );
}
