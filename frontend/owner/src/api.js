import { useEffect, useState } from 'react'

const API_KEY = import.meta.env.VITE_API_KEY || 'dev-admin-token'

export function useBatchList() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    fetch('/v1/batches', { headers: { 'X-Api-Key': API_KEY } })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((j) => { if (alive) { setData(j); setLoading(false) } })
      .catch((e) => { if (alive) { setError(e.message); setLoading(false) } })
    return () => { alive = false }
  }, [])

  return { data, loading, error }
}

export function useWaste(batchId) {
  const [waste, setWaste] = useState(null)
  useEffect(() => {
    if (!batchId) return
    let alive = true
    fetch(`/v1/batches/${batchId}/waste`, { headers: { 'X-Api-Key': API_KEY } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (alive) setWaste(j) })
      .catch(() => {})
    return () => { alive = false }
  }, [batchId])
  return waste
}
