import { useEffect, useState } from "react";

const API_KEY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token";

type BatchList = { items?: Array<{ batch_id: string; school_id?: string; status?: string; porsi?: number }> };
type SettingsMap = Record<string, Record<string, number>>;

export function useBatchList(): { data: BatchList | null; loading: boolean; error: string | null } {
  const [data, setData] = useState<BatchList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/v1/batches", { headers: { "X-Api-Key": API_KEY } })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<BatchList>;
      })
      .then((j) => { if (alive) { setData(j); setLoading(false); } })
      .catch((e: Error) => { if (alive) { setError(e.message); setLoading(false); } });
    return () => { alive = false; };
  }, []);

  return { data, loading, error };
}

export function useSettings(): {
  settings: SettingsMap;
  loading: boolean;
  error: string | null;
  refresh: () => void;
  saveSetting: (key: string, value: Record<string, number>) => Promise<void>;
} {
  const [settings, setSettings] = useState<SettingsMap>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = () => {
    setLoading(true); setError(null);
    fetch("/v1/settings", { headers: { "X-Api-Key": API_KEY } })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<{ settings?: SettingsMap }>;
      })
      .then((j) => { setSettings(j.settings || {}); setLoading(false); })
      .catch((e: Error) => { setError(e.message); setLoading(false); });
  };

  useEffect(refresh, []);

  const saveSetting = async (key: string, value: Record<string, number>) => {
    const r = await fetch(`/v1/settings/${key}`, {
      method: "PUT",
      headers: { "X-Api-Key": API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(value),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    setSettings((s) => ({ ...s, [key]: value }));
  };

  return { settings, loading, error, saveSetting, refresh };
}

export function useWaste(batchId: string | null): { Q1?: number; Q2?: number; Q3?: number; Q4?: number } | null {
  const [waste, setWaste] = useState<{ Q1?: number; Q2?: number; Q3?: number; Q4?: number } | null>(null);
  useEffect(() => {
    if (!batchId) return;
    let alive = true;
    fetch(`/v1/batches/${batchId}/waste`, { headers: { "X-Api-Key": API_KEY } })
      .then((r) => (r.ok ? r.json() as Promise<{ Q1?: number; Q2?: number; Q3?: number; Q4?: number }> : null))
      .then((j) => { if (alive && j) setWaste(j); })
      .catch(() => {});
    return () => { alive = false; };
  }, [batchId]);
  return waste;
}
