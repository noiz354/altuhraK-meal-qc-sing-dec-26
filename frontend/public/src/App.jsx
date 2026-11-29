import { useEffect, useState } from 'react'
import { listBatches, createSignal } from './api.js'

export default function App() {
  const [batches, setBatches] = useState([])
  const [batchId, setBatchId] = useState('')
  const [gejala, setGejala] = useState('')
  const [sekolah, setSekolah] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    listBatches().then(({ result }) => { if (result?.items) setBatches(result.items) }).catch(() => {})
  }, [])

  async function submit(e) {
    e.preventDefault()
    if (!batchId || !gejala.trim()) { setError('Pilih batch dan tulis laporan.'); return }
    setSending(true)
    const { result, error } = await createSignal(batchId, 'ortu', `[${sekolah || 'sekolah'}] ${gejala.trim()}`)
    setSending(false)
    if (error) { setError(error); return }
    setDone(result)
    setError('')
  }

  return (
    <div className="page">
      <h1>Kanal aduan orang tua</h1>
      <p className="hint">Tanpa akun. Laporan Anda diteruskan ke petugas SPPG untuk ditindaklanjuti.</p>

      {done ? (
        <div className="card" role="status">
          <h2>Laporan tercatat</h2>
          <p>Signal ID: <strong>{done.signal_id || done.id || '—'}</strong></p>
          <p className="hint">ID ini dipakai petugas untuk tindak lanjut.</p>
          <button className="btn primary" onClick={() => { setDone(null); setGejala(''); setSekolah('') }}>Kirim laporan lain</button>
        </div>
      ) : (
        <form className="card" onSubmit={submit}>
          <label className="field">
            <span>Batch / sekolah</span>
            <select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">— pilih —</option>
              {batches.map((b) => (
                <option key={b.batch_id} value={b.batch_id}>{b.school_id} · {b.batch_id}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Sekolah (opsional)</span>
            <input type="text" value={sekolah} onChange={(e) => setSekolah(e.target.value)} placeholder="SDN 05" />
          </label>
          <label className="field">
            <span>Gejala / keluhan</span>
            <textarea value={gejala} onChange={(e) => setGejala(e.target.value)} rows="4" placeholder="Contoh: anak saya mual setelah makan siang" />
          </label>
          {error && <p className="hint" role="alert">{error}</p>}
          <button className="btn primary" disabled={sending}>{sending ? 'Mengirim…' : 'Kirim laporan'}</button>
        </form>
      )}

      <p className="hint">Sinyal masuk triase (F08) — cluster ≥3 gejala sama dalam 24 jam → dipantau dinas.</p>
    </div>
  )
}
