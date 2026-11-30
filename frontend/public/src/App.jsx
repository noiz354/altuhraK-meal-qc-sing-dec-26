import { useEffect, useState } from 'react'
import { listBatches, createSignal } from './api.js'

export default function App() {
  const [batches, setBatches] = useState([])
  const [batchId, setBatchId] = useState('')
  const [gejala, setGejala] = useState('')
  const [sekolah, setSekolah] = useState('')
  const [tanggal, setTanggal] = useState('')
  const [qrManual, setQrManual] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    listBatches().then(({ result }) => { if (result?.items) setBatches(result.items) }).catch(() => {})
  }, [])

  // QR aduan (audit 2026-11-30): orang tua tidak tahu batch_id. Dari QR di kotak
  // ompreng / papan pengumuman sekolah, salin kode batch (format hex 32 char atau
  // id apa adanya) ke kolom ini; bila cocok dengan daftar, batch terisi otomatis.
  function applyQr() {
    const code = qrManual.trim()
    if (!code) return
    const hit = batches.find((b) => b.batch_id === code || b.batch_id.endsWith(code) || code.includes(b.batch_id))
    if (hit) {
      setBatchId(hit.batch_id)
      setSekolah(hit.school_id || '')
      setTanggal(hit.tanggal || '')
      setError('')
    } else {
      setError('Kode tidak cocok dengan kiriman hari ini. Periksa lagi atau pilih manual di bawah.')
    }
  }

  // Saring batch berdasarkan sekolah + tanggal bila keduanya diisi (kurangi salah pilih).
  const visibleBatches = batches.filter((b) => {
    if (sekolah.trim() && b.school_id !== sekolah.trim()) return false
    if (tanggal && b.tanggal !== tanggal) return false
    return true
  })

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
            <span>Kode QR di kotak ompreng / papan pengumuman (opsional)</span>
            <input type="text" value={qrManual} onChange={(e) => setQrManual(e.target.value)}
                   onBlur={applyQr} placeholder="Tempel kode batch dari QR" autoComplete="off" />
            <span className="hint">Bila cocok dengan kiriman hari ini, batch terisi otomatis.</span>
          </label>
          <label className="field">
            <span>Sekolah</span>
            <input type="text" value={sekolah} onChange={(e) => setSekolah(e.target.value)} placeholder="SDN 05" />
          </label>
          <label className="field">
            <span>Tanggal makan</span>
            <input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          </label>
          <label className="field">
            <span>Batch / sekolah{tanggal ? ` · ${tanggal}` : ''}</span>
            <select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">— pilih —</option>
              {visibleBatches.map((b) => (
                <option key={b.batch_id} value={b.batch_id}>{b.school_id} · {b.tanggal} · {b.batch_id}</option>
              ))}
            </select>
            {sekolah.trim() && !visibleBatches.length ? <span className="hint">Tidak ada kiriman untuk sekolah dan tanggal ini. Longgarkan filter.</span> : null}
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
