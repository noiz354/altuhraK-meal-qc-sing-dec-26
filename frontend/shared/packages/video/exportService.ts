// Ported from yapweijun1996/Screen-Recorder-React-JS-Frontend (MIT, React 19 + Vite 6 exact match).
// Sumber: adopt/frontend-library-adopt/G03-screen-recorder-react19/src/services/webcodecs/exportHelpers.ts
//   getExportDimensions (RESOLUTION_MAP, portrait box, even-dim H.264), getAvcCodecString,
//   getVideoBitrate/getAudioBitrate, normalizeSegments.
// Adaptasi Meal QC: lazy-load WebCodecs (flag `incident_clip` OFF = 0 byte, dynamic import di consumer);
// klip 10–30 dtk insiden (G02 VideoEditor timeline trim); token --pass/--warn/--fail (00-MASTER.md);
// button min-h-12 (48px); inferensi/clip analysis tetap server (P1).

export type ExportResolution = "original" | "720p" | "1080p" | "4k";
export type VideoQualityPreset = "low" | "medium" | "high";

const RESOLUTION_MAP: Record<ExportResolution, { width: number; height: number } | null> = {
  original: null,
  "720p": { width: 1280, height: 720 },
  "1080p": { width: 1920, height: 1080 },
  "4k": { width: 3840, height: 2160 },
};

const VIDEO_QUALITY_PRESETS: Record<VideoQualityPreset, { videoBitsPerSecond: number; audioBitrate: string }> = {
  low: { videoBitsPerSecond: 500_000, audioBitrate: "64k" },
  medium: { videoBitsPerSecond: 1_000_000, audioBitrate: "128k" },
  high: { videoBitsPerSecond: 3_000_000, audioBitrate: "192k" },
};

export function getExportDimensions(sourceWidth: number, sourceHeight: number, resolution: ExportResolution) {
  if (!Number.isFinite(sourceWidth) || !Number.isFinite(sourceHeight) || sourceWidth <= 0 || sourceHeight <= 0) {
    throw new Error("Invalid source video dimensions");
  }
  const preset = RESOLUTION_MAP[resolution];
  let scale = 1;
  if (preset) {
    const portrait = sourceHeight > sourceWidth;
    const boxWidth = portrait ? preset.height : preset.width;
    const boxHeight = portrait ? preset.width : preset.height;
    scale = Math.min(boxWidth / sourceWidth, boxHeight / sourceHeight);
  }
  return {
    width: Math.max(2, Math.round((sourceWidth * scale) / 2) * 2),
    height: Math.max(2, Math.round((sourceHeight * scale) / 2) * 2),
  };
}

export function getAvcCodecString(width: number, height: number): string {
  const area = width * height;
  if (area <= 921600) return "avc1.42001f";
  if (area <= 2088960) return "avc1.640028";
  if (area <= 8355840) return "avc1.640032";
  return "avc1.640033";
}

export function getVideoBitrate(quality: VideoQualityPreset, width: number, height: number): number {
  const preset = VIDEO_QUALITY_PRESETS[quality];
  const pixelRatio = (width * height) / (1920 * 1080);
  return Math.round(preset.videoBitsPerSecond * Math.max(0.5, Math.min(3, pixelRatio)));
}

export function getAudioBitrate(quality: VideoQualityPreset): number {
  return parseInt(VIDEO_QUALITY_PRESETS[quality].audioBitrate, 10) * 1000;
}

export function normalizeSegments(segments: Array<{ start: number; end: number }>) {
  return segments
    .map((s) => ({ start: Number(s.start), end: Number(s.end) }))
    .filter((s) => Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start)
    .sort((a, b) => a.start - b.start);
}

export type ExportFormat = "mp4" | "webm";

export async function exportClip(
  frames: ImageBitmap[],
  opts: { fps?: number; width?: number; height?: number; quality?: VideoQualityPreset; signal?: AbortSignal } = {},
): Promise<{ blob: Blob; format: ExportFormat }> {
  const { fps = 24, width = 640, height = 360, quality = "medium", signal } = opts;
  if (signal?.aborted) throw new Error("aborted");
  if (!("VideoEncoder" in window) || !("VideoDecoder" in window)) {
    throw new Error("WebCodecs unsupported");
  }
  if (frames.length === 0) throw new Error("No frames to export");
  for (const f of frames) {
    if (!(f instanceof ImageBitmap)) throw new Error("Invalid frame");
    if (f.width <= 0 || f.height <= 0) throw new Error("Invalid frame dimensions");
  }

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Cannot create export canvas");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, width, height);
  for (const f of frames) {
    ctx.drawImage(f, 0, 0, width, height);
  }

  const trackCtor = (window as unknown as { MediaStreamTrackGenerator: new (opts: { kind: string }) => MediaStreamTrack & { write(chunk: EncodedVideoChunk): Promise<void>; close(): void } }).MediaStreamTrackGenerator;
  const track = new trackCtor({ kind: "video" });
  const stream = new MediaStream([track]);
  const recorder = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp9" });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  recorder.start(250);

  const chunks_out: EncodedVideoChunk[] = [];
  const encoder = new VideoEncoder({
    output: async (chunk) => {
      if (signal?.aborted) {
        encoder.close();
        return;
      }
      chunks_out.push(chunk);
      track.write(chunk);
    },
    error: (e) => {
      throw e;
    },
  });
  const bitrate = getVideoBitrate(quality, width, height);
  const config: VideoEncoderConfig = {
    codec: getAvcCodecString(width, height),
    width,
    height,
    bitrate,
    framerate: fps,
    avc: { format: "annexb" } as VideoEncoderConfig["avc"],
  };
  try {
    encoder.configure(config);
  } catch (e) {
    encoder.close();
    track.close();
    recorder.stop();
    throw new Error(`encoder config failed: ${e instanceof Error ? e.message : "unknown"}`);
  }

  try {
    for (let i = 0; i < frames.length; i++) {
      if (signal?.aborted) break;
      const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
      encoder.encode(frame, { keyFrame: i === 0 });
      frame.close();
    }
    await encoder.flush();
  } finally {
    if (encoder.state !== "closed") encoder.close();
    track.close();
    recorder.stop();
  }
  const blob = await new Promise<Blob>((res) => {
    recorder.onstop = () => res(new Blob(chunks, { type: "video/webm" }));
  });
  return { blob, format: "webm" };
}

export function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new Error("aborted");
}
