const API_KEY = import.meta.env.VITE_API_KEY || 'dev-admin-token'

// Hasil: { result } | { error, status } | { offline: true }.
// offline = tidak sampai ke server (antre); status=409 = ditolak permanen (buang).
async function req(method, path, body, extraHeaders = {}) {
  const headers = { 'X-Api-Key': API_KEY, ...extraHeaders }
  let payload = undefined
  if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body) }
  let res
  try {
    res = await fetch(path, { method, headers, body: payload })
  } catch {
    return { offline: true }
  }
  const json = await res.json().catch(() => ({}))
  if (res.status >= 500 && json && !json.detail) return { offline: true }
  if (!res.ok) return { error: json.detail || `HTTP ${res.status}`, status: res.status }
  return { result: json }
}

export const transition = (batchId, to, jumlah, idem, actor = 'sekolah') =>
  req('POST', `/v1/batches/${batchId}/transitions`, { to, jumlah: jumlah ?? null, idempotency_key: idem, actor }, { 'Idempotency-Key': idem })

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

export const createSignal = (batchId, source, text, urgency = 'medium') =>
  req('POST', `/v1/batches/${batchId}/signals`, { source, text, urgency })

export const askCopilot = (question, sppgId) =>
  req('POST', '/v1/copilot/ask', { question, sppg_id: sppgId })
// Gap wiring per persona (sekolah): baca saja milik sekolah. Sekolah TIDAK dapat invoice/menu/rute/batch.
export const getBatch = (batchId) =>
  req('GET', `/v1/batches/${batchId}`)
export const listSiswaAlerts = (siswaId, schoolId) =>
  req('GET', `/v1/siswa/alerts?siswa_id=${encodeURIComponent(siswaId)}${schoolId ? `&school_id=${encodeURIComponent(schoolId)}` : ''}`)
