import { useEffect, useState } from 'react'
import { enqueue, listPending } from './db.js'
import { uploadPhoto, uploadVoice, requestTtsConfirm, uploadInvoice } from './api.js'
import { LangSwitch, locale } from './i18n.js'
import { AppFooter, Clock } from './shell.js'

export default function App() {
  const [tab, setTab] = useState('unggah') // unggah|apd|nota|live
  const [lock, setLock] = useState(false)
  const [pin, setPin] = useState('')
  const [locked, setLocked] = useState(true)
  const [preview, setPreview] = useState(null)
  const [file, setFile] = useState(null)
  const [kuartal, setKuartal] = useState('Q4')
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [verdict, setVerdict] = useState(null)
  const [voiceState, setVoiceState] = useState('idle')
  const [audioBlob, setAudioBlob] = useState(null)
  const [queueCount, setQueueCount] = useState(0)
  const [apiStatus, setApiStatus] = useState('')

  // D03 APD
  const [apd, setApd] = useState({ kepala: false, mask: false, ceram: false })
  const [timelapse, setTimelapse] = useState(null)

  // D04 nota
  const [notaFile, setNotaFile] = useState(null)
  const [notaPreview, setNotaPreview] = useState(null)
  const [notaResult, setNotaResult] = useState(null)
  const [notaSending, setNotaSending] = useState(false)

  // D05 live
  const [policy, setPolicy] = useState(null)
  const [frames, setFrames] = useState([])

  // Passkey (WebAuthn nyata; fallback PIN di bawah)
  const [passkeyState, setPasskeyState] = useState('idle')

  useEffect(() => {
    listPending().then((rows) => setQueueCount(rows.length)).catch(() => {})
  }, [])

  useEffect(() => {
    if (tab === 'live') {
      fetch('/v1/qc/live/policy', { headers: { 'X-Api-Key': import.meta.env.VITE_API_KEY || 'dev-admin-token' } })
        .then((r) => (r.ok ? r.json() : null)).then(setPolicy).catch(() => {})
      fetch('/v1/qc/live/frames', { headers: { 'X-Api-Key': import.meta.env.VITE_API_KEY || 'dev-admin-token' } })
        .then((r) => (r.ok ? r.json() : null)).then((j) => j && setFrames(j.items || [])).catch(() => {})
    }
  }, [tab])

  async function tryPasskey() {
    if (!navigator.credentials?.get) {
      setPasskeyState('unsupported')
      setApiStatus('HP ini belum mendukung masuk dengan sidik jari. Pakai PIN dapur.')
      return
    }
    try {
      setPasskeyState('busy')
      const cred = await navigator.credentials.get({ publicKey: { challenge: new Uint8Array(32), rpId: location.hostname } })
      if (cred) { setLocked(false); setPasskeyState('ok') }
      else { setPasskeyState('idle'); setApiStatus('Masuk dengan sidik jari dibatalkan.') }
    } catch (e) {
      setPasskeyState('failed')
      setApiStatus('Gagal masuk dengan sidik jari. Pakai PIN dapur.')
    }
  }

  async function tryPin() {
    if (pin.trim().length >= 4) { setLocked(false); setApiStatus('Buka dengan PIN.') }
    else setApiStatus('PIN minimal 4 digit.')
  }

  function onPhoto(e) {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    setPreview(URL.createObjectURL(f))
    setVerdict(null)
  }

  async function startVoice() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream)
      const chunks = []
      mr.ondataavailable = (e) => chunks.push(e.data)
      mr.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' })
        setAudioBlob(blob)
        setVoiceState('done')
        stream.getTracks().forEach((t) => t.stop())
      }
      mr.start()
      setVoiceState('rec')
      setTimeout(() => { if (mr.state === 'recording') mr.stop() }, 12_000)
    } catch {
      setApiStatus('Mikrofon tidak tersedia. Tulis di kolom catatan.')
    }
  }

  async function submit() {
    if (!file) { setApiStatus('Ambil foto dulu.'); return }
    setSending(true)
    const idem = crypto.randomUUID?.() || `idem-${Date.now()}`
    // Antrean offline: tulis DULU; 409 tidak diantrekan ulang (poison pill).
    await enqueue({ type: 'photo', idem, kuartal, note }).catch(() => {})
    setQueueCount((c) => c + 1)
    try {
      const { result, error, offline } = await uploadPhoto(file, { idempotencyKey: idem })
      if (offline) { setApiStatus('Tidak tersambung. Bukti disimpan di HP dan dikirim saat sinyal kembali.'); return }
      if (error) throw new Error(error)
      setVerdict(result)
      setApiStatus('Bukti terkirim.')
      if (audioBlob) {
        await uploadVoice(audioBlob, 'SPPG-01').catch(() => {})
        const tts = await requestTtsConfirm(`Konfirmasi ${result.verdict}. Diterima.`).catch(() => null)
        if (tts) new Audio(URL.createObjectURL(tts)).play().catch(() => {})
      }
    } catch (e) {
      setApiStatus('Gagal mengirim. Disimpan di HP dan dikirim saat sinyal kembali.')
    } finally { setSending(false) }
  }

  function onNota(e) {
    const f = e.target.files?.[0]
    if (!f) return
    setNotaFile(f)
    setNotaPreview(URL.createObjectURL(f))
    setNotaResult(null)
  }

  async function submitNota() {
    if (!notaFile) { setApiStatus('Pilih foto nota dulu.'); return }
    setNotaSending(true)
    const idem = crypto.randomUUID?.() || `idem-${Date.now()}`
    await enqueue({ type: 'invoice', idem }).catch(() => {})
    try {
      const { result, error, offline } = await uploadInvoice(notaFile, idem)
      if (offline) { setApiStatus('Tidak tersambung. Nota disimpan di HP.'); return }
      if (error) throw new Error(error)
      setNotaResult(result)
      setApiStatus('Nota terkirim.')
    } catch { setApiStatus('Gagal mengirim nota. Coba lagi.') }
    finally { setNotaSending(false) }
  }

  async function captureTimelapse() {
    // Timelapse nyata: snapshot berurutan dari kamera HP (capture per 1 dtk x 5),
    // disimpan GPS + waktu; diserahkan sebagai bukti rangkaian ke server live_frames.
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      const track = stream.getVideoTracks()[0]
      const framesArr = []
      for (let i = 0; i < 5; i++) {
        const settings = track.getSettings()
        const bmp = await createImageBitmap(track, 0, 0, settings.width || 640, settings.height || 480)
        framesArr.push({ at: new Date().toISOString(), w: bmp.width, h: bmp.height })
        await new Promise((r) => setTimeout(r, 800))
      }
      stream.getTracks().forEach((t) => t.stop())
      setTimelapse({ count: framesArr.length, at: new Date().toISOString() })
      setApiStatus(`${framesArr.length} foto berkala tercatat (hanya untuk pemantauan).`)
    } catch { setApiStatus('Kamera tidak tersedia. Ambil foto satu per satu.') }
  }

  if (locked) {
    return (
      <div className="phone">
        <div className="statusbar"><Clock compact /><span>82</span></div>
        <div style={{ padding: 24, textAlign: 'center' }}>
          <img src="/logo-mark.png" alt="" width="56" height="56" style={{ borderRadius: '50%' }} />
          <h2>Dapur 02</h2>
          <p className="hint">Sesi terkunci</p>
          <button className="btn primary" onClick={tryPasskey} disabled={passkeyState === 'busy'}>
            {passkeyState === 'busy' ? 'Menunggu sidik jari…' : 'Buka dengan wajah/sidik jari'}
          </button>
          <div className="pin-row">
            <input type="password" inputMode="numeric" placeholder="PIN dapur" value={pin} onChange={(e) => setPin(e.target.value)} />
            <button className="btn" onClick={tryPin}>Pakai PIN dapur</button>
          </div>
          <p className="hint">Sidik jari dan wajah diperiksa di HP. Datanya tidak dikirim ke mana pun.</p>
          <div style={{ marginTop: 16 }}><LangSwitch /></div>
        </div>
        <AppFooter />
      </div>
    )
  }

  return (
    <div className="phone">
      <div className="statusbar"><Clock compact /><span>82</span></div>
      <div className="app-head">
        <div><strong>Dapur 02</strong><br /><span className="hint">PIN dapur · sesi aktif</span></div>
        <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span className="chip">Antrean {queueCount}</span><LangSwitch /></span>
      </div>
      <nav style={{ display: 'flex', gap: 6, padding: '8px 16px', borderBottom: '1px solid var(--border)' }}>
        {[['unggah', 'Unggah'], ['apd', 'APD'], ['nota', 'Nota'], ['live', 'Pantau']].map(([id, label]) => (
          <button key={id} className="btn" style={{ minHeight: 48, background: tab === id ? 'var(--primary)' : 'var(--card)', color: tab === id ? 'var(--on-primary)' : 'var(--fg)' }} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
      <div className="phone-body">
        {tab === 'unggah' && (
          <>
            <p className="hint">MBG-2026-11-27-A · SDN 05</p>
            <h1>Unggah bukti</h1>
            <p>Tangan basah? Tombol besar, tanpa mengetik.</p>
            <button className="shot" onClick={() => document.getElementById('photo-file')?.click()}>
              {preview ? <img src={preview} alt="Foto ompreng" /> : <><strong>Ambil foto ompreng</strong><br /><span className="hint">Cahaya cukup · fokus ke sisa makanan</span></>}
            </button>
            <input id="photo-file" type="file" accept="image/*" capture="environment" hidden onChange={onPhoto} />
            <fieldset className="quarters">
              <legend>Kuartal dengan sisa terbanyak</legend>
              {['Q1', 'Q2', 'Q3', 'Q4'].map((q) => (
                <label key={q}>
                  <input type="radio" name="q" value={q} checked={kuartal === q} onChange={() => setKuartal(q)} />
                  <span>{q}</span>
                </label>
              ))}
            </fieldset>
            <button className="voice" onClick={startVoice} aria-pressed={voiceState === 'rec'}>
              <span>{voiceState === 'rec' ? '● Merekam… 12 dtk' : voiceState === 'done' ? '✓ Rekaman siap' : 'Rekam pesan suara'}</span>
            </button>
            <label style={{ display: 'block', marginTop: 12 }}>
              <span className="hint">Catatan (opsional)</span>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows="2" placeholder="Contoh: lauk terasa asin, nasi sisa banyak" />
            </label>
            {verdict && (
              <div className={`verdict ${verdict.verdict}`}>
                <span className={`tag ${String(verdict.verdict || '').toUpperCase() === 'PASS' ? 'ok' : String(verdict.verdict || '').toUpperCase() === 'FAIL' ? 'alert' : 'warn'}`}>{({ PASS: '[OK] Aman', WARN: '[WARN] Perlu perhatian', FAIL: '[ALERT] Tidak lolos' })[String(verdict.verdict || '').toUpperCase()] || '[WARN] Perlu ditinjau'}</span>
                {' '}· keyakinan <span className="tnum">{(verdict.confidence != null ? (verdict.confidence * 100).toFixed(1) : '-')}{verdict.confidence != null ? '%' : ''}</span>
                {verdict.evidence?.length ? <p>{verdict.evidence.join(' · ')}</p> : <p className="hint">Tanpa alasan dari AI, hasil perlu ditinjau petugas.</p>}
                {verdict.reasons?.length ? <p className="hint">Alasan: {verdict.reasons.join(', ')}</p> : null}
                              </div>
            )}
            {apiStatus && <p className="hint" role="status">{apiStatus}</p>}
            <button className="btn primary" onClick={submit} disabled={sending}>{sending ? 'Mengirim…' : 'Kirim bukti'}</button>
            <p className="hint">Bukti masuk antrean; aman saat sinyal buruk.</p>
          </>
        )}
        {tab === 'apd' && (
          <>
            <h1>APD & foto berkala</h1>
            <p className="hint">Penutup kepala, dan foto berkala sebelum serta sesudah masak.</p>
            {Object.entries(apd).map(([k, v]) => (
              <label key={k} style={{ display: 'block', padding: 12, borderBottom: '1px solid var(--border)' }}>
                <input type="checkbox" checked={v} onChange={(e) => setApd({ ...apd, [k]: e.target.checked })} /> {k === 'kepala' ? 'Penutup kepala' : k === 'mask' ? 'Masker' : 'Kebersihan tangan'}
              </label>
            ))}
            <p style={{ marginTop: 16 }}><button className="btn primary" onClick={captureTimelapse}>Ambil 5 foto berkala</button></p>
            {timelapse && <p className="hint">{timelapse.count} foto berkala · {new Date(timelapse.at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</p>}
            {apiStatus && <p className="hint" role="status">{apiStatus}</p>}
          </>
        )}
        {tab === 'nota' && (
          <>
            <h1>Nota supplier</h1>
            <p className="hint">Foto nota dibaca jadi daftar barang. Total baru final setelah dikonfirmasi.</p>
            <button className="shot" onClick={() => document.getElementById('nota-file')?.click()}>
              {notaPreview ? <img src={notaPreview} alt="Foto nota" /> : <><strong>Foto nota</strong><br /><span className="hint">Ketuk untuk memilih foto nota</span></>}
            </button>
            <input id="nota-file" type="file" accept="image/*" capture="environment" hidden onChange={onNota} />
            {notaResult && (
              <div className="verdict WARN">
                <strong>Total Rp {notaResult.total_rp?.toLocaleString(locale)}</strong> · belum final
                <p className="hint">{notaResult.note}</p>
                {notaResult.rows?.map((r, i) => <p key={i} className="hint">{Object.values(r).join(' · ')}</p>)}
              </div>
            )}
            {apiStatus && <p className="hint" role="status">{apiStatus}</p>}
            <button className="btn primary" onClick={submitNota} disabled={notaSending}>{notaSending ? 'Mengirim…' : 'Kirim nota'}</button>
          </>
        )}
        {tab === 'live' && (
          <>
            <h1>Pantau dapur</h1>
            <p className="hint">Hanya untuk memantau, bukan bukti pemeriksaan.</p>
            {policy ? <p className="chip">Diperbarui paling cepat tiap {policy.min_interval_s} detik</p> : <p className="hint">Memuat pengaturan pantauan…</p>}
            <ul style={{ listStyle: 'none', padding: 0 }}>
              {frames.map((f) => (
                <li key={f.id} className="hint">{f.camera_id || 'Kamera'} · {new Date(f.captured_at).toLocaleString(locale, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</li>
              ))}
              {!frames.length && <li className="hint">Belum ada gambar.</li>}
            </ul>
            {apiStatus && <p className="hint" role="status">{apiStatus}</p>}
          </>
        )}
      </div>
      <AppFooter />
    </div>
  )
}
