import { useEffect, useState } from 'react'

/** @typedef {Object} ColdchainPanel */

const API_KEY = import.meta.env.VITE_API_KEY || 'dev-admin-token'
const headers = () => ({ 'X-Api-Key': API_KEY })

export function useBatchList() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    fetch('/v1/batches', { headers: headers() })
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
    fetch('/v1/settings', { headers: headers() })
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
      headers: { ...headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify(value),
    })
    if (r.status === 403) throw new Error('403')
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    setSettings((s) => ({ ...s, [key]: value }))
  }

  return { settings, loading, error, saveSetting, refresh }
}

export function useWaste(batchId) {
  const [waste, setWaste] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  useEffect(() => {
    if (!batchId) { setWaste(null); setLoading(false); return }
    let alive = true
    setLoading(true); setError(null)
    fetch(`/v1/batches/${batchId}/waste`, { headers: headers() })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => { if (alive) { setWaste(j); setLoading(false) } })
      .catch((e) => { if (alive) { setWaste(null); setError(e.message); setLoading(false) } })
    return () => { alive = false }
  }, [batchId])
  return { waste, loading, error }
}

export function useSignals(batchId) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  useEffect(() => {
    if (!batchId) { setItems([]); setLoading(false); return }
    let alive = true
    setLoading(true); setError(null)
    fetch(`/v1/batches/${batchId}/signals`, { headers: headers() })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => { if (alive) { setItems(j.items || []); setLoading(false) } })
      .catch((e) => { if (alive) { setItems([]); setError(e.message); setLoading(false) } })
    return () => { alive = false }
  }, [batchId])
  return { items, loading, error }
}

// Menu-plan nyata (AC-4/AC-10/AC-11). Error -> needs_review + evidence [] (P4).
export function useMenuPlan(batchId, { horizon_days = 10, include_foodbank = false } = {}) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  useEffect(() => {
    if (!batchId) { setData(null); setLoading(false); setError(null); return }
    let alive = true
    setLoading(true); setError(null)
    fetch(`/v1/batches/${batchId}/menu-plan`, {
      method: 'POST',
      headers: { ...headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ horizon_days, include_foodbank }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => { if (alive) { setData(j); setLoading(false) } })
      .catch((e) => {
        if (!alive) return
        // AC-11: gagal -> needs_review + evidence kosong, bukan angka palsu.
        setData({ batch_id: batchId, options: [], confidence: 0, evidence: [], gate: 'needs_review',
                  model: 'plan-v1', prompt_version: 'menu-v1', akg_source: 'unverified',
                  open_questions: ['D4'], _fetchError: e.message })
        setError(e.message); setLoading(false)
      })
    return () => { alive = false }
  }, [batchId, horizon_days, include_foodbank])
  return { data, loading, error }
}

export async function followUpSignal(batchId, signalId, { oleh = 'owner', tindakan = '' } = {}) {
  const r = await fetch(`/v1/batches/${batchId}/signals/${signalId}/follow-up`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ oleh, tindakan }),
  })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

export async function confirmSignal(batchId, signalId, tindakan, { idempotency_key } = {}) {
  const h = { ...headers(), 'Content-Type': 'application/json' }
  if (idempotency_key) h['Idempotency-Key'] = idempotency_key
  const r = await fetch(`/v1/batches/${batchId}/signals/${signalId}/follow-up`, {
    method: 'POST',
    headers: h,
    body: JSON.stringify({ oleh: 'owner', tindakan }),
  })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

export async function redistribute(batchId, { jumlah_porsi, penerima, verifikasi_suhu, idempotency_key } = {}) {
  const h = { ...headers(), 'Content-Type': 'application/json' }
  if (idempotency_key) h['Idempotency-Key'] = idempotency_key
  const r = await fetch(`/v1/batches/${batchId}/redistribute`, {
    method: 'POST',
    headers: h,
    body: JSON.stringify({ jumlah_porsi, penerima, verifikasi_suhu }),
  })
  if (!r.ok) {
    let detail = `HTTP ${r.status}`
    try { const j = await r.json(); detail = j.detail || detail } catch {}
    throw new Error(detail)
  }
  return r.json()
}

export async function createIncident(batchId, { reported_by, symptoms, severity = 'critical' } = {}) {
  const r = await fetch(`/v1/batches/${batchId}/incidents`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ reported_by, symptoms, severity }),
  })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

export async function acknowledgeIncident(batchId, incidentId, { acked_by = 'owner' } = {}) {
  const r = await fetch(`/v1/batches/${batchId}/incidents/${incidentId}/ack`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ acked_by }),
  })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

// F07 NL-to-SQL (Norman 4cbdbaf; versi .ts sudah ada, App.tsx memuat api.js lewat Vite).
export async function askNl(question, batchId) {
  const r = await fetch('/v1/nl-to-sql', {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, batch_id: batchId }),
  })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

// AT-05 control-room cold-chain: hook panel + ack (kontrak test_controlroom_fe.py).
// Urutan baca = urutan server apa adanya (tanpa .sort lokal);
// polling refresh 15 detik adalah satu-satunya cara urutan berubah.
export function useColdchainPanel() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const refresh = () => {
    setLoading(true); setError(null)
    fetch('/v1/coldchain/panel', { headers: headers() })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((j) => { setData(j); setLoading(false) })
      .catch((e) => { setData(null); setError(e.message); setLoading(false) })
  }

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, 15000)
    return () => clearInterval(id)
  }, [])

  return { data, loading, error, refresh }
}

