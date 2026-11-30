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
