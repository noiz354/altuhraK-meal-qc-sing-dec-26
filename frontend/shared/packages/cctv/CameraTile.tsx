// Ported & adapted from vanshit CameraTile.tsx — pola saja (repo tanpa LICENSE).
// Adaptasi Meal QC: bukan menekan Start/Stop kamera di sini; tile hanya menampilkan
// status + alert (P4: tidak menilai orang). State digabung ke 5 screen states
// @shared/states (Empty/Loading/Partial/Error/Success). Viewer HlsPlayer utama;
// fallback WHEP (CCTV-08, ADR 0009) bila HLS gagal. Lazy import hls.js di consumer.

import { useEffect, useRef, useState } from "react";
import { HlsPlayer } from "../camera/HlsPlayer";
import { EmptyState, ErrorState, LoadingState, PartialState, SuccessState } from "../states/index";
import { playWhep } from "./whep";
import type { Alert, Camera } from "./types";

export type TileState = "empty" | "loading" | "partial" | "error" | "success";

function tileStateOf(camera: Camera, alerts: Alert[]): TileState {
  if (!camera) return "empty";
  if (camera.runtimeState === "connecting") return "loading";
  if (camera.runtimeState === "error" || camera.lastError) return "error";
  if (camera.runtimeState === "stopped" || !camera.hlsUrl) return "empty";
  if (alerts.length === 0) return "partial";
  return "success";
}

export function CameraTile({ camera, alerts }: { camera: Camera; alerts: Alert[] }) {
  const [videoError, setVideoError] = useState<string | null>(null);
  const [useWhep, setUseWhep] = useState(false);
  const whepVideoRef = useRef<HTMLVideoElement | null>(null);
  const state = tileStateOf(camera, alerts);
  const isLive = camera.runtimeState === "live" || camera.runtimeState === "connecting";

  // CCTV-08: fallback WHEP bila HLS error (ADR 0009)
  useEffect(() => {
    if (!useWhep || !camera.webrtcUrl || !whepVideoRef.current) return;
    const ctrl = new AbortController();
    playWhep(whepVideoRef.current, camera.webrtcUrl, ctrl.signal)
      .then(() => setVideoError(null))
      .catch((e) => setVideoError(`HLS+WHEP gagal: ${String(e)}`));
    return () => ctrl.abort();
  }, [useWhep, camera.webrtcUrl]);

  return (
    <article className="camera-card" aria-label={`Kamera ${camera.name}`}>
      <div className="video-frame">
        {isLive && camera.hlsUrl && !useWhep ? (
          <HlsPlayer playerSrc={camera.hlsUrl} onError={(e) => { setVideoError(String(e)); if (camera.webrtcUrl) setUseWhep(true); }} />
        ) : isLive && useWhep && camera.webrtcUrl ? (
          <video ref={whepVideoRef} muted playsInline autoPlay aria-label={`WebRTC ${camera.name}`} />
        ) : (
          <div className="video-placeholder" role="img" aria-label="Tidak ada stream">
            {state === "empty" ? "Belum ada stream" : state === "loading" ? "Menghubungkan…" : "Stream berhenti"}
          </div>
        )}
        <span className={`state-pill ${camera.runtimeState}`}>{camera.runtimeState}</span>
      </div>
      <div className="camera-body">
        <div>
          <h2 style={{ fontSize: 16, margin: "4px 0" }}>{camera.name}</h2>
          <p style={{ margin: 0, fontSize: 13 }}>{camera.zone || camera.dapurId}</p>
        </div>
        <div className="stats-strip" aria-label="Statistik">
          <span>{camera.stats?.fps?.toFixed(1) ?? "0.0"} FPS</span>
          <span>{camera.stats?.detectionsPerMinute ?? 0}/mnt</span>
        </div>
        {videoError && state === "success" ? (
          <PartialState title="Video bermasalah" body={videoError} />
        ) : state === "error" ? (
          <ErrorState title="Kamera error" body={camera.lastError ?? "Cek koneksi RTSP ke MediaMTX"} />
        ) : state === "loading" ? (
          <LoadingState label="Menghubungkan ke kamera…" />
        ) : state === "empty" ? (
          <EmptyState title="Belum ada stream" body="Kamera belum publish ke MediaMTX." />
        ) : (
          <SuccessState title={`${alerts.length} alert`} body={`Terakhir: ${new Date(alerts[0].occurredAt).toLocaleTimeString()}`} />
        )}
        <div className="alerts-list">
          <h3 style={{ fontSize: 13 }}>Alert terakhir</h3>
          {alerts.length === 0 ? (
            <p style={{ fontSize: 13 }}>Belum ada deteksi.</p>
          ) : (
            alerts.slice(0, 4).map((a) => (
              <div key={a.eventId} className="alert-row">
                <span>{a.type}</span>
                <span>{Math.round(a.confidence * 100)}%</span>
                <time>{new Date(a.occurredAt).toLocaleTimeString()}</time>
              </div>
            ))
          )}
        </div>
      </div>
    </article>
  );
}

// Grid per dapur (CCTV-05): owner = semua kamera (filter opsional dapurId),
// dapur = tile per kamera batch terkait. Tanpa ikon: pakai teks agar tidak
// menambah dependensi lucide-react (workspace sudah punya tanpa lucide).
export function CameraGrid({ cameras, alertsByCamera, dapurId }: {
  cameras: Camera[];
  alertsByCamera: Record<string, Alert[]>;
  dapurId?: string;
}) {
  const list = dapurId ? cameras.filter((c) => c.dapurId === dapurId) : cameras;
  if (list.length === 0) {
    return <EmptyState title="Belum ada kamera" body="Tambah kamera di admin (CCTV-04) atau tunggu worker publish." />;
  }
  return (
    <section className="camera-grid" aria-label={dapurId ? `Tile kamera ${dapurId}` : "Semua tile kamera"}>
      {list.map((c) => (
        <CameraTile key={c.id} camera={c} alerts={alertsByCamera[c.id] ?? []} />
      ))}
    </section>
  );
}
