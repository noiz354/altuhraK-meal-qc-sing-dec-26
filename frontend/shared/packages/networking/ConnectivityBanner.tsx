// Ported from minseong0324/connectivity-js (MIT) — <Connectivity> + useAction.
// Sumber: adopt/frontend-library-adopt/I02-connectivity-js/packages/core/src/connectivity-client.ts
//   (ConnectivityClient singleton, start(), gracePeriodMs, registerAction/execute, subscribe),
//   packages/react/src/use-action.ts (useAction: observer + useSyncExternalStore + onEnqueued),
//   packages/react/src/connectivity.tsx (<Connectivity> declarative).
// Adaptasi Meal QC: banner offline untuk sekolah/sopir/dapur; gracePeriodMs 2000 cegah flicker;
// mutasi retry hanya dengan Idempotency-Key (F23); token --warn/--fail (00-MASTER.md).

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

export type ConnectivityState = "online" | "offline" | "unknown";

export class ConnectivityClient {
  private listeners = new Set<(s: ConnectivityState) => void>();
  private state: ConnectivityState = "unknown";
  private graceTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private probeUrl = "/v1/health", private gracePeriodMs = 2000) {}

  subscribe(fn: (s: ConnectivityState) => void): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => { this.listeners.delete(fn); };
  }

  start() {
    const emit = (s: ConnectivityState) => {
      if (s === "offline") {
        if (this.graceTimer) return;
        this.graceTimer = setTimeout(() => {
          this.state = "offline";
          this.listeners.forEach((fn) => fn(this.state));
          this.graceTimer = null;
        }, this.gracePeriodMs);
      } else {
        if (this.graceTimer) { clearTimeout(this.graceTimer); this.graceTimer = null; }
        this.state = s;
        this.listeners.forEach((fn) => fn(s));
      }
    };
    window.addEventListener("online", () => emit("online"));
    window.addEventListener("offline", () => emit("offline"));
    void fetch(this.probeUrl, { method: "GET", cache: "no-store" })
      .then((r) => emit(r.ok ? "online" : "offline"))
      .catch(() => emit("offline"));
  }

  getState() {
    return this.state;
  }
}

let singleton: ConnectivityClient | null = null;
export function getConnectivityClient(probeUrl = "/v1/health") {
  singleton ??= new ConnectivityClient(probeUrl, 2000);
  return singleton;
}

export function useConnectivity() {
  const [state, setState] = useState<ConnectivityState>("unknown");
  useEffect(() => {
    const client = getConnectivityClient();
    client.start();
    return client.subscribe(setState);
  }, []);
  return state;
}

type ActionCallbacks = {
  onSuccess?: (r: unknown) => void;
  onEnqueued?: (jobId: string) => void;
  onError?: (e: unknown) => void;
};

export function useAction<TInput, TResult>(
  fn: (input: TInput) => Promise<TResult>,
  callbacks?: ActionCallbacks,
) {
  const [pendingCount, setPendingCount] = useState(0);
  const [lastError, setLastError] = useState<unknown>(undefined);
  const queueRef = useRef<Array<() => Promise<unknown>>>([]);
  const online = useConnectivity() === "online";

  const execute = useCallback(
    async (input: TInput): Promise<TResult> => {
      if (!online) {
        const id = crypto.randomUUID();
        queueRef.current.push(async () => fn(input));
        setPendingCount(queueRef.current.length);
        callbacks?.onEnqueued?.(id);
        return undefined as unknown as TResult;
      }
      try {
        const result = await fn(input);
        callbacks?.onSuccess?.(result);
        return result;
      } catch (e) {
        setLastError(e);
        callbacks?.onError?.(e);
        throw e;
      }
    },
    [fn, online, callbacks],
  );

  useEffect(() => {
    if (!online || queueRef.current.length === 0) return;
    const jobs = queueRef.current.splice(0);
    void Promise.allSettled(jobs.map((j) => j())).then(() => setPendingCount(0));
  }, [online]);

  return { execute, pendingCount, lastError };
}

export function Connectivity({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const state = useConnectivity();
  if (state === "offline") return <>{fallback ?? "Menunggu sinkron"}</>;
  return <>{children}</>;
}

export function ConnectivityBanner({ online, delayMs = 2000, children }: { online: boolean; delayMs?: number; children?: ReactNode }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (online) { setShow(false); return; }
    const t = setTimeout(() => setShow(true), delayMs);
    return () => clearTimeout(t);
  }, [online, delayMs]);
  if (!show) return null;
  // Adaptasi BARANGAY ConnectionBanner: teks eksplisit agar pengguna tahu pengiriman
  // hanya dihitung terkirim setelah konfirmasi server, bukan saat taps.
  return (
    <div style={{ background: "var(--warn-bg, #FEF3C7)", color: "var(--warn-fg, #B45309)", padding: 8 }} role="status">
      {children ?? "Anda offline. Anda bisa melihat data tersimpan, tetapi pengiriman baru dihitung terkirim setelah server mengonfirmasi."}
    </div>
  );
}