export async function ackColdchainIncident(incidentId, { acked_by = 'owner' } = {}) {
  const r = await fetch(`/v1/incidents/${incidentId}/ack`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ acked_by }),
  })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

// AT-12 Slice 3: observasi supplier (skor = observasi, bukan vonis).
export async function fetchSupplierObservation(supplierId, { harga_per_porsi, harga_pasar } = {}) {
  const qs = new URLSearchParams()
  if (harga_per_porsi) qs.set('harga_per_porsi', String(harga_per_porsi))
  if (harga_pasar) qs.set('harga_pasar', String(harga_pasar))
  const r = await fetch(`/v1/suppliers/${supplierId}/evals?${qs.toString()}`, { headers: headers() })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}
// Gap wiring per persona (owner-only; sekolah TIDAK dapat invoice/menu/rute/batch-create).
const jpost = async (path, body) => {
  const r = await fetch(path, { method: 'POST', headers: { ...headers(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}
const jget = async (path) => {
  const r = await fetch(path, { headers: headers() })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}
const jput = async (path, body) => {
  const r = await fetch(path, { method: 'PUT', headers: { ...headers(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}
export const createBatch = (body) => jpost('/v1/batches', body)
export const getBatch = (batchId) => jget(`/v1/batches/${batchId}`)
export const getTriage = (batchId) => jget(`/v1/triage/${batchId}`)
export const createWasteDecision = (batchId, body) => jpost(`/v1/batches/${batchId}/waste-decisions`, body)
export const listWasteDecisions = (batchId) => jget(`/v1/batches/${batchId}/waste-decisions`)
export const getWastePredictionAlias = (batchId) => jget(`/v1/batches/${batchId}/waste/prediction`)
export const payInvoice = (invoiceId) => jpost(`/v1/invoices/${invoiceId}/pay`, { invoice_id: invoiceId })
export const correctInvoice = (invoiceId, body) => jput(`/v1/invoices/${invoiceId}/koreksi`, body)
export const createMenuPlans = (body) => jpost('/v1/menu-plans', body)
export const getMenuPlan = (planId) => jget(`/v1/menu-plans/${planId}`)
export const exportMenuPlan = async (planId) => {
  const r = await fetch(`/v1/menu-plans/${planId}/export.csv`, { method: 'POST', headers: headers() })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.blob()
}
export const listSppg = () => jget('/v1/sppg')
export const createSppg = (body) => jpost('/v1/sppg', body)
export const getRoute = (sppgId) => jget(`/v1/routes/${sppgId}`)
export const putRoute = (sppgId, body) => jput(`/v1/routes/${sppgId}`, body)
export const optimizeRoute = (sppgId, body) => jpost(`/v1/routes/${sppgId}/optimize`, body)
export const putSchedule = (sppgId, tanggal, body) => jput(`/v1/schedules/${sppgId}/${tanggal}`, body)
export const addSupplierEval = (supplierId, body) => jpost(`/v1/suppliers/${supplierId}/evals`, body)
export const getWasteAggregation = ({ school_id, sppg_id } = {}) => {
  const qs = new URLSearchParams()
  if (school_id) qs.set('school_id', school_id)
  if (sppg_id) qs.set('sppg_id', sppg_id)
  return jget(`/v1/stats/waste-aggregation${qs.toString() ? `?${qs}` : ''}`)
}
export const getWasteAggregationChart = async (windowDays) => {
  const r = await fetch(`/v1/stats/waste-aggregation/chart${windowDays ? `?window=${windowDays}` : ''}`, { headers: headers() })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.blob()
}
export const listIncidentsGlobal = () => jget('/v1/incidents')
export const purgeLive = async () => {
  const r = await fetch('/v1/qc/live/purge', { method: 'POST', headers: { ...headers(), 'X-Role': 'owner' } })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}
export const putLocation = (kind, refId, body) => jput(`/v1/locations/${kind}/${refId}`, body)
export const getPanelO01 = (batchId) => jget(`/v1/panels/o01${batchId ? `?batch_id=${batchId}` : ''}`)
export const predictWaste = (history) => jpost('/v1/predictors/waste', { history })
// Dashboard Owner high-fidelity: audit per batch + agregat per sekolah (read-model SQL).
export function useBatchAudit(batchId) {
  const [rows, setRows] = useState([])
  const [chainOk, setChainOk] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  useEffect(() => {
    if (!batchId) { setRows([]); setChainOk(null); setLoading(false); return }
    let alive = true
    setLoading(true); setError(null)
    fetch(`/v1/batches/${batchId}/audit`, { headers: headers() })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => { if (alive) { setRows(j.rows || []); setChainOk(j.chain_ok ?? null); setLoading(false) } })
      .catch((e) => { if (alive) { setRows([]); setError(e.message); setLoading(false) } })
    return () => { alive = false }
  }, [batchId])
  return { rows, chainOk, loading, error }
}
export function useWasteAggregation() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  useEffect(() => {
    let alive = true
    fetch('/v1/stats/waste-aggregation?limit=100', { headers: headers() })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => { if (alive) { setItems(j.items || []); setLoading(false) } })
      .catch((e) => { if (alive) { setItems([]); setError(e.message); setLoading(false) } })
    return () => { alive = false }
  }, [])
  return { items, loading, error }
}
