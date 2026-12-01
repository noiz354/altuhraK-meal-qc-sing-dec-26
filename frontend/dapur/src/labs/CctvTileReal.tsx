// Wiring F37 nyata: baca frames+cameras/alerts dari endpoint, render tile.
// Pola = wiring existing (DapurLiveCctv) + endpoint /v1/qc/live/frames & /v1/cameras/alerts.
import { useCallback, useEffect, useState } from "react";

const KEY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token";

export type RealFrame = { id: string; camera_id?: string; captured_at?: string };
export type RealEvent = { id?: string; camera_id?: string; teks?: string; created_at?: string };

export function useCctvData(cameraId?: string) {
  const [frames, setFrames] = useState<RealFrame[]>([]);
  const [events, setEvents] = useState<RealEvent[]>([]);
  const [err, setErr] = useState("");
  const refresh = useCallback(async () => {
    try {
      const [fr, ev] = await Promise.all([
        fetch("/v1/qc/live/frames?limit=10", { headers: { "X-Api-Key": KEY } }).then((r) => (r.ok ? r.json() : null)),
        fetch("/v1/cameras/alerts?limit=10", { headers: { "X-Api-Key": KEY } }).then((r) => (r.ok ? r.json() : null)),
      ]);
      setFrames((fr?.items || fr || []) as RealFrame[]);
      setEvents((ev?.items || ev || []) as RealEvent[]);
      setErr("");
    } catch { setErr("Tidak tersambung."); }
  }, []);
  useEffect(() => { void refresh(); const id = setInterval(() => void refresh(), 30_000); return () => clearInterval(id); }, [refresh]);
  return { frames: cameraId ? frames.filter((f) => f.camera_id === cameraId) : frames, events: cameraId ? events.filter((e) => !e.camera_id || e.camera_id === cameraId) : events, refresh, err };
}

export function CctvTileReal({ cameraId }: { cameraId?: string }) {
  const { frames, events } = useCctvData(cameraId);
  const first = frames[0];
  const url = first ? `/v1/qc/live/frames/${encodeURIComponent(first.id)}.jpg` : null;
  return (
    <div className="card" aria-label="CCTV tile nyata">
      <p className="hint"><strong>CCTV nyata — {cameraId || "semua kamera"}</strong> dari server</p>
      {url ? <img src={url} alt={`Frame ${cameraId || "kamera"}`} style={{ width: "100%", borderRadius: 8 }} /> : <p className="hint">Belum ada frame hari ini.</p>}
      <p className="hint">{events.length} event (alerts)</p>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {events.map((e, i) => <li key={e.id || i} className="hint">{e.created_at ? new Date(e.created_at).toLocaleString("id-ID") : ""} — {e.teks || "event"}</li>)}
      </ul>
      <p className="hint">Pemantauan, bukan bukti QC. Tidak menilai orang.</p>
    </div>
  );
}
