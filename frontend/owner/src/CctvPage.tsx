import { Suspense, lazy, useState } from "react";
import { EmptyState, LoadingState, ErrorState } from "@shared/states/index";

// AT-07: flag live_monitor OFF = 0 byte; komponen dimuat lazy
// (LiveTile mengimpor HlsPlayer -> hls.js hanya bila halaman dibuka).
import { hlsUrlFor, snapshotUrlFor } from "@shared/cctv/LiveTile";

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
