// VisionTrack detector — konversi TS dari adopt/yolo/VisionTrack/detector.py.
// Sumber Python: ultralytics YOLO track(persist, bytetrack.yaml).
// Hasil TS: tipe + aturan dapur + parsing respons (inferensi tetap via backend,
// browser tidak load model .pt). Pola ditulis ulang, bukan salinan verbatim.

export interface BBox { x1: number; y1: number; x2: number; y2: number }

export interface Detection {
  object: string;
  confidence: number;
  track_id: number | null;
  bbox: BBox;
  alert: string | null;
}

export interface DetectorPerformance {
  preprocessing_ms: number;
  inference_ms: number;
  postprocessing_ms: number;
}

export interface DetectResponse {
  detections: Detection[];
  performance: DetectorPerformance;
}

export const CONF_DEFAULT = 0.5;
export const TRACKER_DEFAULT = "bytetrack.yaml";

/** Aturan dapur sehat: person tanpa penutup kepala = peringatan.
 *  Model PPE khusus menyusul; kini taksonomi label + advisory (P4). */
export function dapurAlert(objectName: string): string | null {
  return objectName === "person" ? "PPE: cek penutup kepala" : null;
}

/** Parse 1 baris bbox dari backend (string JSON) ke BBox. Gagal = null. */
export function parseBBox(raw: string | BBox | null | undefined): BBox | null {
  if (!raw) return null;
  if (typeof raw !== "string") return raw;
  try {
    const j = JSON.parse(raw) as Partial<BBox>;
    if ([j.x1, j.y1, j.x2, j.y2].every((v) => typeof v === "number")) {
      return { x1: j.x1 as number, y1: j.y1 as number, x2: j.x2 as number, y2: j.y2 as number };
    }
    return null;
  } catch {
    return null;
  }
}

/** Normalisasi 1 deteksi mentah backend -> Detection (tahan field hilang). */
export function normalizeDetection(raw: {
  object?: string; name?: string; confidence?: number; conf?: number;
  track_id?: number | null; trackId?: number | null;
  bbox?: string | BBox | null; alert?: string | null;
}): Detection | null {
  const object = raw.object ?? raw.name ?? "";
  if (!object) return null;
  const confidence = Number(raw.confidence ?? raw.conf ?? NaN);
  return {
    object,
    confidence: Number.isFinite(confidence) ? Math.round(confidence * 100) / 100 : 0,
    track_id: raw.track_id ?? raw.trackId ?? null,
    bbox: parseBBox(raw.bbox) ?? { x1: 0, y1: 0, x2: 0, y2: 0 },
    alert: raw.alert ?? dapurAlert(object),
  };
}

/** Normalisasi respons backend /v1/cctv/alerts atau detect -> DetectResponse. */
export function normalizeDetectResponse(raw: {
  detections?: unknown[]; alerts?: unknown[];
  performance?: Partial<DetectorPerformance>;
  preprocessing_ms?: number; inference_ms?: number; postprocessing_ms?: number;
}): DetectResponse {
  const rows = (raw.detections ?? raw.alerts ?? []) as Array<Parameters<typeof normalizeDetection>[0]>;
  const detections = rows
    .map(normalizeDetection)
    .filter((d): d is Detection => d !== null);
  const p = raw.performance ?? {};
  return {
    detections,
    performance: {
      preprocessing_ms: p.preprocessing_ms ?? raw.preprocessing_ms ?? 0,
      inference_ms: p.inference_ms ?? raw.inference_ms ?? 0,
      postprocessing_ms: p.postprocessing_ms ?? raw.postprocessing_ms ?? 0,
    },
  };
}
