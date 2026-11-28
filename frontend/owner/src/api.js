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

export function useSettings() {
  const [settings, setSettings] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const refresh = () => {
    setLoading(true); setError(null)
    fetch('/v1/settings', { headers: { 'X-Api-Key': API_KEY } })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((j) => { setSettings(j.settings || {}); setLoading(false) })
      .catch((e) => { setError(e.message); setLoading(false) })
  }

  useEffect(refresh, [])

  const saveSetting = async (key, value) => {
    const r = await fetch(`/v1/settings/${key}`, {
      method: 'PUT',
      headers: { 'X-Api-Key': API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(value),
    })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    setSettings((s) => ({ ...s, [key]: value }))
  }

  return { settings, loading, error, saveSetting, refresh }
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
