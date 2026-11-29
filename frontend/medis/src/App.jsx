import { useEffect, useState } from 'react'
import { listBatches, listSignals, createIncident, ackIncident } from './api.js'

export default function App() {
  const [batches, setBatches] = useState([])
  const [batchId, setBatchId] = useState('')
  const [signals, setSignals] = useState([])
  const [reportedBy, setReportedBy] = useState('')
  const [symptoms, setSymptoms] = useState('')
  const [severity, setSeverity] = useState('CRITICAL')
  const [status, setStatus] = useState('')
  const [spinner, setSpinner] = useState(false)
  const [incident, setIncident] = useState(null)

  useEffect(() => {
    listBatches().then(({ result }) => { if (result?.items) setBatches(result.items) }).catch(() => {})
  }, [])

  useEffect(() => {
    if (batchId) listSignals(batchId).then(({ result }) => result?.items && setSignals(result.items)).catch(() => {})
  }, [batchId])

  async function openIncident() {
    if (!batchId || !reportedBy.trim() || !symptoms.trim()) { setStatus('Isi batch, pelapor, gejala.'); return }
    setSpinner(true)
    const { result, error } = await createIncident(batchId, reportedBy, symptoms.split(',').map((s) => s.trim()), severity)
    setSpinner(false)
    if (error) { setStatus(`Gagal: ${error}`); return }
    setIncident(result)
    setStatus(`Insiden dibuka: ${result.incident_id || result.id}`)
  }

  async function ack() {
    if (!incident) return
    const { error } = await ackIncident(batchId, incident.incident_id || incident.id, reportedBy)
    if (error) { setStatus(`Gagal: ${error}`); return }
    setStatus('ACK tercatat.')
  }

  return (
    <>
      <header><strong>Meal QC — Medis</strong><span className="hint">Portal medis · seed (tanpa data pasien nyata)</span></header>
      <main>
        <h1>Daftar insiden</h1>

        <section className="card">
          <h2>Sinyal batch terpilih</h2>
          <label className="field"><span>Batch</span>
            <select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">— pilih —</option>
              {batches.map((b) => <option key={b.batch_id} value={b.batch_id}>{b.batch_id} · {b.school_id}</option>)}
            </select>
          </label>
          <table>
            <thead><tr><th>Sumber</th><th>Teks</th><th>Urgensi</th><th>Waktu</th></tr></thead>
            <tbody>
              {signals.map((s) => (
                <tr key={s.signal_id}><td>{s.source}</td><td>{s.text}</td><td>{s.urgency}</td><td>{s.created_at}</td></tr>
              ))}
            </tbody>
          </table>
          {!signals.length && <p className="hint">Belum ada sinyal.</p>}
        </section>

        <section className="card">
          <h2>Detail insiden + ACK</h2>
          <label className="field"><span>Pelapor</span><input type="text" value={reportedBy} onChange={(e) => setReportedBy(e.target.value)} placeholder="RSUD ..." /></label>
          <label className="field"><span>Gejala (koma)</span><input type="text" value={symptoms} onChange={(e) => setSymptoms(e.target.value)} placeholder="mual, diare" /></label>
          <label className="field"><span>Severity</span>
            <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
              <option>CRITICAL</option><option>WARN</option><option>INFO</option>
            </select>
          </label>
          <button className="btn primary" onClick={openIncident} disabled={spinner}>Buka insiden</button>
          {incident && <button className="btn" onClick={ack}>ACK tindak lanjut</button>}
        </section>

        {status && <p className="hint" role="status">{status}</p>}
        <p className="hint">Seed di MVP: data simulasi, tanpa PII siswa (P4).</p>
      </main>
    </>
  )
}
