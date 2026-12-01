import { useEffect, useState } from "react";

const API_KEY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token";
const headers = () => ({ "X-Api-Key": API_KEY });

export interface WasteCard {
  kuadran: "Q1" | "Q2" | "Q3" | "Q4";
  sisa_pct: number | null;
  status: "tercatat" | "belum_dicatat" | "sinyal";
  label: string;
  bukti: string[];
  confidence: number | null;
  alasan_confidence_null?: string;
  needs_review: boolean;
  alasan_review?: string | null;
  verifikasi: string;
}

export interface WastePanel {
  batch_id: string;
  cards: WasteCard[];
  status: string;
  sumber_data: string;
  sumber_input: string;
}

export interface WastePrediction {
  batch_id: string;
  prediksi: Record<string, { p10: number; p50: number; p90: number }> | null;
  alasan_prediksi_null?: string;
  model_id?: string;
  metode?: string;
  label?: string;
  sumber_data: string;
}

export interface WasteTrendPoint {
  tanggal: string;
  q1: number | null;
  q2: number | null;
  q3: number | null;
  q4: number | null;
  n: number;
  sumber_data: string;
}

export function useWastePanel(batchId: string | null): {
  panel: WastePanel | null;
  loading: boolean;
  error: string | null;
} {
  const [panel, setPanel] = useState<WastePanel | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!batchId) {
      setPanel(null);
      setLoading(false);
      setError(null);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(null);
    fetch(`/v1/batches/${batchId}/waste-panel`, { headers: headers() })
      .then((r) => (r.ok ? (r.json() as Promise<WastePanel>) : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => {
        if (alive) {
          setPanel(j);
          setLoading(false);
        }
      })
      .catch((e: Error) => {
        if (alive) {
          setPanel(null);
          setError(e.message);
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [batchId]);
  return { panel, loading, error };
}

export function useWastePrediction(batchId: string | null): {
  pred: WastePrediction | null;
  loading: boolean;
  error: string | null;
  disabled: boolean;
} {
  const [pred, setPred] = useState<WastePrediction | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [disabled, setDisabled] = useState(false);
  useEffect(() => {
    if (!batchId) {
      setPred(null);
      setLoading(false);
      setError(null);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(null);
    setDisabled(false);
    fetch(`/v1/batches/${batchId}/waste-prediction`, { headers: headers() })
      .then(async (r) => {
        if (r.status === 404) {
          if (alive) {
            setDisabled(true);
            setLoading(false);
          }
          throw new Error("404");
        }
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<WastePrediction>;
      })
      .then((j) => {
        if (alive) {
          setPred(j);
          setLoading(false);
        }
      })
      .catch((e: Error) => {
        if (alive && e.message !== "404") {
          setError(e.message);
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [batchId]);
  return { pred, loading, error, disabled };
}

export function useWasteTrend(windowDays: number = 7): {
  points: WasteTrendPoint[];
  loading: boolean;
  error: string | null;
} {
  const [points, setPoints] = useState<WasteTrendPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    fetch(`/v1/stats/waste-trend?window=${windowDays}`, { headers: headers() })
      .then((r) => (r.ok ? (r.json() as Promise<{ points: WasteTrendPoint[] }>) : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => {
        if (alive) {
          setPoints(j.points || []);
          setLoading(false);
        }
      })
      .catch((e: Error) => {
        if (alive) {
          setPoints([]);
          setError(e.message);
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [windowDays]);
  return { points, loading, error };
}
