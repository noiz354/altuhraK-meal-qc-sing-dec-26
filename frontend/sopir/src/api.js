const API_KEY = import.meta.env.VITE_API_KEY || 'dev-admin-token'

// Hasil: { result } | { error, status } | { offline: true }.
// offline = permintaan tidak sampai ke server (masuk antrean), beda dengan ditolak server.
async function req(method, path, { json, form, headers: extra = {} } = {}) {
  const headers = { 'X-Api-Key': API_KEY, ...extra }
  let body
  if (json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json) }
  if (form) body = form
  let res
  try {
    res = await fetch(path, { method, headers, body })
  } catch {
    return { offline: true }
  }
  const data = await res.json().catch(() => null)
  // 502-504, atau 5xx tanpa JSON (mis. proxy gagal menghubungi API): server tak terjangkau → antrean.
  if ((res.status >= 502 && res.status <= 504) || (res.status >= 500 && data === null)) return { offline: true }
  if (data === null && res.ok) return { result: {} }
  if (!res.ok) {
    const d = data?.detail
    const detail = typeof d === 'string' ? d : d?.error || d?.code || `HTTP ${res.status}`
    return { error: detail, status: res.status }
  }
  return { result: data }
}

export const listBatches = () => req('GET', '/v1/batches')
// Rencana rute usulan sistem (404 = dispatcher belum menghitung rute)
export const getRoutePlan = (sppgId, tanggal, mode) =>
  req('GET', `/v1/routes/${encodeURIComponent(sppgId)}/plan?tanggal=${encodeURIComponent(tanggal)}&mode=${mode}`)
export const getBatch = (batchId) => req('GET', `/v1/batches/${batchId}`)

// actor 'sopir': custody PR #11: server menolak sopir menandai "diterima" (hanya sekolah).
export const transition = (batchId, to, idem, jumlah = null) =>
  req('POST', `/v1/batches/${batchId}/transitions`, {
    json: { to, jumlah, idempotency_key: idem, actor: 'sopir' },
    headers: { 'Idempotency-Key': idem },
  })

// Laporan sopir ke owner (tiba, suhu, alasan tolak, kendala jalan) sebagai sinyal lapangan.
export const createSignal = (batchId, text, urgency = 'medium') =>
  req('POST', `/v1/batches/${batchId}/signals`, { json: { source: 'sopir', text, urgency } })

// Jadwal mingguan SPPG (F15): menu + porsi per tanggal.
export const listSchedules = (sppgId, from, to) =>
  req('GET', `/v1/schedules/${encodeURIComponent(sppgId)}?date_from=${from}&date_to=${to}`)

// Gap wiring per persona (sopir): titik lokasi jemput (baca).
export const listLocations = (kind) => req('GET', `/v1/locations/${kind}`)

export function uploadEvidence(batchId, kind, blob, idem) {
  const form = new FormData()
  form.append('kind', kind)
  form.append('file', blob, blob.name || `${kind}.jpg`)
  return req('POST', `/v1/batches/${batchId}/evidence`, { form, headers: { 'Idempotency-Key': idem } })
}
