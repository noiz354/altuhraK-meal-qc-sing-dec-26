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
