const API_KEY = import.meta.env.VITE_API_KEY || 'dev-admin-token'

export async function uploadPhoto(file, { idempotencyKey } = {}) {
  const fd = new FormData()
  fd.append('file', file)
  const headers = { 'X-Api-Key': API_KEY }
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
  const res = await fetch('/v1/qc/photos', { method: 'POST', headers, body: fd })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) return { error: body.detail || `HTTP ${res.status}` }
  return { result: body }
}

export async function uploadVoice(blob, sppgId) {
  const fd = new FormData()
  fd.append('audio', blob, blob.type?.includes('wav') ? 'log.wav' : 'log.ogg')
  fd.append('sppg_id', sppgId || 'SPPG-01')
  const res = await fetch('/v1/kitchen-logs/voice', {
    method: 'POST',
    headers: { 'X-Api-Key': API_KEY },
    body: fd,
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) return { error: body.error || body.detail || `HTTP ${res.status}` }
  return { result: body }
}

export async function requestTtsConfirm(text) {
  const res = await fetch('/v1/kitchen-logs/tts', {
    method: 'POST',
    headers: { 'X-Api-Key': API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  })
  if (!res.ok) return null
  return res.blob()
}

export async function uploadInvoice(file, idempotencyKey) {
  const fd = new FormData()
  fd.append('photo', file)
  const headers = { 'X-Api-Key': API_KEY }
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
  const res = await fetch('/v1/invoices', { method: 'POST', headers, body: fd })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) return { error: body.detail || `HTTP ${res.status}` }
  return { result: body }
}
