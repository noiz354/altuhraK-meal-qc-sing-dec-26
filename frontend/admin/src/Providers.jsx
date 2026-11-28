import { useEffect, useState } from 'react'
import {
  listProviders, createProvider, updateProvider, deleteProvider,
  setDefaultProvider, fetchProviderModels, testProvider,
} from './api.js'

const CAPS = ['chat', 'vision', 'stt', 'embed', 'tts', 'rerank', 'router']
const EMPTY_FORM = { name: '', kind: 'google', base_url: '', api_key_env: 'LLM_API_KEY', models: {}, is_default: false, enabled: true }

export default function Providers() {
  const [items, setItems] = useState([])
  const [meta, setMeta] = useState({ google_base_url: '', google_preset_models: {} })
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)
  const [liveModels, setLiveModels] = useState({})
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function refresh() {
    const { result, error } = await listProviders()
    if (error) { setMsg(`Gagal memuat provider: ${error}`); return }
    setItems(result.items || [])
    setMeta(result)
  }

  useEffect(() => { refresh() }, [])

  function setField(k, v) { setForm((f) => ({ ...f, [k]: v })) }
  function setModel(cap, v) { setForm((f) => ({ ...f, models: { ...f.models, [cap]: v } })) }

  function startEdit(p) {
    setEditingId(p.id)
    setForm({ name: p.name, kind: p.kind, base_url: p.base_url, api_key_env: p.api_key_env,
              models: { ...p.models }, is_default: p.is_default, enabled: p.enabled })
    setMsg('')
  }

  function resetForm() { setEditingId(null); setForm(EMPTY_FORM) }

  async function doSave() {
    const models = {}
    for (const cap of CAPS) { const v = (form.models[cap] || '').trim(); if (v) models[cap] = v }
    const body = { ...form, base_url: form.base_url.trim(), models }
    setBusy(true)
    const { result, error } = editingId ? await updateProvider(editingId, body) : await createProvider(body)
    setBusy(false)
    if (error) { setMsg(`Gagal menyimpan: ${error}`); return }
    setMsg(`Provider "${result.name}" tersimpan.`)
    resetForm()
    refresh()
  }

  async function doDelete(p) {
    if (!window.confirm(`Hapus provider "${p.name}"?`)) return
    const { error } = await deleteProvider(p.id)
    setMsg(error ? `Gagal menghapus: ${error}` : `Provider "${p.name}" dihapus.`)
    refresh()
  }

  async function doDefault(p) {
    const { error } = await setDefaultProvider(p.id)
    setMsg(error ? `Gagal: ${error}` : `"${p.name}" kini provider default.`)
    refresh()
  }

  async function doLoadModels(p) {
    setBusy(true)
    const { result, error } = await fetchProviderModels(p.id)
    setBusy(false)
    if (error) { setMsg(`Gagal mengambil model "${p.name}": ${error}`); return }
    setLiveModels((m) => ({ ...m, [p.id]: result.models }))
    setMsg(`${result.count} model ditemukan di "${p.name}". Pilih lewat dropdown saat edit.`)
  }

  async function doTest(p) {
    setBusy(true)
    const { result, error } = await testProvider(p.id)
    setBusy(false)
    setMsg(error ? `Tes "${p.name}" gagal: ${error}` : `Tes "${p.name}" OK — model ${result.model}, balasan: "${result.reply}"`)
  }

  return (
    <section className="card">
      <h2>Provider LLM (registry)</h2>
      <p className="hint">
        Daftarkan provider kompatibel-OpenAI atau Google. Secret <strong>tidak</strong> disimpan di sini —
        isi nama env-nya saja (mis. <code>LLM_API_KEY</code> / <code>GOOGLE_API_KEY</code>), nilai key tetap di environment server.
        Mengganti provider default langsung berlaku tanpa restart.
      </p>

      <table>
        <thead><tr><th>Nama</th><th>Jenis</th><th>Base URL</th><th>Key env</th><th>Model terisi</th><th>Default</th><th>Aksi</th></tr></thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.id}>
              <td>{p.name}{p.enabled ? '' : ' (nonaktif)'}</td>
              <td>{p.kind === 'google' ? 'Google' : 'OpenAI-compatible'}</td>
              <td>{p.base_url}</td>
              <td>{p.api_key_env} {p.has_key ? '✓' : '✗ kosong'}</td>
              <td>{CAPS.filter((c) => p.models[c]).map((c) => `${c}:${p.models[c]}`).join(', ') || '—'}</td>
              <td>{p.is_default ? '★' : ''}</td>
              <td>
                <button className="btn" onClick={() => startEdit(p)}>Edit</button>{' '}
                <button className="btn" onClick={() => doLoadModels(p)} disabled={busy}>Ambil model</button>{' '}
                <button className="btn" onClick={() => doTest(p)} disabled={busy}>Tes</button>{' '}
                {!p.is_default && <><button className="btn" onClick={() => doDefault(p)}>Jadikan default</button>{' '}</>}
                <button className="btn" onClick={() => doDelete(p)}>Hapus</button>
                {liveModels[p.id] && <div className="hint">{liveModels[p.id].length} model: {liveModels[p.id].slice(0, 6).join(', ')}{liveModels[p.id].length > 6 ? '…' : ''}</div>}
              </td>
            </tr>
          ))}
          {items.length === 0 && <tr><td colSpan={7}>Belum ada provider terdaftar. Tambahkan lewat formulir di bawah.</td></tr>}
        </tbody>
      </table>

      <h3>{editingId ? 'Edit provider' : 'Daftarkan provider baru'}</h3>
      <label className="field"><span>Nama</span>
        <input type="text" value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="google-utama" />
      </label>
      <label className="field"><span>Jenis</span>
        <select value={form.kind} onChange={(e) => setField('kind', e.target.value)}>
          <option value="google">Google (Gemini — endpoint kompatibel-OpenAI)</option>
          <option value="openai_compatible">OpenAI-compatible (base URL bebas)</option>
        </select>
      </label>
      <label className="field"><span>Base URL {form.kind === 'google' && `(kosongkan = ${meta.google_base_url || 'preset Google'})`}</span>
        <input type="text" value={form.base_url} onChange={(e) => setField('base_url', e.target.value)}
               placeholder={form.kind === 'google' ? meta.google_base_url : 'https://api.contoh.com/v1'} />
      </label>
      <label className="field"><span>Nama env API key (bukan nilai key)</span>
        <input type="text" value={form.api_key_env} onChange={(e) => setField('api_key_env', e.target.value)} placeholder="GOOGLE_API_KEY" />
      </label>

      <p className="hint">Model per kemampuan — ketik nama model, atau "Ambil model" pada baris provider lalu salin dari daftar. Kosong = kemampuan tidak dilayani provider ini.</p>
      {CAPS.map((cap) => {
        const pool = editingId ? (liveModels[editingId] || []) : []
        return (
          <label className="field" key={cap}><span>{cap}</span>
            {pool.length > 0 ? (
              <select value={form.models[cap] || ''} onChange={(e) => setModel(cap, e.target.value)}>
                <option value="">— tidak dilayani —</option>
                {pool.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            ) : (
              <input type="text" value={form.models[cap] || ''} onChange={(e) => setModel(cap, e.target.value)}
                     placeholder={form.kind === 'google' ? (meta.google_preset_models?.[cap] || '') : ''} />
            )}
          </label>
        )
      })}

      <label className="field"><span>
        <input type="checkbox" checked={form.is_default} onChange={(e) => setField('is_default', e.target.checked)} style={{ width: 'auto', minHeight: 0 }} /> Provider default
      </span></label>
      <label className="field"><span>
        <input type="checkbox" checked={form.enabled} onChange={(e) => setField('enabled', e.target.checked)} style={{ width: 'auto', minHeight: 0 }} /> Aktif
      </span></label>

      <button className="btn primary" onClick={doSave} disabled={busy}>{editingId ? 'Simpan perubahan' : 'Daftarkan provider'}</button>{' '}
      {editingId && <button className="btn" onClick={resetForm}>Batal edit</button>}
      {msg && <p className="hint" role="status">{msg}</p>}
    </section>
  )
}
