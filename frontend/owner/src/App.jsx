import { useState } from 'react'
import { useBatchList, useWaste, useSettings } from './api.js'

const API_KEY = import.meta.env.VITE_API_KEY || 'dev-admin-token'

const SETTING_FIELDS = {
  coldchain: [['temp_min_c', 'Suhu min (°C)'], ['temp_max_c', 'Suhu max (°C)']],
  akg: [['energy_kcal_min', 'Energi min (kkal)'], ['energy_kcal_max', 'Energi max (kkal)'], ['protein_g_min', 'Protein min (g)']],
  rag: [['min_similarity', 'Similarity min'], ['top_k', 'Top K']],
  triage: [['min_confidence', 'Confidence min']],
  escalation: [['tier1_minutes', 'Tier 1 (mnt)'], ['tier2_minutes', 'Tier 2 (mnt)'], ['tier3_minutes', 'Tier 3 (mnt)']],
}

function SettingsPage() {
  const { settings, loading, error, saveSetting } = useSettings()
  const [drafts, setDrafts] = useState({})
  const [saving, setSaving] = useState(null)
  const [msg, setMsg] = useState(null)

  const val = (key, field) => drafts[key]?.[field] ?? settings[key]?.[field] ?? ''

  const save = async (key) => {
    setSaving(key); setMsg(null)
    const value = { ...(settings[key] || {}), ...(drafts[key] || {}) }
    for (const k of Object.keys(value)) value[k] = Number(value[k])
    try { await saveSetting(key, value); setMsg(`${key} tersimpan`) }
    catch (e) { setMsg(`Gagal simpan ${key}: ${e.message}`) }
    setSaving(null)
  }

  if (loading) return <p className="hint">Memuat settings…</p>
  if (error) return <p className="hint">Gagal memuat settings: {error}</p>

  return (
    <div>
      {msg && <p className="hint">{msg}</p>}
      {Object.entries(SETTING_FIELDS).map(([key, fields]) => (
        <section key={key} className="card">
          <h2>{key}</h2>
          {fields.map(([field, label]) => (
            <label key={field} style={{ display: 'block', margin: '8px 0' }}>
              {label}:{' '}
              <input
                type="number"
                step="any"
                value={val(key, field)}
                onChange={(e) => setDrafts((d) => ({ ...d, [key]: { ...(d[key] || {}), [field]: e.target.value } }))}
              />
            </label>
          ))}
          <button className="btn primary" disabled={saving === key} onClick={() => save(key)}>
            {saving === key ? 'Menyimpan…' : 'Simpan'}
          </button>
        </section>
      ))}
    </div>
  )
}

function DecisionCard({ decision }) {
  return (
    <article className="card" style={{ display: 'flex', gap: 12 }}>
      <strong className="kpi-value">{decision.confidence?.toFixed(2) ?? '—'}</strong>
      <div style={{ flex: 1 }}>
        <h3>{decision.title}</h3>
        <p className="hint">{decision.meta}</p>
        <div>{decision.evidence?.map((e, i) => <span key={i} className="chip">{e}</span>)}</div>
      </div>
      <button className="btn primary" onClick={() => alert(decision.actionHint || 'Tinjau di detail batch')}>
        Tinjau
      </button>
    </article>
  )
}

