const API_KEY = import.meta.env.VITE_API_KEY || 'dev-admin-token'
export { API_KEY }

// Hasil: { result } | { error, status } | { offline: true }.
// offline = tidak sampai ke server (antre); status=409 = ditolak permanen (buang).
// body = JSON; opts {form, headers} = pola ConfirmSheet sopir (FormData foto).
async function req(method, path, body, opts) {
  const o = (opts && typeof opts === "object" && ("form" in opts || "headers" in opts))
    ? opts
    : { headers: (opts || {}) }
  const { form, headers: extra = {} } = o
  const headers = { 'X-Api-Key': API_KEY, ...extra }
  let payload = undefined
  if (form) { payload = form; delete headers['Content-Type'] }
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body) }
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

export const listSchools = (q, sppgId) => {
  const p = new URLSearchParams()
  if (q && q.trim()) p.set('q', q.trim())
  if (sppgId) p.set('sppg_id', sppgId)
  const qs = p.toString()
  return req('GET', `/v1/schools${qs ? `?${qs}` : ''}`)
}

export const getSchool = (schoolId) =>
  req('GET', `/v1/schools/${encodeURIComponent(schoolId)}`)

export const createSchool = (nama, sppgId, kuota) =>
  req('POST', '/v1/schools', { nama, sppg_id: sppgId, kuota_porsi_per_hari: kuota })

export const listBahan = (q) => {
  const qs = q && q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''
  return req('GET', `/v1/bahan${qs}`)
}

export const priceBenchmark = (bahanKode) =>
  req('GET', `/v1/prices/benchmark?bahan_kode=${encodeURIComponent(bahanKode)}`)

export const createPriceCheck = (body, idem) =>
  req('POST', '/v1/price-checks', body, { headers: { 'Idempotency-Key': idem } })

export const createDeviceLink = (schoolId) =>
  req('POST', '/v1/devices/link', { school_id: schoolId })

export const redeemDeviceLink = (code) =>
  req('GET', `/v1/devices/link/${encodeURIComponent(code)}`)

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

// Bukti foto QC sekolah (pola ConfirmSheet sopir): POST FormData ke
// /v1/batches/{id}/evidence (kind=photo). Offline = antre sebagai Blob.
export const uploadEvidence = (batchId, kind, blob, idem) => {
  const form = new FormData()
  form.append('kind', kind)
  form.append('file', blob, blob.name || `${kind}.jpg`)
  return req('POST', `/v1/batches/${batchId}/evidence`, undefined,
    { form, headers: { 'Idempotency-Key': idem } })
}
