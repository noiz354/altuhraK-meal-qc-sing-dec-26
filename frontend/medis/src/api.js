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
export const listSignals = (batchId) => req('GET', `/v1/batches/${batchId}/signals`)
export const createIncident = (batchId, reportedBy, symptoms, severity) =>
  req('POST', `/v1/batches/${batchId}/incidents`, { reported_by: reportedBy, symptoms, severity })
export const ackIncident = (batchId, incidentId, ackedBy) =>
  req('POST', `/v1/batches/${batchId}/incidents/${incidentId}/ack`, { acked_by: ackedBy })
