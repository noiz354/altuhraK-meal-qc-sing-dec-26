// VisionTrack database — konversi TS dari adopt/yolo/VisionTrack/database.py.
// Sumber Python: detection_sessions + detected_objects (UNIQUE session,track).
// Hasil TS: tipe baris + builder payload + dedup key (akses DB tetap via backend,
// browser tidak buka psycopg langsung). Pola ditulis ulang.

export interface DetectionSession {
  id: number;
  started_at: string;
  ended_at: string | null;
}

export interface DetectedObject {
  id?: number;
  session_id: number;
  track_id: number;
  object_name: string;
  confidence: number;
  detected_at?: string;
  snapshot_path: string | null;
  bbox: string | null;
  alert: string | null;
}

export interface SessionDigest {
  session_id: number;
  total: number;
  by_class: Record<string, number>;
}

/** Kunci dedup 30 dtk per camera+zone (kontrak CCTV-03): sama dengan worker. */
export function dedupKey(cameraId: string, zone: string, objectName: string, trackId: number | null, bbox: string): string {
  return `${cameraId}:${zone}:${objectName}:${trackId ?? bbox.slice(0, 16)}`;
}

/** Ringkas 1 sesi deteksi -> digest (untuk gallery + klip dapur). */
export function digestSession(sessionId: number, rows: DetectedObject[]): SessionDigest {
  const by_class: Record<string, number> = {};
  for (const r of rows) by_class[r.object_name] = (by_class[r.object_name] ?? 0) + 1;
  return { session_id: sessionId, total: rows.length, by_class };
}

/** Payload POST /v1/cameras/{id}/alert (kontrak CCTV-04 sesi paralel). */
export function alertPayload(input: {
  cameraId: string; zone?: string; class_: string; confidence: number;
  bbox?: string; dedupKey?: string;
}): { zone: string; class: string; confidence: number; bbox_seq: string[]; dedup_key: string } {
  const zone = input.zone ?? "dapur";
  return {
    zone,
    class: input.class_,
    confidence: input.confidence,
    bbox_seq: input.bbox ? [input.bbox] : [],
    dedup_key: input.dedupKey ?? `${input.cameraId}:${zone}:${input.class_}:${input.bbox?.slice(0, 16) ?? "x"}`,
  };
}
