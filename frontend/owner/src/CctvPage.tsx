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
        <h2>Kamera dapur</h2>
        <p>Tampilan kamera baru dimuat setelah tombol ditekan, supaya hemat kuota.</p>
        <button className="btn" onClick={() => setShow(true)}>Tampilkan kamera</button>
      </section>
    );
  }
  if (error) return <ErrorState title="Gagal memuat kamera" body={error} onRetry={() => window.location.reload()} />;
  return (
    <section>
      <h2>Kamera dapur</h2>
      <Suspense fallback={<LoadingState label="Memuat kamera…" />}>
        {cameras.length === 0 ? <EmptyState title="Belum ada kamera" body="Kamera ditambahkan oleh admin." /> : (
          <>
            <CameraGrid cameras={cameras} alertsByCamera={alertsByCamera} />
            <AlertGallery alerts={alerts ?? []} />
          </>
        )}
      </Suspense>
    </section>
  );
}
