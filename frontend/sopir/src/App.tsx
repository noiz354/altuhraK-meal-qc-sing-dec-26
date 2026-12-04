// @ts-nocheck
// Layar Sopir lengkap (PR #1 + rute PR #10), dipulihkan setelah migrasi TSX PR #9 menimpanya dengan versi lama.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { addLog, enqueue, listLog, listPending, markAttempt, markSynced, updateLogByIdem } from './db.js'
import { createSignal, getRoutePlan, listBatches, listLocations, listSchedules, transition, uploadEvidence } from './api.js'
import { LangSwitch, locale } from './i18n.js'
import { AppFooter, Clock } from './shell.js'
import { GEOFENCE_M, TRACK, isDone, planIndex, progressOf, shortfall, sortTasks, statusInfo, stopNumbers, taskFor, validateCount } from './flow.js'
import { lazyImportVoice } from '@shared/audio/lazyVoice'
import { countActiveStatuses } from '@shared/badges'

const newIdem = () => (crypto.randomUUID?.() || `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`)
const fmtTime = (iso) => new Date(iso).toLocaleString(locale, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
// Daftar tugas terakhir disimpan di perangkat supaya tetap tampil saat sinyal hilang.
const CACHE_KEY = 'mealqc-sopir:batches'
function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '[]') } catch { return [] }
}
function writeCache(items) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(items)) } catch { /* penyimpanan penuh/diblokir: abaikan */ }
}
// Laporan "Tiba" disimpan di perangkat (status batch tetap "dikirim" sampai sekolah mengonfirmasi).
const ARRIVED_KEY = 'mealqc-sopir:tiba'
function readArrived() {
  try { return JSON.parse(localStorage.getItem(ARRIVED_KEY) || '{}') } catch { return {} }
}
function writeArrived(m) {
  try { localStorage.setItem(ARRIVED_KEY, JSON.stringify(m)) } catch { /* abaikan */ }
}
// Kendala jalan: tombol saja, tanpa mengetik di jalan (flow 9.2, 10.1).
const ROAD_ISSUES = ['Macet ±30 menit', 'Ban bocor', 'Jalan ditutup / banjir', 'Hujan deras', 'Kendaraan mogok']
const REASONS = ['Sekolah tutup / libur', 'Penerima tidak ada', 'Makanan rusak saat perjalanan', 'Jumlah tidak sesuai pesanan', 'Lainnya']

function Chip({ tone, children }) {
  return <span className={`chip ${tone}`}>{children}</span>
}

function StatusChip({ status, pending }) {
  if (pending) return <Chip tone="warn">⟳ Menunggu sinyal</Chip>
  const s = statusInfo(status)
  return <Chip tone={s.tone}>{s.label}</Chip>
}

// Lima tahap terlihat di kartu (flow 6.1): Antar → Tiba → Diterima → Jemput → Kembali.
const STEPS = [
  { key: 'dikirim', label: 'Antar' },
  { key: 'tiba', label: 'Tiba' },
  { key: 'diterima', label: 'Diterima' },
  { key: 'dihitung', label: 'Jemput' },
  { key: 'dibalikkan', label: 'Ompreng kembali' },
]

// Garis "order tracking": truk berhenti di tahap sekarang (pola referensi Progress Steps).
function Track({ status }) {
  const { index, pct } = progressOf(status)
  const done = status === 'dibalikkan'
  return (
    <div className="track" role="progressbar" aria-label="Kemajuan pengiriman" aria-valuemin={0} aria-valuemax={TRACK.length - 1} aria-valuenow={index}
      aria-valuetext={`Tahap ${index + 1} dari ${TRACK.length}: ${STEPS.find((s) => s.key === TRACK[index])?.label || ''}`}>
      <span className="track-fill" {/* PRIMITIVE-ALLOW: posisi animasi truk dinamis runtime */} style={{ width: `${pct}%` }} />
      <span className={`truck${done ? ' done' : ''}`} {/* PRIMITIVE-ALLOW: posisi animasi truk dinamis runtime */} style={{ left: `${pct}%` }} aria-hidden="true">{done ? '✓' : '🚚'}</span>
    </div>
  )
}

function Steps({ status, arrived }) {
  const key = status === 'dikirim' && arrived ? 'tiba' : status
  const idx = status === 'tidak_diterima' ? 0 : STEPS.findIndex((s) => s.key === key)
  return (
    <ol className="steps" aria-label="Tahap pengiriman">
      {STEPS.map((s, i) => {
        const state = i < idx || (i === idx && status === 'dibalikkan') ? 'done' : i === idx ? 'now' : 'todo'
        return (
          <li key={s.key} className={state}>
            <span className="dot" aria-hidden="true">{state === 'done' ? '✓' : i + 1}</span>
            <span>{s.label}{state === 'now' ? ' (sekarang)' : ''}</span>
          </li>
        )
      })}
    </ol>
  )
}

