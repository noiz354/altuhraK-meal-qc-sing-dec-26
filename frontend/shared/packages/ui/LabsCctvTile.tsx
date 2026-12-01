// LabsCctvTile — F37 CCTV analytics REAL (bukan dummy).
// Frame dari GET /v1/qc/live/frames/{id}.jpg, events dari GET /v1/cameras/alerts.
// Tidak menilai orang (P4) — hanya event metadata dari endpoint.
export type CctvFrame = { id: string; camera_id?: string; captured_at?: string };
export type CctvEvent = { id?: string; camera_id?: string; teks?: string; created_at?: string };

export function LabsCctvTile({ cameraId, frames, events, apiKey }: { cameraId: string; frames: CctvFrame[]; events: CctvEvent[]; apiKey?: string }) {
  const first = frames.find((f) => !cameraId || f.camera_id === cameraId) || frames[0];
  const url = first ? `/v1/qc/live/frames/${encodeURIComponent(first.id)}.jpg` : null;
  const ev = events.filter((e) => !cameraId || e.camera_id === cameraId);
  return (
    <div className="card" aria-label="CCTV tile (backend nyata)">
      <p className="hint"><strong>CCTV {cameraId || "semua kamera"}</strong> — frame nyata dari server</p>
      {url ? <img src={url} alt={`Frame ${cameraId}`} style={{ width: "100%", borderRadius: 8 }} /> : <p className="hint">Belum ada frame hari ini.</p>}
      <p className="hint">{ev.length} event dari /v1/cameras/alerts</p>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {ev.map((e, i) => <li key={e.id || i} className="hint">{e.created_at ? new Date(e.created_at).toLocaleTimeString("id-ID") : ""} — {e.teks || "event"}</li>)}
      </ul>
      <p className="hint">Pemantauan, bukan bukti QC. Tidak menilai orang.</p>
    </div>
  );
}
