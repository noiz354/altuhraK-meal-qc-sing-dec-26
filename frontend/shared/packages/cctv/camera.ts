// VisionTrack camera + recorder — konversi TS dari camera.py + recorder.py.
// Sumber Python: open_camera(source) + record(path, minutes) via ffmpeg copy.
// Hasil TS: konstanta path + builder URL RTSP/HLS + nama file rekaman
// (capture tetap via MediaRecorder/browser atau worker backend; browser
// tidak spawn ffmpeg langsung). Pola ditulis ulang.

export const REC_PATHS = ["cctv", "live"] as const;
export type RecPath = (typeof REC_PATHS)[number];

export interface StreamUrls {
  rtsp: string;
  hls: string;
  whep: string;
}

const HOST = "127.0.0.1";

/** URL stream per kamera (kontrak MediaMTX repo: 8554/8888/8889). */
export function streamUrls(cameraId: string): StreamUrls {
  return {
    rtsp: `rtsp://${HOST}:8554/${cameraId}`,
    hls: `http://${HOST}:8888/${cameraId}/index.m3u8`,
    whep: `http://${HOST}:8889/${cameraId}`,
  };
}

/** Nama file rekaman MKV: recordings/<path>/<YYYY-MM-DD>/<HH-MM>.mkv (pola recorder.py). */
export function recordingName(path: RecPath, at: Date = new Date()): string {
  const d = at.toISOString().slice(0, 10);
  const hm = `${String(at.getHours()).padStart(2, "0")}-${String(at.getMinutes()).padStart(2, "0")}`;
  return `recordings/${path}/${d}/${hm}.mkv`;
}

/** Validasi ringan ID kamera (kontrak live.valid_camera_id): alnum + -_ max 64. */
export function validCameraId(id: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$/.test(id || "");
}