function useOnline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  return online
}

function TaskCard({ batch, next, pending, stop, route, arrived, onOpen }) {
  const t = taskFor(batch, arrived)
  return (
    <button type="button" className={`task${next ? ' next' : ''}${stop ? ' has-stop' : ''}`} onClick={() => onOpen(batch.batch_id)}>
      {stop && <span className="stopno" aria-label={`Urutan ${stop}`}>{String(stop).padStart(2, '0')}</span>}
      {next && <span className="next-tag">Tugas berikutnya</span>}
      <span className="task-head">
        <span className={`phase ${t.phase}`}>{t.phase === 'antar' ? '🚚 Antar' : t.phase === 'jemput' ? '↩ Jemput' : '✓ Selesai'}</span>
        {t.arrived && !pending ? <Chip tone="info">Tiba, menunggu sekolah</Chip> : <StatusChip status={batch.status} pending={pending} />}
      </span>
      <span className="school">{batch.school_id}</span>
      <span className="meta">{batch.porsi} ompreng · {batch.tanggal || 'hari ini'} · #{String(batch.batch_id).slice(-6)}</span>
      {route && (
        <span className={`eta${route.terlambat ? ' late' : ''}`}>
          {route.batas ? `Tiba ±${route.tiba} · batas ${route.batas}` : `Tiba ±${route.tiba}`}
          {route.terlambat && <b>{' · Berisiko terlambat'}</b>}
        </span>
      )}
      <span className="go" aria-hidden="true">›</span>
    </button>
  )
}

