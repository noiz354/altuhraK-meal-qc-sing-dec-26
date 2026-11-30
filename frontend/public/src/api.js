const API_KEY = import.meta.env.VITE_API_KEY || 'dev-admin-token'

// Hasil: { result } | { error, status } | { offline: true } (tidak sampai ke server).
async function req(path, init = {}) {
  let res
  try {
    res = await fetch(path, { ...init, headers: { 'X-Api-Key': API_KEY, ...(init.headers || {}) } })
  } catch {
    return { offline: true }
  }
  const body = await res.json().catch(() => ({}))
  if (res.status >= 502 && res.status <= 504) return { offline: true }
  if (!res.ok) return { error: body.detail || `HTTP ${res.status}`, status: res.status }
  return { result: body }
}

export const listBatches = () => req('/v1/batches')

export const createSignal = (batchId, source, text) =>
  req(`/v1/batches/${batchId}/signals`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source, text }),
  })
