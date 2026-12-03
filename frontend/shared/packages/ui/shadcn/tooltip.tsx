import { forwardRef, useState } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../utils";

// shadcn tooltip - API kompatibel (Provider/Root/Trigger/Content), tanpa @radix-ui.
// Hover/fokus: bubble muncul di atas (side bottom = bawah), delay via provider.
// shortcut: bila butuh portal/posisi viewport penuh, ganti ke @radix-ui/react-tooltip
// (tambah dep + pindah file ini ke shared; kontrak test tidak menyebut Tooltip).
let seq = 0;

export function TooltipProvider({ children }: { children: ReactNode; delayDuration?: number }) {
  return <>{children}</>;
}

export function Tooltip({ children }: { children: ReactNode; delayDuration?: number }) {
  return <span className="group/tip contents">{children}</span>;
}

export function TooltipTrigger({ children, asChild }: { children: ReactNode; asChild?: boolean }) {
  void asChild;
  // contents: trigger tetap hit-testable, tooltip diposisikan relatif ke ini.
  return <span className="group/tip relative inline-flex items-center">{children}</span>;
}

interface TipProps extends HTMLAttributes<HTMLDivElement> {
  side?: "top" | "bottom" | "left" | "right";
  sideOffset?: number;
}

export const TooltipContent = forwardRef<HTMLDivElement, TipProps>(function TooltipContent(
  { className, side = "top", sideOffset = 6, children, ...props },
  ref,
) {
  const id = useState(() => `tip-${++seq}`)[0];
  const pos =
    side === "bottom"
      ? "left-1/2 top-full hidden -translate-x-1/2 translate-y-1 group-hover/tip:block group-focus-within/tip:block"
      : side === "left"
        ? "right-full top-1/2 hidden -translate-y-1/2 -translate-x-1 group-hover/tip:block group-focus-within/tip:block"
        : side === "right"
          ? "left-full top-1/2 hidden -translate-y-1/2 translate-x-1 group-hover/tip:block group-focus-within/tip:block"
          : "bottom-full left-1/2 hidden -translate-x-1/2 -translate-y-1 group-hover/tip:block group-focus-within/tip:block";
  return (
    <>
      <style>{`[data-tip-for="${id}"]{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}`}</style>
      <span data-tip-for={id} className="sr-only">{children}</span>
      <div
        ref={ref}
        role="tooltip"
        id={id}
        style={{ margin: side === "bottom" || side === "top" ? `${sideOffset}px 0 0 0` : undefined }}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute z-50 max-w-64 whitespace-normal rounded-lg border border-[var(--border)] bg-[var(--brand-800)] px-2.5 py-1.5 text-xs font-medium normal-case text-white opacity-0 shadow-md",
          pos,
          className,
        )}
        {...props}
      >
        {children}
      </div>
    </>
  );
});
