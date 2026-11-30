import { useEffect, useState } from 'react'
import { enqueue, listPending } from './db.js'
import {
  transition, putWaste, listBatches,
  createPantangan, verifyOnboarding, listSignals, createSignal,
} from './api.js'
import { LangSwitch, t, locale } from './i18n.js'
import { AppFooter, Clock } from './shell.js'

const EMPTY_WASTE = { Q1: '', Q2: '', Q3: '', Q4: '' }
const STATUS_LABEL = { dikirim: 'Dikirim', diterima: 'Diterima', dihitung: 'Dihitung', dibalikkan: 'Ompreng kembali', tidak_diterima: 'Ditolak sekolah' }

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
    if (!batchId) { setStatus('Pilih kiriman dulu.'); return }
    setSpinner(true)
    const idem = crypto.randomUUID?.() || `idem-${Date.now()}`
    // Antrean offline (bug audit 2026-11-30): tulis antrean DULU sebelum fetch;
    // hapus setelah sukses; 409 (penolakan permanen) tidak diantrekan (poison pill).
    await enqueue({ type: 'transition', batchId, to, idem }).catch(() => {})
    try {
      const { result, error, status, offline } = await transition(batchId, to, jumlah ? Number(jumlah) : null, idem, 'sekolah')
      if (offline) {
        setStatus('Tidak tersambung. Disimpan di HP dan dikirim saat sinyal kembali.')
      } else if (error) {
        // 409 = status sudah berubah / custody. Tampilkan, jangan antre ulang.
        setStatus(`Ditolak sistem (${error}). Daftar mungkin sudah berubah.`)
      } else {
        setStatus(`Status: ${STATUS_LABEL[result.status] || result.status} ✓`)
      }
    } catch (e) {
      setStatus('Gagal mengirim. Disimpan di HP dan dikirim saat sinyal kembali.')
    } finally { setSpinner(false) }
  }

  async function doWaste() {
    if (!batchId) { setStatus('Pilih kiriman dulu.'); return }
    const payload = {}
    for (const [k, v] of Object.entries(waste)) if (v !== '') payload[k] = Number(v)
    if (!Object.keys(payload).length) { setStatus('Isi Q1-Q4 dulu.'); return }
    setSpinner(true)
    await enqueue({ type: 'waste', batchId, payload }).catch(() => {})
    try {
      const { result, error, offline } = await putWaste(batchId, payload)
      if (offline) { setStatus('Tidak tersambung. Sisa disimpan di HP dan dikirim nanti.'); return }
      if (error) throw new Error(error)
      const kuadran = `${result.kuadran_terisi}/4 kuadran`
      setStatus(result.status === 'dihitung'
        ? `Sisa terisi ${kuadran} ✓ · Status: Dihitung (siap dijemput)`
        : `Sisa terisi ${kuadran} ✓ · Status: Diterima (isi Q1-Q4 belum lengkap)`)
    } catch { setStatus('Gagal menyimpan. Coba lagi.') }
    finally { setSpinner(false) }
  }

  async function doPantangan() {
    const idem = crypto.randomUUID?.() || `idem-${Date.now()}`
    await enqueue({ type: 'pantangan', siswaRef, kategori, idem }).catch(() => {})
    const { error, offline } = await createPantangan(siswaRef.toUpperCase(), kategori)
    if (offline) { setStatus('Tidak tersambung. Pantangan disimpan di HP.'); return }
    if (error) { setStatus('Gagal menyimpan pantangan. Coba lagi.'); return }
    setStatus(`Pantangan ${siswaRef} (${kategori}) tercatat.`)
  }

  async function doVerify() {
    const { result, error } = await verifyOnboarding(schoolId, slots)
    if (error) { setStatus('Gagal memverifikasi. Coba lagi.'); return }
    setVerifyResult(result)
  }

  async function newSignal() {
    if (!batchId) return
    const text = prompt(t('Catat sinyal baru:'))
    if (!text) return
    const { error } = await createSignal(batchId, 'sekolah', text)
    if (error) { setStatus('Gagal mencatat sinyal. Coba lagi.'); return }
    listSignals(batchId).then(({ result }) => result?.items && setSignals(result.items))
  }

  return (
    <div className="phone">
      <div className="statusbar"><Clock compact /><span>79</span></div>
      <div className="app-head">
        <div><strong>Link Sekolah</strong><br /><span className="hint">SDN 05 · tanpa pasang aplikasi</span></div>
        <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span className="chip">Antrean {queue.length}</span><LangSwitch /></span>
      </div>
      <nav style={{ display: 'flex', gap: 4, padding: '8px 16px', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
        {[['terima', 'Terima'], ['hitung', 'Hitung'], ['antrean', 'Antrean'], ['pantangan', 'Pantangan'], ['onboard', 'Sekolah baru']].map(([id, label]) => (
          <button key={id} className="btn" style={{ minHeight: 48, background: tab === id ? 'var(--primary)' : 'var(--card)', color: tab === id ? 'var(--on-primary)' : 'var(--fg)' }} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
      <div className="phone-body">
        <label className="field">
          <span>Kiriman</span>
          <select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
            <option value="">Pilih kiriman</option>
            {batches.map((b) => (
              <option key={b.batch_id} value={b.batch_id}>{b.batch_id} · {b.school_id} · {STATUS_LABEL[b.status] || b.status}</option>
            ))}
          </select>
        </label>

        {tab === 'terima' && (
          <>
            <h1>Terima ompreng</h1>
            <p className="hint">Urutan: terima, hitung sisa, lalu kembalikan ompreng.</p>
            <label className="field"><span>Jumlah diterima</span><input type="number" value={jumlah} onChange={(e) => setJumlah(e.target.value)} /></label>
            <button className="btn primary" onClick={() => doTransition('diterima')} disabled={spinner}>Konfirmasi terima</button>
            <p><button className="btn warn" onClick={() => doTransition('dibalikkan')} disabled={spinner}>Kembalikan ompreng (setelah hitung sisa)</button></p>
            <p className="hint">Ompreng kembali dibuka setelah sisa Q1-Q4 tercatat lengkap (status Dihitung). Sopir menjemput dari situ.</p>
          </>
        )}

        {tab === 'hitung' && (
          <>
            <h1>Hitung sisa Q1-Q4</h1>
            <p className="hint">Isi sisa per kuadran dalam persen, untuk satu sekolah atau per siswa.</p>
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
            <h1>Antrean kirim</h1>
            <div className="offline" role="status">
              <span>Sinyal lemah · <strong>{queue.length} bukti</strong> menunggu dikirim</span>
              <button className="btn" onClick={() => listPending().then(setQueue)}>Kirim sekarang</button>
            </div>
            {signals.map((s) => (
              <article key={s.signal_id} className="signal">
                <span className="badge info">{s.source}</span>
                <p>{s.text}</p>
                <p className="hint">{new Date(s.created_at).toLocaleString(locale, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
              </article>
            ))}
            <button className="btn primary" onClick={newSignal}>Catat sinyal baru</button>
          </>
        )}

        {tab === 'pantangan' && (
          <>
            <h1>Pantangan siswa</h1>
            <p className="hint">Pakai kode siswa (4-6 huruf/angka) dan kategori. Tanpa nama asli, demi privasi.</p>
            <label className="field"><span>Kode siswa</span><input type="text" placeholder="AB12" value={siswaRef} onChange={(e) => setSiswaRef(e.target.value)} /></label>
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
            <h1>Verifikasi sekolah baru</h1>
            <label className="field"><span>Kode sekolah</span><input type="text" value={schoolId} onChange={(e) => setSchoolId(e.target.value)} /></label>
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
      <AppFooter />
    </div>
  )
}
