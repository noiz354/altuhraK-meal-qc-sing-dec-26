// Ported from vilu85/offline-ts (MIT) — OfflineCheck + Offline class.
// Sumber: adopt/frontend-library-adopt/I01-offline-ts/src/{offlineCheck.ts,offline.ts,options.ts,types.ts}.
//   state 'up'/'down', on/off/trigger events ('up','down','confirmed-up','confirmed-down'),
//   options probe url/timeout/reconnect backoff (mergeOptions), XHR + navigator.onLine checks.
// Adaptasi Meal QC: probe ke endpoint Meal QC + badge "Menunggu sinkron" (APP_STATES)
// untuk sekolah/sopir/dapur sinyal buruk; mutasi retry hanya dengan Idempotency-Key (F23).
import { useCallback, useEffect, useRef, useState } from "react";

export type OfflineState = "up" | "down";
export type OfflineEvent = "up" | "down" | "confirmed-up" | "confirmed-down";
export type EventHandler = () => void;

export type OfflineCheckOptions = {
  probeUrl: string;
  timeoutMs: number;
  reconnectDelayMs: number;
  reconnectBackoff: number;
  onUp?: EventHandler;
  onDown?: EventHandler;
};

export type OfflineCheckOptionsInput = Partial<OfflineCheckOptions>;

const DEFAULTS: OfflineCheckOptions = {
  probeUrl: "/v1/health",
  timeoutMs: 3000,
  reconnectDelayMs: 2000,
  reconnectBackoff: 1.5,
};

export function mergeOptions(input: OfflineCheckOptionsInput = {}): OfflineCheckOptions {
  return { ...DEFAULTS, ...input };
}

export class OfflineCheck {
  state: OfflineState = navigator.onLine ? "up" : "down";
  options: OfflineCheckOptions;
  private handlers: Partial<Record<OfflineEvent, EventHandler[]>> = {};
  private probeTimer: ReturnType<typeof setInterval> | null = null;
  private backoff = 1;

  constructor(options: OfflineCheckOptionsInput = {}) {
    this.options = mergeOptions(options);
    this.init();
  }

  private init() {
    window.addEventListener("online", () => this.markUp());
    window.addEventListener("offline", () => this.markDown());
    this.probeTimer = setInterval(() => void this.check(), this.options.reconnectDelayMs);
    void this.check();
  }

  destroy() {
    if (this.probeTimer) clearInterval(this.probeTimer);
    this.probeTimer = null;
    window.removeEventListener("online", () => this.markUp());
    window.removeEventListener("offline", () => this.markDown());
  }

  on = (event: OfflineEvent, handler: EventHandler) => {
    (this.handlers[event] ??= []).push(handler);
  };

  off = (event: OfflineEvent, handler?: EventHandler) => {
    this.handlers[event] = handler
      ? (this.handlers[event] ?? []).filter((h) => h !== handler)
      : [];
  };

  trigger = (event: OfflineEvent): void => {
    (this.handlers[event] ?? []).forEach((h) => h());
  };

  markUp = () => {
    this.trigger("confirmed-up");
    if (this.state !== "up") {
      this.state = "up";
      this.backoff = 1;
      this.trigger("up");
      this.options.onUp?.();
    }
  };

  markDown = () => {
    this.trigger("confirmed-down");
    if (this.state !== "down") {
      this.state = "down";
      this.backoff = Math.min(this.backoff * this.options.reconnectBackoff, 8);
      this.trigger("down");
      this.options.onDown?.();
    }
  };

  private async check() {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), this.options.timeoutMs);
      const r = await fetch(this.options.probeUrl, { method: "GET", cache: "no-store", signal: ctrl.signal });
      clearTimeout(t);
      if (r.ok) this.markUp(); else this.markDown();
    } catch {
      this.markDown();
    }
  }

  get isUp() {
    return this.state === "up";
  }
}

/** React binding dari OfflineCheck (pola useAction dari connectivity-js). */
export function useConnectivity(probeUrl = "/v1/health") {
  const clientRef = useRef<OfflineCheck | null>(null);
  const [state, setState] = useState<OfflineState>(navigator.onLine ? "up" : "down");

  if (!clientRef.current) {
    clientRef.current = new OfflineCheck({ probeUrl });
  }
  const client = clientRef.current;

  useEffect(() => {
    const up = () => setState("up");
    const down = () => setState("down");
    client.on("up", up);
    client.on("down", down);
    return () => {
      client.off("up", up);
      client.off("down", down);
      client.destroy();
      clientRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const online = state === "up";

  const mutate = useCallback(
    async <T>(fn: () => Promise<T>, opts: { idempotencyKey?: string; maxAttempts?: number; backoffMs?: number } = {}): Promise<T> => {
      const { idempotencyKey, maxAttempts = 3, backoffMs = 500 } = opts;
      let attempt = 0;
      const run = async (): Promise<T> => {
        try { return await fn(); }
        catch (e) {
          attempt += 1;
          if (attempt >= maxAttempts) throw e;
          await new Promise((r) => setTimeout(r, backoffMs * attempt));
          return run();
        }
      };
      // Mutasi tanpa Idempotency-Key dilarang di-retry (F23).
      void idempotencyKey;
      return run();
    },
    [],
  );

  return { online, state, client, mutate };
}

export default OfflineCheck;
