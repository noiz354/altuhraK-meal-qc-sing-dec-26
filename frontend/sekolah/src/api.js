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

export const transition = (batchId, to, jumlah, idem) =>
  req('POST', `/v1/batches/${batchId}/transitions`, { to, jumlah: jumlah ?? null, idempotency_key: idem }, { 'Idempotency-Key': idem })

export const putWaste = (batchId, waste) =>
  req('PUT', `/v1/batches/${batchId}/waste`, waste)

export const getWaste = (batchId) =>
  req('GET', `/v1/batches/${batchId}/waste`)

export const listBatches = () =>
  req('GET', '/v1/batches')

export const createSchool = (nama, sppgId, kuota) =>
  req('POST', '/v1/schools', { nama, sppg_id: sppgId, kuota_porsi_per_hari: kuota })

export const createPantangan = (siswaRef, kategori) =>
  req('POST', '/v1/pantangan', { siswa_ref: siswaRef, kategori })

export const verifyOnboarding = (schoolId, slots) =>
  req('POST', '/v1/onboarding/schools', { school_id: schoolId, slots })

export const listSignals = (batchId) =>
  req('GET', `/v1/batches/${batchId}/signals`)

export const createSignal = (batchId, source, text) =>
  req('POST', `/v1/batches/${batchId}/signals`, { source, text })
