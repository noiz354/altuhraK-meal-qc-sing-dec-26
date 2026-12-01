// LabsClip — F42 klip insiden REAL: rekam -> upload -> VLM advisory via /v1/qc/photos.
// Pola media-capture.js (MediaRecorder) + packages/video exportService. Tanpa analisis auto;
// hasil VLM advisory (AiResult gate) — bukan vonis.
import { useState } from "react";

export function useIncidentsClip(apiKey?: string) {
  const [busy, setBusy] = useState(false);
  const [verdict, setVerdict] = useState<{ category?: string; gate?: string; evidence?: string[] } | null>(null);
  const [err, setErr] = useState("");

  async function uploadClip(blob: Blob) {
    setBusy(true); setErr("");
    try {
      const fd = new FormData();
      fd.append("file", blob, `clip-${Date.now()}.webm`);
      fd.append("mode", "qc");
      const r = await fetch("/v1/qc/photos", {
        method: "POST",
        headers: { ...(apiKey ? { "X-Api-Key": apiKey } : {}) },
        body: fd,
      });
      const j = (await r.json()) as Record<string, unknown>;
      if (!r.ok) throw new Error(String(j.detail || "gagal"));
      const v = (j.verdict || j) as { verdict?: string; confidence?: number; evidence?: string[]; gate?: string };
      setVerdict({ category: v.verdict, gate: v.gate, evidence: v.evidence });
      return j;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "gagal");
      throw e;
    } finally { setBusy(false); }
  }
  return { uploadClip, busy, verdict, err };
}

export function LabsClip({ apiKey }: { apiKey?: string }) {
  const { uploadClip, busy, verdict, err } = useIncidentsClip(apiKey);
  const [recording, setRecording] = useState(false);
  const [clips, setClips] = useState<Blob[]>([]);
  const startRec = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true });
      const r = new MediaRecorder(s, { mimeType: "video/webm" });
      const chunks: BlobPart[] = [];
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => {
        const b = new Blob(chunks, { type: "video/webm" });
        setClips((c) => [...c, b]);
        s.getTracks().forEach((t) => t.stop());
        void uploadClip(b);
      };
      r.start(100);
      setRecording(true);
      setTimeout(() => { r.stop(); setRecording(false); }, 3000);
    } catch { setErr("Kamera tidak tersedia."); }
  };
  return (
    <div className="card" aria-label="Klip insiden (backend nyata)">
      <p className="hint"><strong>Klip insiden — upload nyata</strong> (VLM advisory, bukan vonis)</p>
      <button className="btn" disabled={recording || busy} onClick={() => void startRec()}>{recording ? "Merekam…" : "Rekam klip 3 dtk"}</button>
      <p className="hint">{clips.length} klip di antrean lokal · MAX_CLIP_MS 30000</p>
      {verdict ? <p className="hint">VLM: {verdict.category || "-"} · gate {verdict.gate || "-"} · bukti: {verdict.evidence?.join(", ") || "-"}</p> : null}
      {err ? <p className="hint" role="alert">{err}</p> : null}
    </div>
  );
}