function ConfirmSheet({ batch, action, onCancel, onConfirm, busy }) {
  const [count, setCount] = useState(String(batch.porsi ?? ''))
  const [reason, setReason] = useState(REASONS[0])
  const [photo, setPhoto] = useState(null)
  const [preview, setPreview] = useState('')
  const [geo, setGeo] = useState(null)
  const [geoMsg, setGeoMsg] = useState('')
  const [note, setNote] = useState('')
  const [temp, setTemp] = useState('')
  const [review, setReview] = useState(false)
  const fileRef = useRef(null)

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const countError = action.needsCount ? validateCount(count, batch.porsi) : ''
  const noteError = action.needsReason && reason === 'Lainnya' && note.trim().length < 3 ? 'Tulis keterangan singkat.' : ''
  const tempNum = temp.trim() === '' ? null : Number(temp.replace(',', '.'))
  const tempError = tempNum != null && (!Number.isFinite(tempNum) || tempNum < -30 || tempNum > 120) ? 'Suhu tidak wajar. Periksa lagi.' : ''
  const blocked = !!(countError || noteError || tempError)
  const lack = action.needsCount && !countError ? shortfall(batch.porsi, count) : 0
  // F16 checklist berangkat: pola checklist-pra-flight (3 item) — sumber Civic-Connect ReportPage
  // + Barangay requests/new checklist; guard urutan agar tidak ada langkah dilewati.
  const [chkSuhu, setChkSuhu] = useState(false)
  const [chkPorsi, setChkPorsi] = useState(false)
  const [chkRute, setChkRute] = useState(false)
  const checklistOk = action.to !== "dikirim" ? true : (chkSuhu && chkPorsi && chkRute)
  const blockedFinal = blocked || !checklistOk

  function pickPhoto(e) {
    const f = e.target.files?.[0]
    if (!f) return
    setPhoto(f)
    setPreview(URL.createObjectURL(f))
  }

  function takeLocation() {
    if (!navigator.geolocation) { setGeoMsg('Perangkat tidak mendukung lokasi.'); return }
    setGeoMsg('Mencari lokasi…')
    navigator.geolocation.getCurrentPosition(
      (p) => { setGeo({ lat: p.coords.latitude, lon: p.coords.longitude, acc: Math.round(p.coords.accuracy) }); setGeoMsg('') },
      () => setGeoMsg('Lokasi tidak bisa diambil. Tugas tetap bisa dikirim.'),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    )
  }

  function step(d) {
    const n = Math.max(0, Math.min(Number(batch.porsi) || 0, (Number(count) || 0) + d))
    setCount(String(n))
  }

  // Langkah 1: isi. Langkah 2: ringkasan "periksa lagi" sebelum kirim (flow 4.7).
  function submit(e) {
    e.preventDefault()
    if (blockedFinal) return
    if (!review) { setReview(true); return }
    onConfirm({
      jumlah: action.needsCount ? Number(count) : null,
      reason: action.needsReason ? reason : null,
      note: action.needsReason && reason === 'Lainnya' ? note.trim() : '',
      temp: action.needsTemp ? tempNum : null,
      photo, geo,
    })
  }

  if (review) {
    const rows = [
      action.needsCount && ['Jumlah', `${count} ompreng`],
      action.needsReason && ['Alasan', reason === 'Lainnya' ? `${reason}: ${note.trim()}` : reason],
      action.needsTemp && ['Suhu makanan', tempNum != null ? `${tempNum} °C` : 'Tidak dicatat'],
      action.needsProof && ['Foto', photo ? 'Ada' : 'Tidak ada'],
      action.needsProof && ['Lokasi', geo ? `±${geo.acc} m` : 'Tidak dicatat'],
    ].filter(Boolean)
    return (
      <div className="sheet-backdrop" role="presentation" onClick={onCancel}>
        <form className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
          <h2 id="sheet-title">Periksa sebelum kirim</h2>
          <p className="sub">{action.label} · {batch.school_id}</p>
          <dl className="facts review">
            {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          {action.needsTemp && tempNum != null && <p className="msg">Suhu hanya dicatat, tidak menyimpulkan aman atau tidak.</p>}
          <div className="sheet-actions">
            <button type="button" className="btn ghost" onClick={() => setReview(false)} disabled={busy}>Periksa lagi</button>
            <button type="submit" className={`btn ${action.kind}`} disabled={busy}>{busy ? 'Mengirim…' : 'Kirim sekarang'}</button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div className="sheet-backdrop" role="presentation" onClick={onCancel}>
      <form className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2 id="sheet-title">{action.label}</h2>
        <p className="sub">{batch.school_id} · manifest {batch.porsi} ompreng</p>

        {action.needsCount && (
          <div className="field">
            <label htmlFor="jumlah">{action.countLabel}</label>
            <div className="stepper">
              <button type="button" className="btn ghost" onClick={() => step(-1)} aria-label="Kurangi satu">−</button>
              <input id="jumlah" inputMode="numeric" pattern="[0-9]*" value={count} onChange={(e) => setCount(e.target.value.replace(/[^0-9]/g, ''))} aria-invalid={!!countError} aria-describedby="jumlah-msg" />
              <button type="button" className="btn ghost" onClick={() => step(1)} aria-label="Tambah satu">+</button>
            </div>
            <p id="jumlah-msg" className={countError ? 'msg fail' : lack ? 'msg warn' : 'msg'}>
              {countError || (lack ? `⚠ Kurang ${lack} ompreng dari manifest. Selisih akan tercatat.` : 'Sesuai manifest.')}
            </p>
          </div>
        )}

        {action.needsReason && (
          <div className="field">
            <label htmlFor="alasan">Alasan ditolak</label>
            <select id="alasan" value={reason} onChange={(e) => setReason(e.target.value)}>
              {REASONS.map((r) => <option key={r}>{r}</option>)}
            </select>
            {reason === 'Lainnya' && (
              <>
                <label htmlFor="keterangan">Keterangan</label>
                <textarea id="keterangan" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={!!noteError} />
                {noteError && <p className="msg fail">{noteError}</p>}
              </>
            )}
          </div>
        )}

        {action.needsTemp && (
          <div className="field">
            <label htmlFor="suhu">Suhu makanan saat tiba (°C, boleh dikosongkan)</label>
            <input id="suhu" inputMode="decimal" value={temp} onChange={(e) => setTemp(e.target.value.replace(/[^0-9.,-]/g, ''))} aria-invalid={!!tempError} aria-describedby="suhu-msg" />
            <p id="suhu-msg" className={tempError ? 'msg fail' : 'msg'}>{tempError || 'Dicatat, tidak menyimpulkan.'}</p>
          </div>
        )}

        {action.needsProof && (
          <div className="field">
            <span className="label">Bukti (disarankan)</span>
            <div className="proof">
              <button type="button" className="btn ghost" onClick={() => fileRef.current?.click()}>📷 {photo ? 'Ganti foto' : 'Ambil foto'}</button>
              <button type="button" className="btn ghost" onClick={takeLocation}>📍 {geo ? 'Perbarui lokasi' : 'Catat lokasi'}</button>
            </div>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={pickPhoto} />
            {preview && <img className="thumb" src={preview} alt="Foto bukti terima" />}
            {geo && <p className="msg">{`Lokasi tercatat ±${geo.acc} m. Jarak ke sekolah (maks. ${GEOFENCE_M} m) dicek setelah koordinat sekolah tersedia.`}</p>}
            {geoMsg && <p className="msg warn">{geoMsg}</p>}
          </div>
        )}

        {action.to === "dikirim" && (
          <div className="card" aria-label="Checklist berangkat">
            <p className="sub">Checklist berangkat (F16) — semua harus dicentang sebelum Lanjut.</p>
            <label className="check"><input type="checkbox" checked={chkSuhu} onChange={() => setChkSuhu((v) => !v)} /> Suhu dicek (mendekati aman)</label>
            <label className="check"><input type="checkbox" checked={chkPorsi} onChange={() => setChkPorsi((v) => !v)} /> Porsi sesuai manifest</label>
            <label className="check"><input type="checkbox" checked={chkRute} onChange={() => setChkRute((v) => !v)} /> Rute terlihat di peta</label>
          </div>
        )}

        <div className="sheet-actions">
          <button type="button" className="btn ghost" onClick={onCancel} disabled={busy}>Batal</button>
          <button type="submit" className={`btn ${action.kind}`} disabled={busy || blockedFinal}>Lanjut</button>
        </div>
      </form>
    </div>
  )
}

function Detail({ batch, pending, arrived, onBack, onAct, onIssue, busy }) {
  const t = taskFor(batch, arrived)
  const [action, setAction] = useState(null)
  const [issueOpen, setIssueOpen] = useState(false)
  return (
    <section className="detail">
      <button type="button" className="back" onClick={onBack}>‹ Daftar tugas</button>
      <div className="card">
        <div className="task-head"><span className={`phase ${t.phase}`}>{t.title}</span><StatusChip status={batch.status} pending={pending} /></div>
        <h2 className="school big">{batch.school_id}</h2>
        <dl className="facts">
          <div><dt>Kode kiriman</dt><dd className="mono">{batch.batch_id}</dd></div>
          <div><dt>Tanggal</dt><dd>{batch.tanggal || '-'}</dd></div>
          <div><dt>Manifest</dt><dd>{batch.porsi} ompreng</dd></div>
          <div><dt>Dapur</dt><dd>{batch.sppg_id || '-'}</dd></div>
        </dl>
        <Track status={batch.status} />
        <Steps status={batch.status} arrived={arrived} />
      </div>

      {pending && <p className="banner warn" role="status">Aksi terakhir tersimpan di HP dan akan terkirim otomatis saat sinyal kembali.</p>}
      {t.note && <p className="banner info">{t.note}</p>}

      <div className="actions">
        {t.actions.map((a) => (
          <button key={a.to} type="button" className={`btn big ${a.kind}`} disabled={busy || pending} onClick={() => setAction(a)}>{a.label}</button>
        ))}
        {t.phase !== 'selesai' && (
          <button type="button" className="btn ghost" aria-expanded={issueOpen} onClick={() => setIssueOpen((v) => !v)}>⚠ Lapor kendala jalan</button>
        )}
      </div>
      {issueOpen && (
        <div className="card issue">
          <p className="sub">Pilih satu. Owner menerimanya sebagai sinyal lapangan.</p>
          <div className="chips">
            {ROAD_ISSUES.map((txt) => (
              <button key={txt} type="button" className="btn ghost" disabled={busy} onClick={async () => { if (await onIssue(batch, txt)) setIssueOpen(false) }}>{txt}</button>
            ))}
          </div>
        </div>
      )}

      {action && (
        <ConfirmSheet batch={batch} action={action} busy={busy}
          onCancel={() => setAction(null)}
          onConfirm={async (extra) => { const ok = await onAct(batch, action, extra); if (ok) setAction(null) }} />
      )}
    </section>
  )
}

function History({ log }) {
  if (!log.length) return <p className="empty">Belum ada riwayat di perangkat ini.</p>
  const tone = { terkirim: 'pass', menunggu: 'warn', gagal: 'fail' }
  const label = { terkirim: 'Terkirim', menunggu: 'Menunggu sinyal', gagal: 'Gagal' }
  return (
    <ul className="history">
      {log.map((e) => (
        <li key={e.id} className="card">
          <div className="task-head"><strong>{e.school_id}</strong><Chip tone={tone[e.outcome] || 'info'}>{label[e.outcome] || e.outcome}</Chip></div>
          <p className="meta">{e.action_label}{e.jumlah != null ? ` · ${e.jumlah} ompreng` : ''}{e.reason ? ` · ${e.reason}` : ''}</p>
          <p className="meta">{fmtTime(e.at)}{e.photo ? ' · 📷 foto' : ''}{e.geo ? ` · 📍 ±${e.geo.acc} m` : ''}{e.temp != null ? ` · 🌡 ${e.temp} °C` : ''}</p>
          {e.lack > 0 && <p className="msg warn">Selisih {e.lack} ompreng</p>}
          {e.error && <p className="msg fail">{e.error}</p>}
        </li>
      ))}
    </ul>
  )
}

function weekRange() {
  const d = new Date()
  const day = (d.getDay() + 6) % 7 // Senin = 0
  const mon = new Date(d); mon.setDate(d.getDate() - day)
  const sun = new Date(mon); sun.setDate(mon.getDate() + 6)
  const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
  return [iso(mon), iso(sun)]
}

// Jadwal mingguan berangkat (flow 8.5): menu + porsi per tanggal, dari dapur yang sama dengan tugas.
function Schedule({ sppgId }) {
  const [items, setItems] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!sppgId) { setItems([]); return }
    const [from, to] = weekRange()
    listSchedules(sppgId, from, to).then((r) => {
      if (r.result?.items) { setItems(r.result.items); setErr('') } else { setItems([]); setErr(r.offline ? 'Tidak tersambung. Jadwal belum bisa dimuat.' : 'Gagal memuat jadwal. Coba lagi.') }
    })
  }, [sppgId])
  if (items === null) return <p className="empty">Memuat jadwal…</p>
  return (
    <section className="group">
      <h2>Jadwal minggu ini</h2>
      {err && <p className="banner warn" role="status">{err}</p>}
      {!err && !items.length && <p className="empty">Belum ada jadwal minggu ini dari dapur.</p>}
      <ul className="history">
        {items.map((s) => (
          <li key={s.tanggal} className="card">
            <div className="task-head"><strong>{s.tanggal}</strong><Chip tone="info">{`${s.porsi} porsi`}</Chip></div>
            <p className="meta">{s.menu}</p>
          </li>
        ))}
      </ul>
      <p className="msg">{`Berangkat antar ±${ROUTE_START} · jemput ompreng ±${PICKUP_START}. Jam pasti mengikuti rute harian.`}</p>
    </section>
  )
}
const ROUTE_START = '06:00'
const PICKUP_START = '13:00'

