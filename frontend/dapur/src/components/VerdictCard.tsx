// VerdictCard (D01): progressive disclosure summary→evidence→band + tombol tindakan (Setuju/Koreksi/Ulang).
// Konversi confidence mentah menjadi band (rendah/sedang/tinggi): anti fake-precision (pola #5 inspirasi).
import { useState } from "react";
import { AlertTriangle, Check, ChevronDown, ChevronUp, RotateCcw, Pencil } from "lucide-react";
import type { Verdict } from "@shared/schemas";
import { cn } from "../lib/utils";

export type ConfidenceBand = "rendah" | "sedang" | "tinggi";

function toBand(score: number): ConfidenceBand {
  if (score >= 0.8) return "tinggi";
  if (score >= 0.5) return "sedang";
  return "rendah";
}

const BAND_LABEL: Record<ConfidenceBand, string> = { rendah: "Rendah", sedang: "Sedang", tinggi: "Tinggi" };
const BAND_STYLE: Record<ConfidenceBand, string> = {
  rendah: "bg-status-error/15 text-status-error",
  sedang: "bg-status-warn/15 text-status-warn",
  tinggi: "bg-status-ok/15 text-status-ok",
};

const SUMMARY_ID: Record<string, string> = {
  PASS: "Kondisi aman, dapur bisa lanjut.",
  WARN: "Ada yang perlu diperhatikan.",
  FAIL: "Tidak lolos, perlu ditindaklanjuti.",
  retake: "Perlu foto ulang.",
  needs_review: "Perlu ditinjau petugas.",
};

interface Props {
  verdict: Verdict & { reasons?: string[] };
  onAgree: () => void;
  onCorrect: () => void;
  onRetake: () => void;
}

export function VerdictCard({ verdict, onAgree, onCorrect, onRetake }: Props) {
  const [expanded, setExpanded] = useState(false);
  const band = toBand(verdict.confidence ?? 0);
  const needsReview = !verdict.evidence?.length || verdict.gate === "needs_review";
  const summary = SUMMARY_ID[verdict.verdict] ?? "Perlu ditinjau.";

  return (
    <div className="rounded-xl border border-outline-variant bg-surface p-4">
      <p className="text-base font-semibold text-on-surface">{summary}</p>
      <span className={cn("mt-2 inline-block rounded-full px-3 py-1 text-sm font-medium", BAND_STYLE[band])}>
        Keyakinan: {BAND_LABEL[band]}
      </span>
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        className="mt-3 flex min-h-[48px] w-full items-center gap-2 text-sm text-on-surface-variant"
      >
        {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />} Detail evidence
      </button>
      {expanded && (
        <dl className="mt-2 space-y-1 text-sm text-on-surface-variant">
          <div className="flex gap-2"><dt className="font-medium">Model:</dt><dd>{verdict.model ?? "-"}</dd></div>
          <div className="flex gap-2"><dt className="font-medium">Prompt:</dt><dd>{verdict.prompt_version ?? "-"}</dd></div>
          <div className="flex gap-2"><dt className="font-medium">Gate:</dt><dd>{verdict.gate ?? "-"}</dd></div>
          {verdict.evidence?.map((e, i) => (
            <div key={i} className="flex gap-2"><dt className="font-medium">Evidence {i + 1}:</dt><dd>{e}</dd></div>
          ))}
        </dl>
      )}
      {needsReview && (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-status-warn/10 p-3 text-sm text-status-warn">
          <AlertTriangle size={16} /><span>Perlu ditinjau — evidence tidak tersedia</span>
        </div>
      )}
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={onAgree} className="flex-1 min-h-[48px] rounded-lg bg-primary text-on-primary font-semibold flex items-center gap-2 px-4">
          <Check size={16} /> Setuju
        </button>
        <button type="button" onClick={onCorrect} className="flex-1 min-h-[48px] rounded-lg border border-outline-variant text-on-surface flex items-center gap-2 px-4">
          <Pencil size={16} /> Koreksi
        </button>
        <button type="button" onClick={onRetake} className="min-h-[48px] rounded-lg px-4 text-on-surface-variant flex items-center gap-2">
          <RotateCcw size={16} /> Ulang Foto
        </button>
      </div>
    </div>
  );
}
