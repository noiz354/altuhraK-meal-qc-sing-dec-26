// QuarterStepper: stepper Q1–Q4 (pola #2 inspirasi D01). Variabel tersorot: fase 1 dapur.
import { cn } from "../lib/utils";

export type Quarter = "Q1" | "Q2" | "Q3" | "Q4";
export type QuarterStatus = "done" | "active" | "pending";

const LABELS: Record<Quarter, string> = { Q1: "Pagi", Q2: "Siang", Q3: "Sore", Q4: "Malam" };

interface Props {
  statuses: Record<Quarter, QuarterStatus>;
  onSelect: (q: Quarter) => void;
  selected: Quarter;
}

export function QuarterStepper({ statuses, onSelect, selected }: Props) {
  return (
    <nav aria-label="Progres kuartal" className="flex gap-2 py-2">
      {(["Q1", "Q2", "Q3", "Q4"] as Quarter[]).map((q) => (
        <button
          key={q}
          type="button"
          onClick={() => onSelect(q)}
          aria-current={selected === q ? "step" : undefined}
          className={cn(
            "min-h-[48px] min-w-[48px] flex-1 rounded-lg border flex flex-col items-center justify-center gap-1 text-sm font-medium",
            statuses[q] === "done" && "bg-status-ok/15 text-status-ok border-status-ok/40",
            selected === q ? "ring-2 ring-status-warn" : "bg-[var(--card)] text-[var(--fg)] border-[var(--border)]",
          )}
        >
          <span>{q}</span>
          <span className="text-xs">{LABELS[q]}</span>
          {statuses[q] === "done" && <span aria-label="Selesai">✓</span>}
        </button>
      ))}
    </nav>
  );
}
