import { useEffect, useState } from "react";
import {
  listProviders, createProvider, updateProvider, deleteProvider,
  setDefaultProvider, fetchProviderModels, testProvider, invalidateCache,
} from "./api.ts";
import { ProvidersListSchema, type Provider } from "@shared/schemas";

type ProvidersMeta = { google_base_url: string; google_preset_models: Record<string, unknown>; openrouter_free_models?: string[] };
type ProviderForm = Omit<Provider, "id"> & { api_key_env: string };

const CAPS = ["chat", "vision", "stt", "embed", "tts", "rerank", "router"];
const EMPTY_FORM: ProviderForm = { name: "", kind: "google", base_url: "", api_key_env: "LLM_API_KEY", models: {}, is_default: false, enabled: true };

export default function Providers() {
  const [items, setItems] = useState<Provider[]>([]);
  const [meta, setMeta] = useState<ProvidersMeta>({ google_base_url: "", google_preset_models: {}, openrouter_free_models: [] });
  const [form, setForm] = useState<ProviderForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [liveModels, setLiveModels] = useState<Record<string, Record<string, string>>>({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const { result, error } = await listProviders();
    if (error) { setMsg(`Gagal memuat provider: ${error}`); return; }
    const parsed = ProvidersListSchema.safeParse(result ?? {});
    if (!parsed.success) { setMsg("Respons provider tidak sesuai skema."); return; }
    setItems(parsed.data.items);
    setMeta({
      google_base_url: parsed.data.google_base_url ?? "",
      google_preset_models: (parsed.data.google_preset_models ?? {}) as Record<string, unknown>,
      openrouter_free_models: (parsed.data as { openrouter_free_models?: string[] }).openrouter_free_models ?? [],
    });
  }

  useEffect(() => { void refresh(); }, []);

  function setField<K extends keyof ProviderForm>(k: K, v: ProviderForm[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }
  function setModel(cap: string, v: string) {
    setForm((f) => ({ ...f, models: { ...f.models, [cap]: v } }));
  }

  function edit(p: Provider) {
    setEditingId(p.id ?? null);
    setForm({ name: p.name, kind: p.kind, base_url: p.base_url ?? "", api_key_env: p.api_key_env ?? "LLM_API_KEY", models: p.models ?? {}, is_default: p.is_default, enabled: p.enabled });
  }

  async function save() {
    setBusy(true);
    const fn = editingId ? updateProvider(String(editingId), form) : createProvider(form);
    const { error } = await fn;
    setBusy(false);
    if (error) { setMsg(`Gagal simpan: ${error}`); return; }
    setForm(EMPTY_FORM); setEditingId(null);
    await refresh();
  }

  async function del(id: number) {
    const { error } = await deleteProvider(String(id));
    if (error) { setMsg(`Gagal hapus: ${error}`); return; }
    await refresh();
  }

  async function invalidate() {
    const { result, error } = await invalidateCache();
    if (error) { setMsg(`Gagal invalidate: ${error}`); return; }
    setMsg(`Cache dibersihkan: ${(result as { removed?: number })?.removed ?? 0} entri`);
  }

  async function makeDefault(id: number) {
    const { error } = await setDefaultProvider(String(id));
    if (error) { setMsg(`Gagal set default: ${error}`); return; }
    await refresh();
  }

  async function fetchModels(id: number) {
    const { result, error } = await fetchProviderModels(String(id));
    if (error) { setMsg(`Gagal fetch models: ${error}`); return; }
    const r = result as { models?: Record<string, string> } | undefined;
    if (r?.models) setLiveModels((m) => ({ ...m, [String(id)]: r.models as Record<string, string> }));
  }

  async function testOne(id: number) {
    const { result, error } = await testProvider(String(id));
    if (error) { setMsg(`Gagal test: ${error}`); return; }
    const r = result as { ok?: boolean } | undefined;
    setMsg(r?.ok ? `Provider ${id} OK` : `Provider ${id} gagal`);
  }

  return (
    <section className="card">
      <h2>Providers</h2>
      <p className="hint">Registry provider (P1) — {meta.google_base_url || "belum ada google_base_url"}</p>
      {msg && <p className="hint" role="status">{msg}</p>}
      {items.map((p) => (
        <div key={p.id} className="card">
          <strong>{p.name}</strong> · {p.kind} {p.is_default ? "· default" : ""} {p.enabled ? "· on" : "· off"}
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button className="btn" onClick={() => edit(p)}>Ubah</button>
            <button className="btn" onClick={() => void makeDefault(p.id ?? 0)}>Jadikan default</button>
            <button className="btn" onClick={() => void fetchModels(p.id ?? 0)}>Fetch models</button>
            <button className="btn" onClick={() => void testOne(p.id ?? 0)}>Test</button>
            <button className="btn warn" onClick={() => void del(p.id ?? 0)}>Hapus</button>
          </div>
        </div>
      ))}
      <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <label className="field"><span>Nama</span><input value={form.name} onChange={(e) => setField("name", e.target.value)} /></label>
        <label className="field"><span>Kind</span><input value={form.kind} onChange={(e) => setField("kind", e.target.value)} /></label>
        {CAPS.map((c) => (
          <label key={c} className="field">
            <span>{c}</span>
            <span style={{ display: "flex", gap: 8 }}>
              <input list={c === "chat" || c === "router" ? "free-models" : undefined} value={String((form.models as Record<string, string>)[c] ?? "")} onChange={(e) => setModel(c, e.target.value)} placeholder={c === "chat" || c === "router" ? "pilih dari daftar free…" : ""} />
              {(c === "chat" || c === "router") && (
                <button type="button" className="btn" disabled={!items.length || !form.models?.chat} onClick={() => { setModel("chat", String((form.models as Record<string, string>).chat ?? "")); setModel("router", String((form.models as Record<string, string>).chat ?? "")); }}>
                  Pakai untuk NL
                </button>
              )}
            </span>
          </label>
        ))}
        <datalist id="free-models">
          {(meta.openrouter_free_models ?? []).map((m) => <option key={m} value={m} />)}
        </datalist>
        <button className="btn primary" disabled={busy}>{busy ? "Menyimpan…" : "Simpan provider"}</button>
      </form>

      <h3>Cache</h3>
      <p className="hint">Hapus cache semantik kedaluwarsa (fail-open).</p>
      <button className="btn" onClick={() => void invalidate()}>Bersihkan cache</button>
    </section>
  );
}
