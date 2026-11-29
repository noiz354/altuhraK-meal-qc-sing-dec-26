import { useEffect, useState } from 'react'
import { enqueue, listPending } from './db.js'
import { listBatches, transition } from './api.js'

export default function App() {
  const [tasks, setTasks] = useState([])
  const [active, setActive] = useState(null)
  const [status, setStatus] = useState('')
  const [spinner, setSpinner] = useState(false)
  const [queue, setQueue] = useState([])

  useEffect(() => {
    listBatches().then(({ result }) => {
      if (!result?.items) return
      setTasks(result.items.map((b, i) => ({
        batch_id: b.batch_id,
        school_id: b.school_id,
        porsi: b.porsi,
        status: b.status,
        phase: i % 2 === 0 ? 'antar' : 'jemput',
      })))
    }).catch(() => {})
    listPending().then(setQueue).catch(() => {})
  }, [])

  async function act(task, to) {
    setSpinner(true)
    const idem = crypto.randomUUID?.() || `idem-${Date.now()}`
    try {
      const { result, error } = await transition(task.batch_id, to, idem)
      if (error) throw new Error(error)
      setStatus(`${task.batch_id} → ${result.status} ✓`)
      setTasks(tasksa => tasksa.map(t => (t.batch_id === task.batch_id ? { ...t, status: result.status } : t)))
      await enqueue({ type: 'transition', batch_id: task.batch_id, to, idem }).catch(() => {})
    } catch (e) {
      setStatus(`Gagal: ${e.message}`)
      await enqueue({ type: 'transition', batch_id: task.batch_id, to, idem, error: e.message }).catch(() => {})
    } finally { setSpinner(false) }
  }

  return (
    <div className="page">
      <h1>Tugas pengantar</h1>
      <p className="hint">S05 antar makanan · S06 jemput ompreng. Antrean offline {queue.length}.</p>

      {tasks.map((t) => (
        <div key={t.batch_id} className="task">
          <strong>{t.school_id}</strong> · {t.porsi} ompreng
          <h2>{t.phase === 'antar' ? 'Antar makanan' : 'Jemput ompreng'} · {t.batch_id}</h2>
          <p className="hint">Status: {t.status}</p>
          <button className="btn primary" disabled={spinner} onClick={() => act(t, 'diterima')}>Tandai diterima</button>
          <button className="btn warn" disabled={spinner} onClick={() => act(t, 'dibalikin')}>Tandai dibalikin</button>
        </div>
      ))}
      {!tasks.length && <p className="hint">Belum ada tugas.</p>}
      {status && <p className="hint" role="status">{status}</p>}
    </div>
  )
}
