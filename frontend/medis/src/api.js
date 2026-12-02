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
export const listSignals = (batchId) => req('GET', `/v1/batches/${batchId}/signals`)
export const createIncident = (batchId, reportedBy, symptoms, severity) =>
  req('POST', `/v1/batches/${batchId}/incidents`, { reported_by: reportedBy, symptoms, severity })
export const ackIncident = (batchId, incidentId, ackedBy) =>
  req('POST', `/v1/batches/${batchId}/incidents/${incidentId}/ack`, { acked_by: ackedBy })
// Gap wiring per persona (medis = pantau insiden + siswa + gizi).
export const listIncidents = (kelompok) => req('GET', `/v1/incidents${kelompok ? `?kelompok=${kelompok}` : ''}`)
export const ackIncidentGlobal = (incidentId, ackedBy) =>
  req('POST', `/v1/incidents/${incidentId}/ack`, { acked_by: ackedBy })
export const listSiswaAlerts = (siswaId, schoolId) =>
  req('GET', `/v1/siswa/alerts?siswa_id=${encodeURIComponent(siswaId)}${schoolId ? `&school_id=${encodeURIComponent(schoolId)}` : ''}`)
export const broadcastSiswaAlert = (body) => req('POST', '/v1/siswa/alerts/broadcast', body)
export const syncSiswa = (body) => req('POST', '/v1/siswa/sync', body)
export const getSiswaSyncStatus = (idem) => req('GET', `/v1/siswa/sync-status?idempotency_key=${encodeURIComponent(idem)}`)
export const estimateNutritionPhoto = async (file) => {
  const fd = new FormData(); fd.append('file', file)
  const res = await fetch('/v1/nutrition/estimate-photo', { method: 'POST', headers: { 'X-Api-Key': API_KEY }, body: fd })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) return { error: json.detail || `HTTP ${res.status}` }
  return { result: json }
}
export const listAkg = () => req('GET', '/v1/nutrition/akg')
