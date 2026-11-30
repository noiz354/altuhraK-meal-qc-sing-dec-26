// Ported & adapted from vanshit useDashboard.ts — pola saja.
// Adaptasi Meal QC: fetch ke FastAPI /v1/cameras + /v1/cameras/{id}/alerts (CCTV-04),
// bukan /cameras Bun; token dari localStorage "mealqc.apiKey" (X-Api-Key existing).
// Tanpa websocket terpisah: polling 10 dtk (SSE existing di dapur live tab tetap).
// Fail-open: error → ErrorState, bukan crash (ADR 0001).

import { useEffect, useState } from "react";
import type { Alert, Camera, RealtimeState } from "./types";

const apiKey = () => localStorage.getItem("mealqc.apiKey") ?? "";

async function get<T>(path: string): Promise<T> {
  const r = await fetch(`${window.location.origin}${path}`, {
    headers: apiKey() ? { "X-Api-Key": apiKey() } : {},
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data as { detail?: string }).detail ?? `Request failed (${r.status})`);
  return data as T;
}

export function useCctvDashboard(pollMs = 10_000) {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [realtimeState, setRealtimeState] = useState<RealtimeState>("connecting");

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const [cam, al] = await Promise.all([
          get<{ cameras: Camera[] }>("/v1/cameras"),
          get<{ alerts: Alert[] }>("/v1/cameras/alerts"),
        ]);
        if (!alive) return;
        setCameras(cam.cameras ?? []);
        setAlerts(al.alerts ?? []);
        setError(null);
        setRealtimeState("connected");
      } catch (e) {
        if (!alive) return;
        setError(e instanceof Error ? e.message : "Gagal memuat dashboard CCTV");
        setRealtimeState("disconnected");
      }
    };
    void load();
    const t = setInterval(load, pollMs);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [pollMs]);

  const alertsByCamera: Record<string, Alert[]> = {};
  for (const a of alerts) (alertsByCamera[a.cameraId] ??= []).push(a);
  return { cameras, alerts, alertsByCamera, error, realtimeState };
}