// Selesai shift (flow 9.5): ringkasan hari ini, peringatan bila masih ada yang tertunda.
function Locations({ sppgId }) {
  const [items, setItems] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    setItems(null); setErr('')
    listLocations('sekolah').then((r) => {
      if (r.result?.items) setItems(r.result.items)
      else setErr(r.offline ? 'Tidak tersambung. Titik belum bisa dimuat.' : 'Gagal memuat titik.')
    })
  }, [sppgId])
  if (items === null) return <p className="empty">Memuat titik jemput…</p>
  return (
    <section className="group">
      <h2>Titik jemput</h2>
      {err && <p className="banner warn" role="status">{err}</p>}
      {!err && !items.length && <p className="empty">Belum ada titik untuk zona ini.</p>}
      <ul className="history">
        {items.map((l, i) => <li key={l.ref_id ?? i} className="card"><strong>{l.ref_id ?? l.id ?? '-'}</strong><p className="meta">{l.lat ?? ''},{l.lon ?? ''}</p></li>)}
      </ul>
    </section>
  )
}

function ShiftSheet({ summary, onCancel, onConfirm }) {
  return (
    <div className="sheet-backdrop" role="presentation" onClick={onCancel}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="shift-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="shift-title">Selesai shift</h2>
        <dl className="facts review">
          <div><dt>Selesai</dt><dd>{summary.done}</dd></div>
          <div><dt>Masih aktif</dt><dd>{summary.active}</dd></div>
          <div><dt>Menunggu sinyal</dt><dd>{summary.pending}</dd></div>
        </dl>
        {summary.pending > 0 && <p className="msg warn">Masih ada aksi tertunda. Aksi tetap terkirim otomatis saat sinyal kembali.</p>}
        {summary.active > 0 && <p className="msg warn">Masih ada tugas aktif. Beri tahu dapur sebelum pulang.</p>}
        <div className="sheet-actions">
          <button type="button" className="btn ghost" onClick={onCancel}>Batal</button>
          <button type="button" className="btn primary" onClick={onConfirm}>Tandai selesai shift</button>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const online = useOnline()
  const [storageWarn, setStorageWarn] = useState(null)
  // Storage health (adaptasi BARANGAY storage-health.ts): peringatan kuota >90%.
  useEffect(() => {
    void import('@shared/networking/storageHealth.ts')
      .then((m) => m.checkOfflineStorage())
      .then((h) => { if (!h.available || h.quotaExceeded) setStorageWarn('Penyimpanan HP hampir penuh. Data tetap diantre.') })
      .catch(() => {})
  }, [])
  const [batches, setBatches] = useState(readCache)
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [openId, setOpenId] = useState(null)
  const [tab, setTab] = useState('tugas')
  const [queue, setQueue] = useState([])
  const [log, setLog] = useState([])
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState(null)
  const [arrived, setArrived] = useState(readArrived)
  const [VoiceMod, setVoiceMod] = useState(null)
  const [shiftOpen, setShiftOpen] = useState(false)
  const syncing = useRef(false)

  const refreshLocal = useCallback(async () => {
    setQueue(await listPending().catch(() => []))
    setLog(await listLog().catch(() => []))
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    const r = await listBatches()
    if (r.result?.items) {
      setBatches(r.result.items); writeCache(r.result.items); setLoadError('')
      // Simpan snapshot publik untuk fallback offline (publicSnapshots, di-shared 2026-12-01).
      try {
        const { savePublicSnapshot } = await import('@shared/networking/publicSnapshots.ts')
        void savePublicSnapshot('status-batch', r.result.items, 6 * 3600_000).catch(() => {})
      } catch { /* abaikan */ }
      // Rute usulan sistem (antar & jemput). 404 = dispatcher belum menghitung.
      // Satu rencana per SPPG + tanggal; ambil untuk setiap pasangan di tugas aktif (maks. 5).
      const pairs = [...new Set(r.result.items.filter((b) => !isDone(b) && b.sppg_id && b.tanggal)
        .map((b) => `${b.sppg_id}|${b.tanggal}`))].slice(0, 5)
      const got = await Promise.all(pairs.flatMap((k) => {
        const [sppg, tgl] = k.split('|')
        return ['antar', 'jemput'].map((m) => getRoutePlan(sppg, tgl, m))
      }))
      setPlans(got.map((g) => g.result).filter((p) => p && Array.isArray(p.routes)))
    }
    else setLoadError(r.offline ? 'Tidak tersambung. Menampilkan daftar terakhir yang tersimpan.' : 'Gagal memuat tugas. Coba lagi.')
    setLoading(false)
  }, [])

  const say = (tone, text) => { setToast({ tone, text }); setTimeout(() => setToast(null), 4000) }

  // Kirim ulang antrean berurutan. Idempotency-Key sama → aman dikirim berkali-kali.
  const sync = useCallback(async () => {
    if (syncing.current) return
    syncing.current = true
    try {
      const items = await listPending()
      let sent = 0
      for (const q of items) {
        const r = q.type === 'evidence'
          ? await uploadEvidence(q.batch_id, q.kind, q.blob, q.idem)
          : q.type === 'signal'
            ? await createSignal(q.batch_id, q.text, q.urgency)
            : await transition(q.batch_id, q.to, q.idem, q.jumlah)
        if (r.offline) break
        await markSynced(q.id)
        if (q.type === 'transition') await updateLogByIdem(q.idem, r.error ? { outcome: 'gagal', error: 'Ditolak sistem. Coba lagi atau hubungi dapur.' } : { outcome: 'terkirim' })
        if (r.error) await markAttempt(q.id, r.error)
        else sent++
      }
      if (sent) { say('pass', `${sent} aksi tertunda berhasil terkirim.`); await load() }
    } finally {
      syncing.current = false
      await refreshLocal()
    }
  }, [load, refreshLocal])

  useEffect(() => { load(); refreshLocal().then(sync) }, [load, refreshLocal, sync])
  useEffect(() => { if (online) sync() }, [online, sync])
  useEffect(() => {
    if (!queue.length) return
    const t = setInterval(sync, 30000)
    return () => clearInterval(t)
  }, [queue.length, sync])

  const pendingIds = useMemo(() => new Set(queue.filter((q) => q.type === 'transition').map((q) => q.batch_id)), [queue])
  const routeIdx = useMemo(() => planIndex(plans), [plans])
  const active = useMemo(() => sortTasks(batches.filter((b) => !isDone(b)), routeIdx), [batches, routeIdx])
  const doneToday = batches.length - active.length
  const nextId = active.find((b) => taskFor(b, !!arrived[b.batch_id]).actionable && !pendingIds.has(b.batch_id))?.batch_id
  const stops = useMemo(() => stopNumbers(active, routeIdx), [active, routeIdx])
  const groups = [
    { key: 'antar', title: 'Antar makanan', items: active.filter((b) => taskFor(b).phase === 'antar') },
    { key: 'jemput', title: 'Jemput ompreng', items: active.filter((b) => b.status === 'dihitung') },
    { key: 'tunggu', title: 'Menunggu sekolah menghitung', items: active.filter((b) => b.status === 'diterima') },
  ]
  const opened = batches.find((b) => b.batch_id === openId)

  // Kirim sinyal ke owner; tanpa sinyal masuk antrean. true = tercatat (terkirim atau antre).
  async function sendSignal(batch, text, urgency = 'medium') {
    const r = await createSignal(batch.batch_id, text, urgency)
    if (r.offline) { await enqueue({ type: 'signal', batch_id: batch.batch_id, text, urgency, idem: newIdem() }); return 'antre' }
    return r.error ? 'gagal' : 'terkirim'
  }

  async function uploadPhoto(batch, photo) {
    if (!photo) return
    const pidem = newIdem()
    const p = await uploadEvidence(batch.batch_id, 'photo', photo, pidem)
    if (p.offline) await enqueue({ type: 'evidence', batch_id: batch.batch_id, kind: 'photo', blob: photo, idem: pidem })
  }

  async function reportIssue(batch, text) {
    setBusy(true)
    try {
      const out = await sendSignal(batch, `Kendala jalan: ${text}`, 'low')
      await addLog({ batch_id: batch.batch_id, school_id: batch.school_id, action_label: `Kendala jalan: ${text}`, outcome: out === 'antre' ? 'menunggu' : out, idem: newIdem() })
      if (out === 'gagal') { say('fail', 'Gagal mengirim. Coba lagi.'); return false }
      say(out === 'antre' ? 'warn' : 'pass', out === 'antre' ? 'Tidak ada sinyal. Aksi disimpan dan dikirim otomatis nanti.' : 'Kendala terkirim ke owner.')
      return true
    } finally { setBusy(false); await refreshLocal() }
  }

  async function act(batch, action, { jumlah, reason, note, temp, photo, geo }) {
    setBusy(true)
    const idem = newIdem()
    const lack = jumlah != null ? shortfall(batch.porsi, jumlah) : 0
    const entry = { batch_id: batch.batch_id, school_id: batch.school_id, to: action.to, action_label: action.label, jumlah, reason: note ? `${reason}: ${note}` : reason, temp, geo, photo: !!photo, lack, idem }
    // "Tiba" = laporan, bukan perubahan status (custody: sekolah yang mengonfirmasi terima).
    if (action.arrival) {
      try {
        const bits = ['Tiba di sekolah']
        if (temp != null) bits.push(`suhu makanan ${temp} °C (dicatat)`)
        if (geo) bits.push(`lokasi ±${geo.acc} m`)
        if (photo) bits.push('foto serah terima')
        const out = await sendSignal(batch, bits.join(' · '), 'low')
        if (out === 'gagal') { say('fail', 'Gagal mengirim. Coba lagi.'); await addLog({ ...entry, outcome: 'gagal' }); return false }
        await uploadPhoto(batch, photo)
        const next = { ...arrived, [batch.batch_id]: new Date().toISOString() }
        setArrived(next); writeArrived(next)
        await addLog({ ...entry, outcome: out === 'antre' ? 'menunggu' : 'terkirim' })
        say(out === 'antre' ? 'warn' : 'pass', out === 'antre' ? 'Tidak ada sinyal. Aksi disimpan dan dikirim otomatis nanti.' : `${batch.school_id}: Tiba ✓`)
        return true
      } finally { setBusy(false); await refreshLocal() }
    }
    try {
      const r = await transition(batch.batch_id, action.to, idem, jumlah)
      if (r.error) {
        if (r.status === 409) { say('fail', 'Status tugas sudah berubah. Daftar dimuat ulang.'); await load() }
        else say('fail', 'Gagal mengirim. Coba lagi.')
        await addLog({ ...entry, outcome: 'gagal', error: 'Ditolak sistem. Coba lagi atau hubungi dapur.' })
        return false
      }
      if (r.offline) {
        await enqueue({ type: 'transition', batch_id: batch.batch_id, to: action.to, jumlah, idem })
        await addLog({ ...entry, outcome: 'menunggu' })
        say('warn', 'Tidak ada sinyal. Aksi disimpan dan dikirim otomatis nanti.')
      } else {
        await addLog({ ...entry, outcome: 'terkirim' })
        say('pass', `${batch.school_id}: ${statusInfo(action.to).label} ✓`)
      }
      setBatches((bs) => {
        const next = bs.map((b) => (b.batch_id === batch.batch_id ? { ...b, status: action.to } : b))
        writeCache(next)
        return next
      })
      await uploadPhoto(batch, photo)
      if (action.to === 'tidak_diterima' && reason) await sendSignal(batch, `Ditolak sekolah: ${note ? `${reason}: ${note}` : reason}`, 'medium')
      if (action.to === 'dibalikkan' && lack > 0) await sendSignal(batch, `Ompreng kembali kurang ${lack} dari manifest`, 'medium')
      if (action.to === 'dibalikkan' || action.to === 'tidak_diterima') setOpenId(null)
      return true
    } finally {
      setBusy(false)
      await refreshLocal()
    }
  }

  return (
    <div className="app">
      <header className="top">
        <div>
          <p className="eyebrow"><img className="logo" src="/logo-mark.png" alt="" width="22" height="22" />Meal QC · Pengiriman</p>
          <h1>Tugas pengantar</h1>
          <p className="sub"><Clock /></p>
        </div>
        <div className="conn">
          <span className="flex flex-col items-end gap-1.5"><LangSwitch variant="dark" /><Chip tone={online ? 'pass' : 'fail'}>{online ? '● Tersambung' : '○ Tanpa sinyal'}</Chip></span>
          {queue.length > 0 && <button type="button" className="sync" onClick={sync}>⟳ {queue.length} tertunda</button>}
        </div>
      </header>

      <main className="page">
        {tab === 'tugas' && !opened && (
          <>
            <div className="summary kpi-strip" aria-label="Ringkasan hari ini">
              <div className="card"><b className="kpi-num tnum">{groups[0].items.length}</b><span>antar</span></div>
              <div className="card"><b className="kpi-num tnum">{groups[1].items.length}</b><span>jemput</span></div>
              <div className="card"><b className="kpi-num tnum">{doneToday}</b><span>selesai</span></div>
            </div>
            {loadError && <p className="banner warn" role="status">{loadError}</p>}
            {storageWarn && <p className="banner warn" role="status">{storageWarn}</p>}
            {active.length > 0 && (
              <p className="banner info route-note">
                {routeIdx.size
                  ? 'Urutan mengikuti rute usulan sistem. Sopir tetap boleh menyesuaikan di lapangan.'
                  : 'Belum ada rute dari dispatcher. Urutan berdasarkan prioritas tugas.'}
              </p>
            )}
            {loading && !batches.length && <p className="empty">Memuat tugas…</p>}
            {groups.map((g) => g.items.length > 0 && (
              <section key={g.key} className="group">
                <h2>{g.title} <span className="count">{g.items.length}</span></h2>
                {g.items.map((b) => (
                  <TaskCard key={b.batch_id} batch={b} next={b.batch_id === nextId} pending={pendingIds.has(b.batch_id)} stop={stops.get(b.batch_id)} route={routeIdx.get(b.batch_id)} arrived={!!arrived[b.batch_id]} onOpen={setOpenId} />
                ))}
              </section>
            ))}
            {!loading && !active.length && !loadError && <p className="empty">Semua tugas hari ini selesai. 🎉</p>}
            <button type="button" className="btn ghost wide" onClick={load} disabled={loading}>{loading ? 'Memuat…' : 'Muat ulang daftar'}</button>
            <button type="button" className="btn ghost wide" onClick={() => setShiftOpen(true)}>Selesai shift</button>
          </>
        )}

        {tab === 'tugas' && opened && (
          <Detail batch={opened} pending={pendingIds.has(opened.batch_id)} arrived={!!arrived[opened.batch_id]} busy={busy} onBack={() => setOpenId(null)} onAct={act} onIssue={reportIssue} />
        )}

        {tab === 'jadwal' && <Schedule sppgId={(active[0] || batches[0])?.sppg_id} />}
        {tab === 'lokasi' && <Locations sppgId={(active[0] || batches[0])?.sppg_id} />}
        {tab === 'riwayat' && <History log={log} />}
        {tab === 'suara' && <><h1>Pesan suara (voice_note)</h1><p className="banner info">Rekam laporan suara ke dapur. STT di server, di-queue bila offline.</p>{VoiceMod ? <VoiceMod.AudioRecorder /> : <button type="button" className="btn ghost wide" onClick={() => void lazyImportVoice().then(setVoiceMod)}>Buka perekam suara</button>}</>}
      </main>
      <AppFooter />

      {toast && <div className={`toast ${toast.tone}`} role="status">{toast.text}</div>}
      {shiftOpen && (
        <ShiftSheet summary={{ done: doneToday, active: active.length, pending: queue.length }}
          onCancel={() => setShiftOpen(false)}
          onConfirm={async () => {
            await addLog({ batch_id: '-', school_id: 'Shift', action_label: `Selesai shift · ${doneToday} selesai, ${active.length} aktif`, outcome: queue.length ? 'menunggu' : 'terkirim', idem: newIdem() })
            setShiftOpen(false); say('pass', 'Shift ditandai selesai. Riwayat tersimpan.'); await refreshLocal()
          }} />
      )}

      <nav className="tabs" aria-label="Menu utama">
        <button type="button" className={tab === 'tugas' ? 'on' : ''} aria-current={tab === 'tugas' ? 'page' : undefined} onClick={() => { setTab('tugas') }}
          aria-label={`Tugas, ${countActiveStatuses(active.map((b) => b.status))} aktif`}>
          <span aria-hidden="true">🚚</span>Tugas{active.length ? ` (${active.length})` : ''}
        </button>
        <button type="button" className={tab === 'jadwal' ? 'on' : ''} aria-current={tab === 'jadwal' ? 'page' : undefined} onClick={() => { setTab('jadwal'); setOpenId(null) }}>
          <span aria-hidden="true">📅</span>Jadwal
        </button>
        <button type="button" className={tab === 'lokasi' ? 'on' : ''} aria-current={tab === 'lokasi' ? 'page' : undefined} onClick={() => { setTab('lokasi'); setOpenId(null) }}>
          <span aria-hidden="true">📍</span>Titik
        </button>
        <button type="button" className={tab === 'riwayat' ? 'on' : ''} aria-current={tab === 'riwayat' ? 'page' : undefined} onClick={() => { setTab('riwayat'); refreshLocal() }}
          aria-label={`Riwayat, ${countActiveStatuses(queue.map((q) => q.type))} menunggu`}>
          <span aria-hidden="true">🕘</span>Riwayat{queue.length ? ` (${queue.length})` : ''}
        </button>
        <button type="button" className={tab === 'suara' ? 'on' : ''} aria-current={tab === 'suara' ? 'page' : undefined} onClick={() => { setTab('suara'); setOpenId(null) }}>
          <span aria-hidden="true">🎙️</span>Suara
        </button>
      </nav>
    </div>
  )
}
