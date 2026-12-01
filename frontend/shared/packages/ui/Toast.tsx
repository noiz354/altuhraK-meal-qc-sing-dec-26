// Shared Toast — viewport global + toast(type, msg). Pakai .toast-qc (design-tokens).
// shadcn: toast mengikuti base project (di sini tanpa lib toast; compose notch sendiri).
// a11y: role="status" per toast, alert tidak auto-dismiss (JS yang mengatur, DESIGN §5.3).
import { useEffect, useState } from "react";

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
      setItems((s) => [...s.slice(-3), { ...t, id }]);
      if (t.kind !== "alert") setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 4500);
    };
    return () => { emit = null; };
  }, []);
  return (
    <div aria-live="polite" style={{ position: "fixed", right: 16, bottom: 16, zIndex: 60, display: "flex", flexDirection: "column", gap: 8 }}>
      {items.map((t) => (
        <div key={t.id} role="status" className={`toast-qc${t.kind === "alert" ? " alert" : ""}`}>
          <strong>{t.kind === "alert" ? "Perlu tindakan" : t.kind === "warn" ? "Perhatian" : "Berhasil"}</strong>
          <p style={{ margin: "4px 0 0" }}>{t.msg}</p>
        </div>
      ))}
    </div>
  );
}
