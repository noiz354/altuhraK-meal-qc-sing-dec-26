// Ported & adapted (pola AMBER) dari zer0dt/react-audio-recorder, luan11/voice-recorder — ditulis ulang.
// SUMBER pola saja (AMBER, tanpa LICENSE resmi):
//   F04 `zer0dt/react-audio-recorder` (pola AudioRecorder component + hook + download WAV/mp3),
//   F05 `luan11/voice-recorder` (pola full voice-note app reference, MediaRecorder + Tailwind).
//   Dilaporkan di adopt/shared-frontend-repos/REPOS-FN.md dan adopt/frontend-library-adopt/README.md.
// Adaptasi Meal QC: tidak ada model/STT di client — inferensi tetap via adapter/HTTP ke FastAPI (P1);
// pakai useAudioRecorder (internal) sebagai hook; UI record/play/download pola F04/F05
// ditulis ulang dengan token 00-MASTER.md, button min-h-12, flag voice_note.
import { useCallback } from "react";
import { useAudioRecorder } from "./useAudioRecorder";

export type AudioRecorderProps = {
  onStop?: (blobUrl: string, blob: Blob) => void;
  showDownload?: boolean;
  showWaveform?: boolean;
};

export function AudioRecorder({ onStop, showDownload = true }: AudioRecorderProps) {
  const r = useAudioRecorder({ onStop });

  const downloadWav = useCallback(() => {
    if (!r.mediaBlob) return;
    const url = URL.createObjectURL(r.mediaBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `voice-note-${Date.now()}.webm`;
    a.click();
    URL.revokeObjectURL(url);
  }, [r.mediaBlob]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, background: "var(--card)", padding: 12, borderRadius: 8 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        {r.status !== "recording" ? (
          <button onClick={() => void r.startRecording()} style={{ minHeight: 48, background: "var(--primary)", color: "#fff", border: 0, borderRadius: 8, padding: "10px 16px" }}>
            Rekam (44×44)
          </button>
        ) : (
          <>
            <button onClick={r.stopRecording} style={{ minHeight: 48, background: "var(--fail-bg, #FEE2E2)", color: "var(--fail-fg)", border: 0, borderRadius: 8, padding: "10px 16px" }}>
              Berhenti · {r.recordingTime}s
            </button>
            <button onClick={r.pauseRecording} style={{ minHeight: 48, background: "var(--warn-bg, #FEF3C7)", color: "var(--warn-fg)", border: 0, borderRadius: 8, padding: "10px 16px" }}>
              Jeda
            </button>
          </>
        )}
        {r.mediaBlobUrl && (
          <audio controls src={r.mediaBlobUrl} style={{ minHeight: 48, maxWidth: "100%" }} />
        )}
        {showDownload && r.mediaBlob && (
          <button onClick={downloadWav} style={{ minHeight: 48, background: "var(--pass-bg, #DCFCE7)", color: "var(--pass-fg)", border: 0, borderRadius: 8, padding: "10px 16px" }}>
            Unduh WAV
          </button>
        )}
      </div>
      {r.error && <p style={{ color: "var(--fail-fg)", margin: 0 }}>{r.error}</p>}
      <p style={{ color: "var(--muted-fg)", fontSize: 13, margin: 0 }}>Pola F04/F05 (AMBER) — STT tetap via server (P1).</p>
    </div>
  );
}
