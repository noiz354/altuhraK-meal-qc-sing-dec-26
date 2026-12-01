// useVisionVerdict: ambil verdict satu foto dari GET /v1/vision/verdict/{record_id} (D01, endpoint baru).
// Tanpa polling — endpoint langsung mengembalikan baris qc_records.
import { useCallback, useEffect, useState } from "react";
import { VerdictSchema, type Verdict } from "@shared/schemas";

const API_KEY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token";

export interface VerdictState {
  loading: boolean;
  verdict: Verdict | null;
  error: string | null;
}

export function useVisionVerdict(recordId: string | null) {
  const [state, setState] = useState<VerdictState>({ loading: false, verdict: null, error: null });

  const fetchVerdict = useCallback(async (id: string) => {
    setState({ loading: true, verdict: null, error: null });
    try {
      const res = await fetch(`/v1/vision/verdict/${encodeURIComponent(id)}`, {
        headers: { "X-Api-Key": API_KEY },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.json()) as unknown;
      const parsed = VerdictSchema.safeParse(body);
      if (!parsed.success) throw new Error("bentuk verdict tidak terbaca");
      setState({ loading: false, verdict: parsed.data, error: null });
    } catch (e) {
      setState({ loading: false, verdict: null, error: (e as Error).message });
    }
  }, []);

  useEffect(() => {
    if (recordId) void fetchVerdict(recordId);
  }, [recordId, fetchVerdict]);

  return { ...state, refresh: recordId ? () => void fetchVerdict(recordId) : () => {} };
}
