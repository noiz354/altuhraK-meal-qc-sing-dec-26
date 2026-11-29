import { useEffect, useState } from 'react'
import { enqueue, listPending } from './db.js'
import {
  transition, putWaste, listBatches,
  createPantangan, verifyOnboarding, listSignals, createSignal,
} from './api.js'

const EMPTY_WASTE = { Q1: '', Q2: '', Q3: '', Q4: '' }

export default function App() {
  const [tab, setTab] = useState('terima') // terima|hitung|antrean|pantangan|onboard
  const [batchId, setBatchId] = useState('')
  const [batches, setBatches] = useState([])
  const [waste, setWaste] = useState(EMPTY_WASTE)
  const [jumlah, setJumlah] = useState('')
  const [status, setStatus] = useState('')
  const [spinner, setSpinner] = useState(false)
  const [queue, setQueue] = useState([])
  const [signals, setSignals] = useState([])

  // pantangan
  const [siswaRef, setSiswaRef] = useState('')
  const [kategori, setKategori] = useState('non-halal')

  // onboarding
  const [schoolId, setSchoolId] = useState('')
  const [slots, setSlots] = useState([false, false, false, false])
  const [verifyResult, setVerifyResult] = useState(null)

  useEffect(() => {
    listBatches().then(({ result }) => { if (result?.items) setBatches(result.items) }).catch(() => {})
    listPending().then(setQueue).catch(() => {})
  }, [])

  useEffect(() => {
    if (batchId) listSignals(batchId).then(({ result }) => result?.items && setSignals(result.items)).catch(() => {})
  }, [batchId])

  async function doTransition(to) {
    if (!batchId) { setStatus('Pilih batch dulu.'); return }
    setSpinner(true)
    const idem = crypto.randomUUID?.() || `idem-${Date.now()}`
    try {
      const { result, error } = await transition(batchId, to, jumlah ? Number(jumlah) : null, idem)
      if (error) throw new Error(error)
      setStatus(`Status: ${result.status} ✓`)
      await enqueue({ type: 'transition', batchId, to, idem }).catch(() => {})
    } catch (e) {
      setStatus(`Gagal: ${e.message} — antrean lokal.`)
      await enqueue({ type: 'transition', batchId, to, idem, error: e.message }).catch(() => {})
    } finally { setSpinner(false) }
  }

  async function doWaste() {
    if (!batchId) { setStatus('Pilih batch dulu.'); return }
    const payload = {}
    for (const [k, v] of Object.entries(waste)) if (v !== '') payload[k] = Number(v)
    if (!Object.keys(payload).length) { setStatus('Isi Q1–Q4 dulu.'); return }
    setSpinner(true)
    try {
      const { result, error } = await putWaste(batchId, payload)
      if (error) throw new Error(error)
      setStatus(`Sisa terisi ${result.kuadran_terisi}/4 kuadran ✓`)
      await enqueue({ type: 'waste', batchId, payload }).catch(() => {})
    } catch (e) { setStatus(`Gagal: ${e.message}`) }
    finally { setSpinner(false) }
  }

  async function doPantangan() {
    const idem = crypto.randomUUID?.() || `idem-${Date.now()}`
    const { error } = await createPantangan(siswaRef.toUpperCase(), kategori)
    if (error) { setStatus(`Gagal: ${error}`); return }
    setStatus(`Pantangan ${siswaRef} (${kategori}) tercatat.`)
    await enqueue({ type: 'pantangan', siswaRef, kategori, idem }).catch(() => {})
  }

  async function doVerify() {
    const { result, error } = await verifyOnboarding(schoolId, slots)
    if (error) { setStatus(`Gagal: ${error}`); return }
    setVerifyResult(result)
  }

  async function newSignal() {
    if (!batchId) return
    const text = prompt('Catat sinyal baru:') 
    if (!text) return
    const { error } = await createSignal(batchId, 'sekolah', text)
    if (error) { setStatus(`Gagal: ${error}`); return }
    listSignals(batchId).then(({ result }) => result?.items && setSignals(result.items))
  }

  return (
    <div className="phone">
      <div className="statusbar"><span>9:41</span><span>79</span></div>
      <div className="app-head">
        <div><strong>Link Sekolah</strong><br /><span className="hint">SDN 05 · tanpa install</span></div>
        <span className="chip">Antrean {queue.length}</span>
      </div>
      <nav style={{ display: 'flex', gap: 4, padding: '8px 16px', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
        {[['terima', 'Terima'], ['hitung', 'Hitung'], ['antrean', 'Antrean'], ['pantangan', 'Pantangan'], ['onboard', 'Onboard']].map(([id, label]) => (
          <button key={id} className="btn" style={{ minHeight: 40, background: tab === id ? 'var(--primary)' : 'var(--card)', color: tab === id ? 'var(--on-primary)' : 'var(--fg)' }} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
      <div className="phone-body">
        <label className="field">
          <span>Batch</span>
          <select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
            <option value="">— pilih batch —</option>
            {batches.map((b) => (
              <option key={b.batch_id} value={b.batch_id}>{b.batch_id} · {b.school_id} · {b.status}</option>
            ))}
          </select>
        </label>

        {tab === 'terima' && (
          <>
            <h1>Terima ompreng</h1>
            <p className="hint">SC01: terima → hitung → balikin.</p>
            <label className="field"><span>Jumlah diterima</span><input type="number" value={jumlah} onChange={(e) => setJumlah(e.target.value)} /></label>
            <button className="btn primary" onClick={() => doTransition('diterima')} disabled={spinner}>Terima (diterima)</button>
            <p><button className="btn warn" onClick={() => doTransition('dibalikin')} disabled={spinner}>Balikin</button></p>
          </>
        )}

        {tab === 'hitung' && (
          <>
            <h1>Hitung sisa Q1–Q4</h1>
            <p className="hint">SC02: sisa per kuadran (%) — per sekolah atau per siswa (sekolah remote/bagus).</p>
            <div className="qgrid">
              {Object.entries(waste).map(([k, v]) => (
                <label key={k} className="field"><span>{k} (%)</span><input type="number" min="0" max="100" value={v} onChange={(e) => setWaste({ ...waste, [k]: e.target.value })} /></label>
              ))}
            </div>
            <button className="btn primary" onClick={doWaste} disabled={spinner}>Simpan sisa</button>
          </>
        )}

        {tab === 'antrean' && (
          <>
            <h1>Antrean offline</h1>
            <div className="offline" role="status">
              <span>Sinyal lemah · <strong>{queue.length} bukti</strong> menunggu sinkron</span>
              <button className="btn" onClick={() => listPending().then(setQueue)}>Sinkron</button>
            </div>
            {signals.map((s) => (
              <article key={s.signal_id} className="signal">
                <span className="badge info">{s.source}</span>
                <p>{s.text}</p>
                <p className="hint">{s.created_at}</p>
              </article>
            ))}
            <button className="btn primary" onClick={newSignal}>Catat sinyal baru</button>
          </>
        )}

        {tab === 'pantangan' && (
          <>
            <h1>Pantangan siswa (SC05)</h1>
            <p className="hint">Pseudonim siswa (A–Z0–9, 4–6) + kategori. Tanpa nama asli (P4).</p>
            <label className="field"><span>Siswa ref</span><input type="text" placeholder="AB12" value={siswaRef} onChange={(e) => setSiswaRef(e.target.value)} /></label>
            <label className="field"><span>Kategori</span>
              <select value={kategori} onChange={(e) => setKategori(e.target.value)}>
                <option>non-halal</option><option>halal + vegan</option><option>alergi</option>
              </select>
            </label>
            <button className="btn primary" onClick={doPantangan}>Simpan pantangan</button>
          </>
        )}

        {tab === 'onboard' && (
          <>
            <h1>Onboarding sekolah (SC06)</h1>
            <label className="field"><span>School ID</span><input type="text" value={schoolId} onChange={(e) => setSchoolId(e.target.value)} /></label>
            {['Bangunan', 'Depan sekolah', 'Kantin', 'Operator MBG'].map((l, i) => (
              <label key={l} className="field"><input type="checkbox" checked={slots[i]} onChange={() => setSlots(slots.map((s, j) => (j === i ? !s : s)))} /> {l}</label>
            ))}
            <button className="btn primary" onClick={doVerify}>Verifikasi foto</button>
            {verifyResult && <p className="hint">{verifyResult.verified ? 'Terverifikasi ✓' : `Kurang: ${verifyResult.missing.join(', ')}`}</p>}
          </>
        )}

        {status && <p className="hint" role="status">{status}</p>}
        <p className="hint">Bukti masuk antrean; aman saat sinyal buruk.</p>
      </div>
    </div>
  )
}
