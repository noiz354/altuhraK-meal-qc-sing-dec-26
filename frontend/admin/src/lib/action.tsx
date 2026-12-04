// Primitif umpan balik + status. Satu tempat supaya setiap aksi punya pesan
// yang muncul DI DEKAT tombolnya, berwarna status, dan tidak pernah memuntahkan
// kode backend mentah (lihat lib/pesan.ts).
import { useState } from "react";
import type { ReactNode } from "react";
import { CircleCheck, Info, TriangleAlert } from "lucide-react";
import { pesanError } from "./pesan";

export type ActionState =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "ok"; msg?: string }
  | { kind: "err"; msg: string; next?: string };

export function useAction() {
  const [state, setState] = useState<ActionState>({ kind: "idle" });

  async function run<T extends { error?: string } | void>(fn: () => Promise<T>, okMsg?: string): Promise<T | undefined> {
    setState({ kind: "busy" });
    try {
      const r = await fn();
      if (r && "error" in r && r.error) {
        const p = pesanError(r.error);
        setState({ kind: "err", msg: p.teks, next: p.aksi });
        return r;
      }
      setState({ kind: "ok", msg: okMsg });
      return r;
    } catch (e) {
      setState({ kind: "err", msg: "Permintaan gagal dijalankan.", next: String(e).slice(0, 140) });
      return undefined;
    }
  }

  return { state, run, setState, busy: state.kind === "busy" };
}

export function Feedback({ state }: { state: ActionState }) {
  if (state.kind === "idle") return null;
  if (state.kind === "busy") {
    return (
      <div className="feedback busy" role="status">
        <Info size={15} aria-hidden /> <span>Memproses…</span>
      </div>
    );
  }
  if (state.kind === "ok") {
    return (
      <div className="feedback ok" role="status">
        <CircleCheck size={15} aria-hidden /> <span>{state.msg ?? "Berhasil."}</span>
      </div>
    );
  }
  return (
    <div className="feedback err" role="alert">
      <TriangleAlert size={15} aria-hidden />
      <span>
        <strong>{state.msg}</strong>
        {state.next && <span className="next">{state.next}.</span>}
      </span>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

const TAG_TONE = { ok: "ok", warn: "warn", alert: "alert", queued: "queued", neutral: "queued" } as const;

export function Tag({ tone = "neutral", children }: { tone?: keyof typeof TAG_TONE; children: ReactNode }) {
  return (
    <span className={`tag ${TAG_TONE[tone]}`}>
      <span className="dots" aria-hidden>
        <i /> <i /> <i />
      </span>
      {children}
    </span>
  );
}

export function Kpi({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="card" style={{ marginBottom: 0, minWidth: 132, flex: "1 1 132px" }}>
      <div className="hint" style={{ margin: 0 }}>{label}</div>
      <div className="kpi-num">{value}</div>
      {hint && <div className="hint" style={{ margin: 0 }}>{hint}</div>}
    </div>
  );
}
