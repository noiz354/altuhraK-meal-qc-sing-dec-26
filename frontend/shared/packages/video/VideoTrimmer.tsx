// Ported from anthonyrivas/react-media-tools (MIT, VideoEditor: forwardRef/useMemo/useRef/useImperativeHandle)
// + TekiDeki/Video-Trim (Apache-2.0, trim logic + test 44x44 touch target).
// Sumber: adopt/frontend-library-adopt/G02-react-media-tools/src/editor/VideoEditor.tsx
//   (VideoEditorHandle, VideoEditorProps: addSource/split/deleteSelected/undo/redo/exportVideo/download),
//   adopt/frontend-library-adopt/G04-video-trim/tests (44x44 tap target).
// Adaptasi Meal QC: CSS vars rmt-* → token 00-MASTER.md (--pass/--warn/--fail/--primary);
// semua button min-height 48 (min-h-12) / tap target >=44px; flag `incident_clip` (OFF = 0 byte).
import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from "react";

export type EditorClip = { id: string; start: number; end: number; label?: string };
export type TrimmerProps = { durationS?: number; className?: string; style?: React.CSSProperties };

export const VideoTrimmer = forwardRef<
  { getClips: () => EditorClip[]; addClip: (c: EditorClip) => void; deleteClip: (id: string) => void },
  TrimmerProps
>(function VideoTrimmer({ durationS = 30, className, style }, ref) {
  const idRef = useRef(0);
  const [clips, setClips] = useState<EditorClip[]>([]);
  const [startS, setStartS] = useState(0);
  const [endS, setEndS] = useState(durationS);

  useImperativeHandle(ref, () => ({
    getClips: () => clips,
    addClip: (c) => setClips((prev) => [...prev, { ...c, id: `c${++idRef.current}` }]),
    deleteClip: (id) => setClips((prev) => prev.filter((c) => c.id !== id)),
  }));

  const clamped = useMemo(() => {
    const s = Math.min(Math.max(0, startS), durationS);
    const e = Math.min(Math.max(s, endS), durationS);
    return { start: s, end: e };
  }, [startS, endS, durationS]);

  const split = () => {
    const at = (clamped.start + clamped.end) / 2;
    setClips((prev) => [
      ...prev,
      { id: `c${++idRef.current}`, start: clamped.start, end: at },
      { id: `c${++idRef.current}`, start: at, end: clamped.end },
    ]);
  };

  return (
    <div
      className={className}
      style={{
        background: "var(--card)",
        border: "1px solid var(--border)",
        borderRadius: 8,
        padding: 12,
        ...style,
      }}
    >
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
        <span style={{ color: "var(--pass-fg)", fontSize: 12, fontFamily: "var(--font-mono)" }}>
          trim {clamped.start.toFixed(1)}–{clamped.end.toFixed(1)}s
        </span>
        <span style={{ color: "var(--warn-fg)", fontSize: 12 }}>{clips.length} klip</span>
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input
          type="number"
          aria-label="Mulai (detik)"
          value={startS}
          onChange={(e) => setStartS(Number(e.target.value))}
          style={{ minHeight: 48, border: "1px solid var(--border)", borderRadius: 8, padding: "0 8px", width: 80 }}
        />
        <input
          type="number"
          aria-label="Selesai (detik)"
          value={endS}
          onChange={(e) => setEndS(Number(e.target.value))}
          style={{ minHeight: 48, border: "1px solid var(--border)", borderRadius: 8, padding: "0 8px", width: 80 }}
        />
        <button
          onClick={split}
          style={{
            minHeight: 48,
            minWidth: 44,
            background: "var(--primary)",
            color: "#fff",
            border: 0,
            borderRadius: 8,
            padding: "10px 16px",
          }}
        >
          Potong
        </button>
      </div>
      <ul style={{ marginTop: 8, padding: 0, listStyle: "none" }}>
        {clips.map((c) => (
          <li key={c.id} style={{ display: "flex", justifyContent: "space-between", color: "var(--fg)", fontSize: 13 }}>
            <span>{c.label ?? c.id}: {c.start.toFixed(1)}–{c.end.toFixed(1)}s</span>
            <button
              aria-label={`Hapus ${c.id}`}
              onClick={() => setClips((prev) => prev.filter((x) => x.id !== c.id))}
              style={{ minHeight: 44, minWidth: 44, background: "var(--fail-bg, #FEE2E2)", color: "var(--fail-fg)", border: 0, borderRadius: 8 }}
            >
              Hapus
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
});
