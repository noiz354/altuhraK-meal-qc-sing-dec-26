// medis api — runtime check: BatchList/Signal shapes dijaga Zod di App (safeParse), api mengembalikan result/error typed.
const API_KEY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token";

async function req(
  method: string,
  path: string,
  body?: unknown,
): Promise<{ result?: unknown; error?: string }> {
  const headers: Record<string, string> = { "X-Api-Key": API_KEY };
  let payload: string | undefined;
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(path, { method, headers, body: payload });
  const json = (await res.json().catch(() => ({}))) as { detail?: string; error?: string };
  if (!res.ok) return { error: json.detail || json.error || `HTTP ${res.status}` };
  return { result: json };
}

export const listBatches = () => req("GET", "/v1/batches");
export const listSchools = (q?: string) =>
  req("GET", `/v1/schools${q && q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
export const listSignals = (batchId: string) => req("GET", `/v1/batches/${batchId}/signals`);
export const createIncident = (batchId: string, reportedBy: string, symptoms: string[], severity: string) =>
  req("POST", `/v1/batches/${batchId}/incidents`, { reported_by: reportedBy, symptoms, severity });
export const ackIncident = (batchId: string, incidentId: string, ackedBy: string) =>
  req("POST", `/v1/batches/${batchId}/incidents/${incidentId}/ack`, { acked_by: ackedBy });
