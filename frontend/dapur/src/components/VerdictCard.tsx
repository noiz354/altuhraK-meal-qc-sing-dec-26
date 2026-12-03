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
        <span className={`inline-flex transition-transform duration-200 motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`} aria-hidden="true">
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </span>
        Detail evidence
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
      <div className="mt-4 flex flex-col gap-2">
        <button
          type="button"
          onClick={onAgree}
          className="min-h-[48px] rounded-lg bg-primary font-semibold text-on-primary flex items-center justify-center gap-2 px-4 transition-transform duration-100 ease-out active:scale-[.98] motion-reduce:transition-none motion-reduce:active:scale-100"
        >
          <Check size={16} /> Setuju
        </button>
        <div className="flex gap-4">
          <button
            type="button"
            onClick={onCorrect}
            className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-sm text-on-surface transition-colors hover:bg-[var(--muted)] motion-reduce:transition-none"
          >
            <Pencil size={14} /> Koreksi
          </button>
          <button
            type="button"
            onClick={onRetake}
            className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-sm text-on-surface-variant transition-colors hover:bg-[var(--muted)] motion-reduce:transition-none"
          >
            <RotateCcw size={14} /> Ulang Foto
          </button>
        </div>
      </div>
    </div>
  );
}
