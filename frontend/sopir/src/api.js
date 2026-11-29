const API_KEY = import.meta.env.VITE_API_KEY || 'dev-admin-token'

async function req(method, path, body, extraHeaders = {}) {
  const headers = { 'X-Api-Key': API_KEY, ...extraHeaders }
  let payload = undefined
  if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body) }
  const res = await fetch(path, { method, headers, body: payload })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) return { error: json.detail || `HTTP ${res.status}` }
  return { result: json }
}

export const listBatches = () => req('GET', '/v1/batches')
export const transition = (batchId, to, idem) =>
  req('POST', `/v1/batches/${batchId}/transitions`, { to, jumlah: null, idempotency_key: idem }, { 'Idempotency-Key': idem })
export const getBatch = (batchId) => req('GET', `/v1/batches/${batchId}`)
