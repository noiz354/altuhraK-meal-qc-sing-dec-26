const API_KEY = import.meta.env.VITE_API_KEY || 'dev-admin-token'

// Hasil: { result } | { error, status } | { offline: true }. Lihat sopir/api.js.
async function req(method, path, { form, json, headers: extra = {} } = {}) {
  const headers = { 'X-Api-Key': API_KEY, ...extra }
  let body
  if (form) body = form
  if (json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json) }
  let res
  try {
    res = await fetch(path, { method, headers, body })
  } catch {
    return { offline: true }
  }
  const data = await res.json().catch(() => null)
  // Offline hanya bila TIDAK ada body: proxy/dev-server yang gagal, bukan aplikasi.
  // 5xx ber-detail (mis. vision_gagal) adalah keadaan layanan, bukan sinyal jelek.
  // Kalau dipetakan jadi "offline", kru menunggu sinyal yang tidak pernah datang.
  if (res.status >= 502 && res.status <= 504 && data === null) return { offline: true }
  if (data === null && res.ok) return { result: {} }
  if (!res.ok) {
    const detail = data?.detail || data?.error || `HTTP ${res.status}`
    return { error: detail, status: res.status }
  }
  return { result: data }
}

export async function uploadPhoto(file, { idempotencyKey, batchId } = {}) {
  const fd = new FormData()
  fd.append('file', file)
  if (batchId) fd.append('batch_id', batchId)
  const headers = {}
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
  return req('POST', '/v1/qc/photos', { form: fd, headers })
}

export async function listBatches() {
  return req('GET', '/v1/batches')
}

export async function uploadVoice(blob, sppgId, idem) {
  const fd = new FormData()
  fd.append('audio', blob, blob.type?.includes('wav') ? 'log.wav' : 'log.ogg')
  fd.append('sppg_id', sppgId || 'SPPG-01')
  const headers = {}
  if (idem) headers['Idempotency-Key'] = idem
  return req('POST', '/v1/kitchen-logs/voice', { form: fd, headers })
}

export async function requestTtsConfirm(logId) {
  const res = await fetch('/v1/kitchen-logs/tts', {
    method: 'POST',
    headers: { 'X-Api-Key': API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(logId ? { log_id: logId } : {}),
  })
  const data = await res.json().catch(() => null)
  if (!data) return null
  // {teks_konfirmasi, pesan, audio_base64} : skema base64 JSON AT-04
  return data
}

export async function uploadInvoice(file, idempotencyKey) {
  const fd = new FormData()
  fd.append('photo', file)
  const headers = {}
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
  return req('POST', '/v1/invoices', { form: fd, headers })
}
// Gap wiring per persona (dapur): video klip, kamera, suhu coldchain, zona, AKG baca.
const reqJson = (method, path, body) => req(method, path, { json: body })
export const uploadVideo = async (file, sppgId) => {
  const fd = new FormData(); fd.append('video', file); fd.append('sppg_id', sppgId)
  return req('POST', '/v1/qc/videos', { form: fd })
}
export const getVideoResult = (id) => reqJson('GET', `/v1/qc/videos/${id}`)
export const getVideoDigest = (id) => reqJson('GET', `/v1/qc/videos/${id}/digest`)
export const classifyPlate = (file) => {
  const fd = new FormData(); fd.append('file', file)
  return req('POST', '/v1/qc/photos/classify-plate', { form: fd })
}
export const createCamera = (body) => reqJson('POST', '/v1/cameras', body)
export const listCameras = () => reqJson('GET', '/v1/cameras')
export const listCameraAlerts = (cameraId) => reqJson('GET', `/v1/cameras/${cameraId}/alerts`)
export const ingestCameraAlert = (cameraId, body) => reqJson('POST', `/v1/cameras/${cameraId}/alert`, body)
export const listLiveAlerts = (cameraId) => reqJson('GET', `/v1/qc/live/alerts${cameraId ? `?camera_id=${cameraId}` : ''}`)
// Suhu manual dari HP (bukan sensor): /v1/webhooks/coldchain wajib HMAC sehingga
// mustahil dipanggil browser. Endpoint ini `_authed` dan menandai sumber "manual".
export const sendColdchain = (body) => reqJson('POST', '/v1/kitchen-logs/temperature', body)
export const listZones = (batchId) => reqJson('GET', `/v1/qc/zones${batchId ? `?batch_id=${batchId}` : ''}`)
export const listAkg = () => reqJson('GET', '/v1/nutrition/akg')
export const listLocations = (kind) => reqJson('GET', `/v1/locations/${kind}`)
