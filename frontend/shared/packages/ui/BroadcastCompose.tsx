// BroadcastCompose — pola adopsi Civic-Connect AdminBroadcastPage: compose + preview.
// ~50 lines. onPublish dipanggil bila form valid.
import { useState } from "react";

export function useBroadcast(apiKey?: string) {
  const [publishing, setPublishing] = useState(false);
  const [last, setLast] = useState<{ count: number } | null>(null);
  const [err, setErr] = useState("");
  async function publishBroadcast(title: string, pesan: string, schoolIds?: string[]) {
    setPublishing(true); setErr("");
    try {
      const r = await fetch("/v1/broadcasts", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(apiKey ? { "X-Api-Key": apiKey } : {}) },
        body: JSON.stringify({ title, pesan, school_ids: schoolIds }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.detail || "gagal");
      setLast(j);
      return j;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "gagal");
      throw e;
    } finally { setPublishing(false); }
  }
  return { publishBroadcast, publishing, last, err };
}

export function useBroadcastStream(onMsg?: (m: { pesan: string }) => void) {
  // Poll SSE existing /v1/siswa/alerts/events bila available; koordinator harus consume ticket.
  // Fallback ringan: placeholder hook agar komponen bisa subscribe tanpa rename.
  const [open, setOpen] = useState(false);
  return { open, setOpen };
}

export function BroadcastCompose({ apiKey, onPublish }: { apiKey?: string; onPublish?: (r: { count: number }) => void }) {
  const [title, setTitle] = useState("");
  const [msg, setMsg] = useState("");
  const { publishBroadcast, publishing, last, err } = useBroadcast(apiKey);
  const ok = title.trim().length > 0 && msg.trim().length > 0;
  const send = async () => {
    const r = await publishBroadcast(title, msg);
    onPublish?.(r);
  };
  return (
    <div className="card">
      <label className="field"><span>Judul broadcast</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Menu Jumat diganti ikan" />
      </label>
      <label className="field"><span>Isi</span>
        <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={3} placeholder="Isi broadcast ke semua sekolah…" />
      </label>
      <div className="card" aria-label="Preview" style={{ background: "var(--card,#fff)" }}>
        <strong>Preview warga:</strong> {title || "—"} — {msg || "—"}
      </div>
      <button className="btn primary" disabled={!ok || publishing} onClick={() => void send()}>{publishing ? "Mengirim…" : "Kirim broadcast"}</button>
      {last ? <p className="hint" role="status">Terkirim ke {last.count} sekolah.</p> : null}
      {err ? <p className="hint error" role="alert">{err}</p> : null}
    </div>
  );
}
