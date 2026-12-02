// Registry provider (P1). Nilai kunci API hanya nama env (`api_key_env`),
// tidak pernah nilai rahasia. Cache dipindah ke Operasional agar tidak duplikat.
import { useEffect, useState } from "react";
import {
  createProvider, deleteProvider, fetchProviderModels, listProviders,
  setDefaultProvider, testProvider, updateProvider,
} from "./api";
import { ProvidersListSchema, type Provider } from "@shared/schemas";
import { Empty, Feedback, Tag, useAction } from "./lib/action";

type ProvidersMeta = { google_base_url: string; openrouter_free_models?: string[] };
type ProviderForm = Omit<Provider, "id"> & { api_key_env: string };

const CAPS = ["chat", "vision", "stt", "embed", "tts", "rerank", "router"];
const EMPTY_FORM: ProviderForm = {
  name: "", kind: "google", base_url: "", api_key_env: "LLM_API_KEY",
  models: {}, is_default: false, enabled: true,
};

export default function Providers() {
  const [items, setItems] = useState<Provider[]>([]);
  const [meta, setMeta] = useState<ProvidersMeta>({ google_base_url: "", openrouter_free_models: [] });
  const [form, setForm] = useState<ProviderForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [liveModels, setLiveModels] = useState<Record<string, Record<string, string>>>({});
  const act = useAction();

  async function refresh() {
    await act.run(async () => {
      const r = await listProviders();
      if (!r.error) {
        const parsed = ProvidersListSchema.safeParse(r.result ?? {});
        if (parsed.success) {
          setItems(parsed.data.items);
          setMeta({
            google_base_url: parsed.data.google_base_url ?? "",
            openrouter_free_models: (parsed.data as { openrouter_free_models?: string[] }).openrouter_free_models ?? [],
          });
        }
      }
      return r;
    }, "Daftar provider dimuat.");
  }

  useEffect(() => { void refresh(); }, []);

  function setModel(cap: string, v: string) {
    setForm((f) => ({ ...f, models: { ...f.models, [cap]: v } }));
  }

  function edit(p: Provider) {
    setEditingId(p.id ?? null);
    setForm({
      name: p.name, kind: p.kind, base_url: p.base_url ?? "",
      api_key_env: p.api_key_env ?? "LLM_API_KEY", models: p.models ?? {},
      is_default: p.is_default, enabled: p.enabled,
    });
  }

  async function save() {
    const body = form;
    await act.run(async () => {
      const r = editingId ? await updateProvider(String(editingId), body) : await createProvider(body);
      if (!r.error) {
        setForm(EMPTY_FORM);
        setEditingId(null);
        const l = await listProviders();
        const parsed = ProvidersListSchema.safeParse(l.result ?? {});
        if (!l.error && parsed.success) setItems(parsed.data.items);
      }
      return r;
    }, editingId ? "Provider diperbarui." : "Provider terdaftar.");
  }

  async function actOn(id: number, fn: () => Promise<{ error?: string }>, okMsg: string) {
    await act.run(async () => {
      const r = await fn();
      if (!r.error) await refresh();
      return r;
    }, okMsg);
  }

  async function models(id: number) {
    await act.run(async () => {
      const r = await fetchProviderModels(String(id));
      const res = r.result as { models?: Record<string, string> } | undefined;
      if (!r.error && res?.models) setLiveModels((m) => ({ ...m, [String(id)]: res.models as Record<string, string> }));
      return r;
    }, "Daftar model provider diambil.");
  }

  return (
    <section className="card">
      <div className="row">
        <h2 style={{ margin: 0 }}>Providers</h2>
        <button className="btn" style={{ marginLeft: "auto" }} onClick={() => void refresh()}>Muat ulang</button>
      </div>
      <p className="hint" style={{ marginTop: 4 }}>
        Base URL [OI]-compatible: <span className="mono">{meta.google_base_url || "belum dikonfigurasi"}</span>
      </p>
      <Feedback state={act.state} />

      {items.length === 0 && <Empty>Belum ada provider terdaftar — semua inferensi AI akan ditolak.</Empty>}
      {items.length > 0 && (
        <div className="table-scroll" style={{ marginTop: 10 }}>
          <table>
            <thead><tr><th>Nama</th><th>Kind</th><th>Modalitas</th><th>Status</th><th /></tr></thead>
            <tbody>
              {items.map((p) => {
                const id = p.id ?? 0;
                const caps = Object.keys(p.models ?? {});
                return (
                  <tr key={id}>
                    <td><strong>{p.name}</strong><div className="mono hint" style={{ margin: 0 }}>{p.api_key_env}</div></td>
                    <td>{p.kind}</td>
                    <td className="mono">{caps.length ? caps.join(", ") : "—"}</td>
                    <td>
                      <div className="row" style={{ gap: 4 }}>
                        {p.is_default && <Tag tone="ok">default</Tag>}
                        <Tag tone={p.enabled ? "ok" : "queued"}>{p.enabled ? "aktif" : "nonaktif"}</Tag>
                      </div>
                    </td>
                    <td>
                      <div className="row" style={{ gap: 4, justifyContent: "flex-end" }}>
                        <button className="btn" onClick={() => edit(p)}>Ubah</button>
                        <button className="btn" onClick={() => void actOn(id, () => setDefaultProvider(String(id)), "Provider jadi default.")}>Jadikan default</button>
                        <button className="btn" onClick={() => void models(id)}>Ambil model</button>
                        <button className="btn" onClick={() => void actOn(id, () => testProvider(String(id)), "Uji provider selesai.")}>Uji</button>
                        <button className="btn danger" onClick={() => void actOn(id, () => deleteProvider(String(id)), "Provider dihapus.")}>Hapus</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {Object.entries(liveModels).map(([id, models]) => (
        <p key={id} className="hint mono" style={{ margin: "6px 0 0" }}>
          model {id.slice(0, 8)}…: {Object.entries(models).map(([k, v]) => `${k}=${v}`).join(" · ")}
        </p>
      ))}

      <h3>{editingId ? "Ubah provider" : "Daftarkan provider"}</h3>
      <div className="grid grid-2">
        <div>
          <label className="field" htmlFor="pv-name"><span>Nama</span>
            <input id="pv-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="mis. google-utama" /></label>
          <label className="field" htmlFor="pv-kind"><span>Kind</span>
            <input id="pv-kind" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} /></label>
          <label className="field" htmlFor="pv-base"><span>Base URL</span>
            <input id="pv-base" value={form.base_url} onChange={(e) => setForm({ ...form, base_url: e.target.value })} placeholder="https://…/v1" /></label>
          <label className="field" htmlFor="pv-key"><span>Nama env kunci API</span>
            <input id="pv-key" value={form.api_key_env} onChange={(e) => setForm({ ...form, api_key_env: e.target.value })} placeholder="LLM_API_KEY" /></label>
        </div>
        <div>
          {CAPS.map((c) => (
            <label key={c} className="field" htmlFor={`pv-cap-${c}`}>
              <span>{c}</span>
              <div className="row" style={{ gap: 6 }}>
                <input
                  id={`pv-cap-${c}`}
                  list={c === "chat" || c === "router" ? "free-models" : undefined}
                  value={String((form.models as Record<string, string>)[c] ?? "")}
                  onChange={(e) => setModel(c, e.target.value)}
                  placeholder={c === "chat" || c === "router" ? "pilih dari daftar free…" : "nama model"}
                />
                {(c === "chat" || c === "router") && (
                  <button
                    type="button"
                    className="btn"
                    disabled={!form.models?.chat}
                    onClick={() => setModel("router", String((form.models as Record<string, string>).chat ?? ""))}
                  >
                    Samakan dengan chat
                  </button>
                )}
              </div>
            </label>
          ))}
        </div>
      </div>
      <datalist id="free-models">
        {(meta.openrouter_free_models ?? []).map((m) => <option key={m} value={m} />)}
      </datalist>
      <div className="row">
        <button className="btn primary" onClick={() => void save()} disabled={act.busy || !form.name}>
          {editingId ? "Simpan perubahan" : "Daftarkan provider"}
        </button>
        {editingId && <button className="btn" onClick={() => { setEditingId(null); setForm(EMPTY_FORM); }}>Batal</button>}
      </div>
    </section>
  );
}
