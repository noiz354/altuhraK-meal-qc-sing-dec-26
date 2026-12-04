// Shared Toast — viewport global + toast(type, msg). Pakai .toast-qc (design-tokens).
// shadcn: toast mengikuti base project (di sini tanpa lib toast; compose notch sendiri).
// a11y: role="status" per toast, alert tidak auto-dismiss (JS yang mengatur, DESIGN §5.3).
// Pola 10 — antre 1 per 1: hanya 1 toast tampil; sisanya antre FIFO (maks 3).
// Auto-dismiss 4,5 dtk kecuali alert; masuk via slide-up Tailwind; reduced-motion dimatikan.
import { useEffect, useState } from "react";
import { cn } from "./utils";

export type ToastKind = "ok" | "warn" | "alert";
type ToastItem = { id: number; kind: ToastKind; msg: string };

let emit: ((t: Omit<ToastItem, "id">) => void) | null = null;
let seq = 0;

export function toast(kind: ToastKind, msg: string) {
  emit?.({ kind, msg: String(msg) });
}

export function ToastViewport() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    emit = (t) => {
      const id = ++seq;
      setItems((s) => [...s.slice(-2), { ...t, id }]);
      if (t.kind !== "alert") setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 4500);
    };
    return () => { emit = null; };
  }, []);
  const [current, ...queued] = items;
  if (!current) return null;
  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2"
    >
      <div
        key={current.id}
        role={current.kind === "alert" ? "alert" : "status"}
        className={cn(
          "toast-qc motion-safe:animate-[sheet-up_.22s_cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none",
          current.kind === "alert" && "alert",
        )}
      >
        <strong>
          {current.kind === "alert" ? "Perlu tindakan" : current.kind === "warn" ? "Perhatian" : "Berhasil"}
          {queued.length > 0 ? ` · +${queued.length} antre` : ""}
        </strong>
        <p className="mt-1">{current.msg}</p>
      </div>
    </div>
  );
}