function SisaTable({ rows }) {
  if (!rows?.length) return <p className="hint">Belum ada batch hari ini — mulai dari unggah bukti pertama di layar Dapur.</p>
  return (
    <table>
      <thead><tr><th>Sekolah</th><th>Q1</th><th>Q2</th><th>Q3</th><th>Q4</th><th>Status</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.school_id}>
            <th>{r.school_id}<small>{r.porsi} ompreng</small></th>
            <td><span className="qbar"><i style={{ width: `${r.Q1 ?? 0}%` }} /></span>{r.Q1 ?? '—'}%</td>
            <td><span className="qbar"><i style={{ width: `${r.Q2 ?? 0}%` }} /></span>{r.Q2 ?? '—'}%</td>
            <td><span className="qbar warn"><i style={{ width: `${r.Q3 ?? 0}%` }} /></span>{r.Q3 ?? '—'}%</td>
            <td><span className="qbar danger"><i style={{ width: `${r.Q4 ?? 0}%` }} /></span>{r.Q4 ?? '—'}%</td>
            <td><span className={`badge ${r.status === 'diterima' ? 'ok' : 'warn'}`}>{r.status}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default function App() {
  const { data, loading, error } = useBatchList()
  const [selected, setSelected] = useState(null)
  const [page, setPage] = useState('keputusan')
  const waste = useWaste(selected)

  const [decisions] = useState([
    { title: 'Revisi menu: porsi nasi −10%, ganti lauk asin', meta: 'Q3 58% · Q4 31% · 3 hari data', evidence: ['AI', 'foto Q4', 'catatan chef'], confidence: 0.72 },
    { title: 'Alihkan 40 ompreng ke Yayasan Al-Hikmah', meta: 'Suhu 48 °C · 09.40 · belum diverifikasi petugas', evidence: ['AI', 'bukan otomatis layak donasi'], confidence: 0.64 },
    { title: 'Buka insiden: 3 siswa SDN 05 melaporkan mual', meta: 'Laporan guru 12.10 · belum ada konfirmasi medis', evidence: ['AI', 'jangan sebut keracunan'], confidence: 0.81 },
  ])

  return (
    <>
      <header>
        <strong>Meal QC — Web Owner</strong>
        <nav>
          <span className="chip">12 sekolah</span>
          <span className="chip">1.240 ompreng</span>
          <span className="chip">Sinkron 12.41</span>
          <button className="btn" onClick={() => setPage('keputusan')}>Keputusan</button>
          <button className="btn" onClick={() => setPage('settings')}>Settings</button>
        </nav>
      </header>
      <main>
        {page === 'settings' ? (
          <>
            <h1>Settings — batas yang bisa diubah</h1>
            <p>Threshold disimpan di Postgres (<code>app_settings</code>) dan dipakai backend. Role: owner.</p>
            <SettingsPage />
          </>
        ) : (
          <>
        <h1>Keputusan pagi ini</h1>
        <p>Sisa ompreng Q1–Q4 dan sinyal lapangan. Hasil AI bersifat advisory — petugas tetap yang memutuskan.</p>

        <div className="alertbar" role="alert">
          <strong>Q4 SDN 05 di bawah 35% tiga hari berturut</strong>
          <p>Sisa tinggi bukan bukti selera. Cek porsi, lauk, dan waktu makan sebelum menyimpulkan.</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <section className="card">
            <h2>Keputusan menunggu (3)</h2>
            {decisions.map((d, i) => <DecisionCard key={i} decision={d} />)}
          </section>
          <section className="card">
            <h2>Sisa per sekolah</h2>
            {loading && <p className="hint">Memuat batch…</p>}
            {error && <p className="hint">Gagal memuat: {error} — coba lagi.</p>}
            {!loading && !error && (
              <>
                <SisaTable rows={data?.items?.map((b) => ({ ...b, Q1: null, Q2: null, Q3: null, Q4: null })) || []} />
                <p className="hint">Klik batch untuk detail waste via API.</p>
                {data?.items?.map((b) => (
                  <button key={b.batch_id} className="btn" onClick={() => setSelected(b.batch_id)}>
                    {b.batch_id} · {b.school_id}
                  </button>
                ))}
                {selected && waste && <p className="hint">Waste {selected}: Q1 {waste.Q1}% · Q2 {waste.Q2}% · Q3 {waste.Q3}% · Q4 {waste.Q4}%</p>}
              </>
            )}
          </section>
        </div>

        <p className="hint">Output AI advisory. Setiap angka menunjuk bukti; keputusan tetap di tangan petugas.</p>
          </>
        )}
      </main>
    </>
  )
}
