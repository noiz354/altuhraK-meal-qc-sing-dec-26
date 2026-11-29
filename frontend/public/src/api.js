const API_KEY = import.meta.env.VITE_API_KEY || 'dev-admin-token'

export async function listBatches() {
  const res = await fetch('/v1/batches', { headers: { 'X-Api-Key': API_KEY } })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) return { error: body.detail || `HTTP ${res.status}` }
  return { result: body }
}

export async function createSignal(batchId, source, text) {
  const res = await fetch(`/v1/batches/${batchId}/signals`, {
    method: 'POST',
    headers: { 'X-Api-Key': API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ source, text }),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) return { error: body.detail || `HTTP ${res.status}` }
  return { result: body }
}
