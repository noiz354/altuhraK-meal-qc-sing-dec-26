// admin api — runtime check: setiap respons dijaga Zod (BatchList/Audit/Provider), bukan any.
const API_KEY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token";

type ApiJson = { detail?: string; error?: string };

async function req(
  method: string,
  path: string,
  body?: unknown,
  extraHeaders: Record<string, string> = {},
): Promise<{ result?: unknown; error?: string }> {
  const headers: Record<string, string> = { ...extraHeaders, "X-Api-Key": API_KEY };
  let payload: string | undefined;
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(path, { method, headers, body: payload });
  const json = (await res.json().catch(() => ({}))) as ApiJson & Record<string, unknown>;
  if (!res.ok) return { error: json.detail || json.error || `HTTP ${res.status}` };
  return { result: json };
}

export const listBatches = () => req("GET", "/v1/batches");
export const listSchools = (q?: string) =>
  req("GET", `/v1/schools${q && q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
export const createSchool = (body: unknown) => req("POST", "/v1/schools", body);
export const createInspection = (schoolId: string, strata: string, checklist: string[]) =>
  req("POST", "/v1/inspection", { school_id: schoolId, strata, checklist });
export const getAudit = (batchId: string) => req("GET", `/v1/batches/${batchId}/audit`);
export const runEval = (rows: unknown[], prevMrr: number) =>
  req("POST", "/v1/platform/eval/ragas", { rows, prev_mrr: prevMrr });
export const listProviders = () => req("GET", "/v1/providers");
export const createProvider = (body: unknown) => req("POST", "/v1/providers", body);
export const updateProvider = (id: string, body: unknown) => req("PUT", `/v1/providers/${id}`, body);
export const deleteProvider = (id: string) => req("DELETE", `/v1/providers/${id}`);
export const setDefaultProvider = (id: string) => req("PUT", `/v1/providers/${id}/default`, {});
export const fetchProviderModels = (id: string) => req("POST", `/v1/providers/${id}/models`, {});
export const testProvider = (id: string) => req("POST", `/v1/providers/${id}/test`, {});
// Gap wiring per persona (admin = platform).
export const listJobs = (status?: string) => req("GET", `/v1/jobs${status ? `?status=${status}` : ""}`);
export const enqueueJob = (kind: string, payload: Record<string, unknown>, idem: string) =>
  req("POST", "/v1/jobs", { kind, payload, idempotency_key: idem }, { "Idempotency-Key": idem });
export const getJob = (id: string) => req("GET", `/v1/jobs/${id}`);
export const jobEventsUrl = (id: string) => `/v1/jobs/${id}/events`;
export const listOutbox = (status?: string) => req("GET", `/v1/outbox${status ? `?status=${status}` : ""}`);
export const getPlatformMetrics = () => req("GET", "/v1/platform/metrics");
export const invalidateCache = (feature?: string) => req("POST", "/v1/platform/cache/invalidate", { feature: feature ?? null });
export const classifyRouter = (question: string) => req("POST", "/v1/platform/router/classify", { question });
export const getTriage = (batchId: string) => req("GET", `/v1/triage/${batchId}`);
export const listSppg = () => req("GET", "/v1/sppg");
export const createSppg = (body: unknown) => req("POST", "/v1/sppg", body);
export const listLocations = (kind: string) => req("GET", `/v1/locations/${kind}`);
export const putLocation = (kind: string, refId: string, body: unknown) => req("PUT", `/v1/locations/${kind}/${refId}`, body);
export const askRag = (question: string, sppgId?: string) => req("POST", "/v1/copilot/ask", { question, sppg_id: sppgId });
export const ingestCopilot = (body: unknown) => req("POST", "/v1/copilot/ingest", body);
export const getPanelO01 = (batchId?: string) => req("GET", `/v1/panels/o01${batchId ? `?batch_id=${batchId}` : ""}`);
export const predictWaste = (history: unknown[]) => req("POST", "/v1/predictors/waste", { history });
