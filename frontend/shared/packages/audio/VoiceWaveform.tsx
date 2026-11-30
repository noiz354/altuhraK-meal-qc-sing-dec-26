// Ported from YZarytskyi/react-voice-visualizer (MIT) — VoiceVisualizer component + useVoiceVisualizer hook.
// Sumber: adopt/frontend-library-adopt/F02-react-voice-visualizer/src/hooks/useVoiceVisualizer.tsx
//   (useState/useRef/useEffect, isRecordingInProgress/audioStream/audioData/recordingTime/duration),
//   src/components/VoiceVisualizer.tsx (canvas props: mainBarColor/secondaryBarColor/barWidth/gap/rounded).
// Adaptasi Meal QC: warna bar → token 00-MASTER.md (--primary #2563EB, bukan hardcode string);
// button min-h-12 (48px); dibungkus flag `voice_note` (OFF = 0 byte, lazy import di consumer).
import { useEffect, useRef, useState } from "react";

export type VoiceVisualizerProps = {
  height?: number;
  width?: number;
  barWidth?: number;
  gap?: number;
  rounded?: number;
  mainBarColor?: string;
  secondaryBarColor?: string;
  backgroundColor?: string;
  pulse?: boolean;
};

export function VoiceWaveform(props: VoiceVisualizerProps = {}) {
  const {
    height = 64,
    width = 280,
    barWidth = 4,
    gap = 2,
    rounded = 2,
    mainBarColor = "var(--primary)",
    secondaryBarColor = "var(--muted-fg)",
    backgroundColor = "transparent",
  } = props;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [level, setLevel] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const data = new Uint8Array(analyserRef.current?.frequencyBinCount || 64);
    const draw = () => {
      if (!analyserRef.current) return;
      analyserRef.current.getByteFrequencyData(data);
      const avg = data.reduce((s: number, v: number) => s + v, 0) / data.length / 255;
      setLevel(avg);
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const count = Math.floor(width / (barWidth + gap));
      for (let i = 0; i < count; i++) {
        const v = data[Math.floor((i / count) * data.length)] / 255;
        const h = Math.max(2, v * height);
        ctx.fillStyle = v > 0.7 ? mainBarColor : secondaryBarColor;
        const x = i * (barWidth + gap);
        const y = (height - h) / 2;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, h, rounded);
        ctx.fill();
      }
      rafRef.current = requestAnimationFrame(draw);
    };
    if (analyserRef.current) draw();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [width, height, barWidth, gap, rounded, mainBarColor, secondaryBarColor, backgroundColor]);

  const start = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      setStream(s);
      ctxRef.current = ctxRef.current ?? new AudioContext();
      analyserRef.current = ctxRef.current.createAnalyser();
      ctxRef.current.createMediaStreamSource(s).connect(analyserRef.current);
      setIsRecording(true);
    } catch (e) {
      // permission_denied
    }
  };

  const stop = () => {
    stream?.getTracks().forEach((t) => t.stop());
    setStream(null);
    setIsRecording(false);
    analyserRef.current = null;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setLevel(0);
  };

  useEffect(() => () => {
    stream?.getTracks().forEach((t) => t.stop());
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }, [stream]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, background: "var(--card)" }}>
      <canvas ref={canvasRef} width={width} height={height} style={{ background: backgroundColor }} />
      <div style={{ display: "flex", gap: 8 }}>
        {!isRecording ? (
          <button onClick={() => void start()} style={{ minHeight: 48, background: "var(--primary)", color: "#fff", border: 0, borderRadius: 8, padding: "10px 16px" }}>
            Mulai rekam
          </button>
        ) : (
          <button onClick={stop} style={{ minHeight: 48, background: "var(--fail-bg, #FEE2E2)", color: "var(--fail-fg)", border: 0, borderRadius: 8, padding: "10px 16px" }}>
            Berhenti ({level.toFixed(2)})
          </button>
        )}
      </div>
    </div>
  );
}

export function useVoiceVisualizer(stream: MediaStream | null) {
  const [isRecording, setIsRecording] = useState(false);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    if (!stream) return;
    const ctx = new AudioContext();
    analyserRef.current = ctx.createAnalyser();
    ctx.createMediaStreamSource(stream).connect(analyserRef.current);
    setIsRecording(true);
    return () => {
      analyserRef.current = null;
      setIsRecording(false);
      void ctx.close().catch(() => {});
    };
  }, [stream]);

  const startRecording = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      analyserRef.current = ctx.createAnalyser();
      ctx.createMediaStreamSource(s).connect(analyserRef.current);
      setIsRecording(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "permission_denied");
    }
  };

  const stopRecording = () => {
    analyserRef.current = null;
    setIsRecording(false);
  };

  return { isRecording, error, startRecording, stopRecording, analyser: analyserRef.current };
}
