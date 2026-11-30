// Ported & adapted from vanshit14/Real-Time-Camera-Surveillance-Dashboard-with-Person-Detection
// frontend (React 18 + Vite) — pola saja (repo tanpa LICENSE, jangan copy verbatim API-nya).
// Adaptasi Meal QC: Base URL FastAPI (/v1/cameras nanti CCTV-04), Auth pakai X-Api-Key
// existing (adiasi: localStorage "mealqc.apiKey"), bukan signup/login Bun. State tile
// digabung ke 5 screen states @shared/states. WHEP fallback tetap HlsPlayer (ADR-0005).

export type RuntimeState = "connecting" | "live" | "stopped" | "error";
export type RealtimeState = "connecting" | "connected" | "reconnecting" | "disconnected";

export type Camera = {
  id: string;
  dapurId: string;
  name: string;
  rtspUrl: string;
  hlsUrl: string;
  webrtcUrl: string;
  zone: string;
  enabled: boolean;
  desiredState: RuntimeState;
  runtimeState: RuntimeState;
  lastError: string | null;
  stats?: { fps: number; detectionsPerMinute: number };
};

export type Alert = {
  eventId: string;
  type: "person_detected" | "zone_intrusion" | "loitering" | "crowding";
  cameraId: string;
  zone: string;
  occurredAt: string;
  confidence: number;
  bbox: { x: number; y: number; width: number; height: number };
  snapshotUrl: string | null;
  source: "worker" | "worker-snap";
  model: "yolov8n-coco";
  dedupeKey: string;
};
