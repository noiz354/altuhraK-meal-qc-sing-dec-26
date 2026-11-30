// Ported & adapted (pola AMBER, jangan salin mentah) dari wmik/use-media-recorder, zer0dt/react-audio-recorder,
// luan11/voice-recorder — ditulis ulang ke kontrak Meal QC, bukan copy verbatim.
// SUMBER pola saja (AMBER, tanpa LICENSE resmi):
//   adopt/shared-frontend-repos/REPOS-FN.md: F03 `wmik/use-media-recorder` (pola hook pause/mute/liveStream),
//   F04 `zer0dt/react-audio-recorder` (pola AudioRecorder component + hook + download WAV/mp3),
//   F05 `luan11/voice-recorder` (pola full voice-note app reference, MediaRecorder + Tailwind).
//   Clones tersedia di lokal (`adopt/git-clones`, 85 MB, MIT-era); tidak ada file yang disalin verbatim.
// Adaptasi Meal QC: MediaRecorder WebM → WAV 16 kHz mono (docs/inspiration/media-capture.js wavBlob());
// dibungkus flag `voice_note` (OFF = 0 byte, lazy import di consumer); Blob di-queue ke Dexie
// dapur/sekolah/sopir `db.js` bila offline; inferensi STT tetap via adapter server (P1).
// Token 00-MASTER.md (--primary #2563EB), button min-h-12 (48px), 44×44 tap target.
import { useCallback, useEffect, useRef, useState } from "react";

export type RecorderStatus =
  | "idle" | "acquiring_media" | "recording" | "stopping" | "stopped" | "paused"
  | "permission_denied" | "recorder_error";

export type HookProps = {
  audio?: boolean | MediaTrackConstraints;
  onStop?: (blobUrl: string, blob: Blob) => void;
  onStart?: () => void;
};

export function useAudioRecorder({
  audio = true,
  onStop,
  onStart,
}: HookProps = {}) {
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const mediaStream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [mediaBlobUrl, setMediaBlobUrl] = useState<string | undefined>(undefined);
  const [mediaBlob, setMediaBlob] = useState<Blob | null>(null);
  const [error, setError] = useState("");
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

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
        setMediaBlob(blob);
        setMediaBlobUrl(url);
        setStatus("stopped");
        onStop?.(url, blob);
      };
      mr.start(250);
      setStatus("recording");
      setRecordingTime(0);
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => setRecordingTime((t) => t + 1), 1000);
      onStart?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "recorder_error");
      setStatus("permission_denied");
    }
  }, [audio, onStop, onStart]);

  const stopRecording = useCallback(() => {
    if (!mediaRecorder.current) return;
    setStatus("stopping");
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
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
    setMediaBlob(null);
    setDuration(0);
  }, [mediaBlobUrl]);

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    mediaStream.current?.getTracks().forEach((t) => t.stop());
    if (mediaBlobUrl) URL.revokeObjectURL(mediaBlobUrl);
  }, []);

  return {
    error, status, mediaBlobUrl, mediaBlob, previewStream: mediaStream.current, isAudioMuted,
    recordingTime, duration: duration || recordingTime,
    startRecording, stopRecording, pauseRecording, resumeRecording, muteAudio, unMuteAudio, clearBlobUrl,
    setDuration,
    isRecording: status === "recording",
  };
}

export function useReactMediaRecorder(opts: HookProps = {}) {
  const r = useAudioRecorder(opts);
  return r;
}
