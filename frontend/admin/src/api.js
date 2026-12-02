const API_KEY = import.meta.env.VITE_API_KEY || 'dev-admin-token'

async function req(method, path, body) {
  const headers = { 'X-Api-Key': API_KEY }
  let payload = undefined
  if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body) }
  const res = await fetch(path, { method, headers, body: payload })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) return { error: json.detail || `HTTP ${res.status}` }
  return { result: json }
}

export const listBatches = () => req('GET', '/v1/batches')
export const listSchools = (q) => req('GET', `/v1/schools${q && q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`)
export const createInspection = (schoolId, strata, checklist) =>
  req('POST', '/v1/inspection', { school_id: schoolId, strata, checklist })
export const getAudit = (batchId) => req('GET', `/v1/batches/${batchId}/audit`)
export const runEval = (rows, prevMrr) =>
  req('POST', '/v1/platform/eval/ragas', { rows, prev_mrr: prevMrr })
export const listProviders = () => req('GET', '/v1/providers')
export const createProvider = (body) => req('POST', '/v1/providers', body)
export const updateProvider = (id, body) => req('PUT', `/v1/providers/${id}`, body)
export const deleteProvider = (id) => req('DELETE', `/v1/providers/${id}`)
export const setDefaultProvider = (id) => req('PUT', `/v1/providers/${id}/default`, {})
export const fetchProviderModels = (id) => req('POST', `/v1/providers/${id}/models`, {})
export const testProvider = (id) => req('POST', `/v1/providers/${id}/test`, {})
// Gap wiring per persona (admin = platform).
export const listJobs = (status) => req('GET', `/v1/jobs${status ? `?status=${status}` : ''}`)
export const enqueueJob = (kind, payload, idem) =>
  req('POST', '/v1/jobs', { kind, payload, idempotency_key: idem })
export const getJob = (id) => req('GET', `/v1/jobs/${id}`)
export const jobEventsUrl = (id) => `/v1/jobs/${id}/events`
export const listOutbox = (status) => req('GET', `/v1/outbox${status ? `?status=${status}` : ''}`)
export const getPlatformMetrics = () => req('GET', '/v1/platform/metrics')
export const invalidateCache = (feature) => req('POST', '/v1/platform/cache/invalidate', { feature: feature ?? null })
export const classifyRouter = (question) => req('POST', '/v1/platform/router/classify', { question })
export const getTriage = (batchId) => req('GET', `/v1/triage/${batchId}`)
export const listSppg = () => req('GET', '/v1/sppg')
export const createSppg = (body) => req('POST', '/v1/sppg', body)
export const listLocations = (kind) => req('GET', `/v1/locations/${kind}`)
export const putLocation = (kind, refId, body) => req('PUT', `/v1/locations/${kind}/${refId}`, body)
export const askRag = (question, sppgId) => req('POST', '/v1/rag/ask', { question, sppg_id: sppgId })
export const ingestCopilot = (body) => req('POST', '/v1/copilot/ingest', body)
export const getPanelO01 = (batchId) => req('GET', `/v1/panels/o01${batchId ? `?batch_id=${batchId}` : ''}`)
export const predictWaste = (history) => req('POST', '/v1/predictors/waste', { history })
