import { useEffect, useState } from 'react'
import { listBatches, createInspection, getAudit, runEval } from './api.js'
import Providers from './Providers.jsx'

export default function App() {
  const [batches, setBatches] = useState([])
  const [batchId, setBatchId] = useState('')
  const [audit, setAudit] = useState(null)
  const [schoolId, setSchoolId] = useState('')
  const [strata, setStrata] = useState('menengah')
  const [checklist, setChecklist] = useState('')
  const [evalResult, setEvalResult] = useState(null)
  const [status, setStatus] = useState('')
  const [spinner, setSpinner] = useState(false)

  useEffect(() => {
    listBatches().then(({ result }) => { if (result?.items) setBatches(result.items) }).catch(() => {})
  }, [])

  async function doInspection() {
    const items = checklist.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 8)
    setSpinner(true)
    const { result, error } = await createInspection(schoolId, strata, items)
    setSpinner(false)
    if (error) { setStatus(`Gagal: ${error}`); return }
    setStatus(`Inspeksi tercatat: ${result.inspection_id || result.id || 'ok'}`)
  }

  async function doAudit() {
    if (!batchId) { setStatus('Pilih batch dulu.'); return }
    const { result, error } = await getAudit(batchId)
    if (error) { setStatus(`Gagal: ${error}`); return }
    setAudit(result)
  }

  async function doEval() {
    const rows = [
      { expected: ['a', 'b'], retrieved: ['x', 'a', 'b'], claims: [true, true] },
      { expected: ['c'], retrieved: ['x', 'y'], claims: [false] },
    ]
    const { result, error } = await runEval(rows, 0.8)
    if (error) { setStatus(`Gagal: ${error}`); return }
    setEvalResult(result)
  }

  return (
    <>
      <header><strong>Meal QC — Admin</strong><span className="hint">A01 Sidak · A02 Jejak audit</span></header>
      <main>
        <h1>Verifikasi & sidak</h1>

        <section className="card">
          <h2>A01 — Sidak</h2>
          <label className="field"><span>School ID</span><input type="text" value={schoolId} onChange={(e) => setSchoolId(e.target.value)} placeholder="SDN-05" /></label>
          <label className="field"><span>Strata</span>
            <select value={strata} onChange={(e) => setStrata(e.target.value)}>
              <option>terlalu_bagus</option><option>menengah</option><option>terlalu_jelek</option>
            </select>
          </label>
          <label className="field"><span>Checklist (koma, maks 8)</span><input type="text" value={checklist} onChange={(e) => setChecklist(e.target.value)} /></label>
          <button className="btn primary" onClick={doInspection} disabled={spinner}>Catat sidak</button>
        </section>

        <section className="card">
          <h2>A02 — Jejak audit hash-chain</h2>
          <label className="field"><span>Batch</span>
            <select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">— pilih —</option>
              {batches.map((b) => <option key={b.batch_id} value={b.batch_id}>{b.batch_id} · {b.school_id}</option>)}
            </select>
          </label>
          <button className="btn primary" onClick={doAudit}>Verifikasi rantai</button>
          {audit && (
            <>
              <p>Chain: <strong>{audit.chain_ok ? '✓ utuh' : '✗ rusaak'}</strong> · {audit.rows?.length || 0} baris</p>
              <table>
                <thead><tr><th>Seq</th><th>Record</th><th>Event</th><th>Row hash</th><th>Waktu</th></tr></thead>
                <tbody>
                  {audit.rows?.slice(0, 20).map((r, i) => (
                    <tr key={i}><td>{r.seq ?? i + 1}</td><td>{r.record_id?.slice(0, 8)}</td><td>{r.event}</td><td>{r.row_hash?.slice(0, 12)}…</td><td>{r.created_at}</td></tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>

        <section className="card">
          <h2>Eval F10 (Phoenix)</h2>
          <button className="btn primary" onClick={doEval}>Jalankan eval</button>
          {evalResult && (
            <p className="mono">recall@5 {evalResult.recall_at5?.toFixed(2)} · MRR {evalResult.mrr?.toFixed(2)} · faithfulness {evalResult.faithfulness?.toFixed(2)} · gate {evalResult.release_gate}</p>
          )}
        </section>

        <Providers />

        {status && <p className="hint" role="status">{status}</p>}
      </main>
    </>
  )
}
