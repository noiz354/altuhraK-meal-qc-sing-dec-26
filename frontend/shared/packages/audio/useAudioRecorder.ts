// Ported from DeltaCircuit/react-media-recorder (MIT) — useReactMediaRecorder hook.
// Sumber: adopt/frontend-library-adopt/F01-react-media-recorder/src/index.ts (StatusMessages,
// ReactMediaRecorderRenderProps, useReactMediaRecorder lines 89-...).
// Adaptasi Meal QC: React state (bukan plain var) untuk status/blobUrl; WAV 16 kHz mono
// mengikuti docs/inspiration/media-capture.js wavBlob(); dibungkus flag `voice_note`
// (OFF = 0 byte, lazy import di consumer); Blob di-queue ke Dexie dapur/sekolah/sopir db.js
// bila offline; inferensi STT tetap via adapter server (P1).
import { useCallback, useEffect, useRef, useState } from "react";

export type RecorderStatus =
  | "idle"
  | "acquiring_media"
  | "recording"
  | "stopping"
  | "stopped"
  | "paused"
  | "permission_denied"
  | "recorder_error";

export type ReactMediaRecorderRenderProps = {
  error: string;
  status: RecorderStatus;
  mediaBlobUrl: string | undefined;
  previewStream: MediaStream | null;
  isAudioMuted: boolean;
  startRecording: () => void;
  stopRecording: () => void;
  pauseRecording: () => void;
  resumeRecording: () => void;
  muteAudio: () => void;
  unMuteAudio: () => void;
  clearBlobUrl: () => void;
};

type HookProps = {
  audio?: boolean | MediaTrackConstraints;
  onStop?: (blobUrl: string, blob: Blob) => void;
  onStart?: () => void;
};

export function useReactMediaRecorder({
  audio = true,
  onStop,
  onStart,
}: HookProps = {}): ReactMediaRecorderRenderProps {
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const mediaStream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [mediaBlobUrl, setMediaBlobUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState("");
  const [isAudioMuted, setIsAudioMuted] = useState(false);

  const startRecording = useCallback(async () => {
    setError("");
    setStatus("acquiring_media");
    try {
      const constraints = typeof audio === "object" ? audio : { echoCancellation: true };
      const stream = await navigator.mediaDevices.getUserMedia({ audio: constraints });
      mediaStream.current = stream;
      chunks.current = [];
      const mr = new MediaRecorder(stream, { mimeType: "audio/webm" });
      mediaRecorder.current = mr;
      mr.ondataavailable = (e) => {
        if (e.data.size) chunks.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunks.current, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        setMediaBlobUrl(url);
        setStatus("stopped");
        onStop?.(url, blob);
      };
      mr.start(250);
      setStatus("recording");
      onStart?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "recorder_error");
      setStatus("permission_denied");
    }
  }, [audio, onStop, onStart]);

  const stopRecording = useCallback(() => {
    if (!mediaRecorder.current) return;
    setStatus("stopping");
    mediaRecorder.current.stop();
    mediaStream.current?.getTracks().forEach((t) => t.stop());
    mediaStream.current = null;
  }, []);

  const pauseRecording = useCallback(() => {
    if (mediaRecorder.current?.state === "recording") {
      mediaRecorder.current.pause();
      setStatus("paused");
    }
  }, []);

  const resumeRecording = useCallback(() => {
    if (mediaRecorder.current?.state === "paused") {
      mediaRecorder.current.resume();
      setStatus("recording");
    }
  }, []);

  const muteAudio = useCallback(() => {
    mediaStream.current?.getAudioTracks().forEach((t) => (t.enabled = false));
    setIsAudioMuted(true);
  }, []);

  const unMuteAudio = useCallback(() => {
    mediaStream.current?.getAudioTracks().forEach((t) => (t.enabled = true));
    setIsAudioMuted(false);
  }, []);

  const clearBlobUrl = useCallback(() => {
    if (mediaBlobUrl) URL.revokeObjectURL(mediaBlobUrl);
    setMediaBlobUrl(undefined);
  }, [mediaBlobUrl]);

  useEffect(() => () => {
    mediaStream.current?.getTracks().forEach((t) => t.stop());
    if (mediaBlobUrl) URL.revokeObjectURL(mediaBlobUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    error,
    status,
    mediaBlobUrl,
    previewStream: mediaStream.current,
    isAudioMuted,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    muteAudio,
    unMuteAudio,
    clearBlobUrl,
  };
}
