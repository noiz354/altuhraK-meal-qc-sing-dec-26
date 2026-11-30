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
  if ((res.status >= 502 && res.status <= 504) || (res.status >= 500 && data === null)) return { offline: true }
  if (data === null && res.ok) return { result: {} }
  if (!res.ok) {
    const detail = data?.detail || data?.error || `HTTP ${res.status}`
    return { error: detail, status: res.status }
  }
  return { result: data }
}

export async function uploadPhoto(file, { idempotencyKey } = {}) {
  const fd = new FormData()
  fd.append('file', file)
  const headers = {}
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
  return req('POST', '/v1/qc/photos', { form: fd, headers })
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
