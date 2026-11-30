const API_KEY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token";

export async function listBatches(): Promise<{ result?: unknown; error?: string }> {
  const res = await fetch("/v1/batches", { headers: { "X-Api-Key": API_KEY } });
  const body = (await res.json().catch(() => ({}))) as { detail?: string };
  if (!res.ok) return { error: body.detail || `HTTP ${res.status}` };
  return { result: body };
}

export async function createSignal(batchId: string, source: string, text: string): Promise<{ result?: unknown; error?: string }> {
  const res = await fetch(`/v1/batches/${batchId}/signals`, {
    method: "POST",
    headers: { "X-Api-Key": API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ source, text }),
  });
  const body = (await res.json().catch(() => ({}))) as { detail?: string };
  if (!res.ok) return { error: body.detail || `HTTP ${res.status}` };
  return { result: body };
}
