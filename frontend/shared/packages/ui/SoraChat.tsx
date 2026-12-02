// SoraChat — pola adopsi Barangay Ate Sora ke Meal QC: bubble + composer Mic/Send.
// Memanggil POST /v1/copilot/ask (F02). D3 korpus kosong -> 503 jujur.
import { useState } from "react";

type Msg = { from: "user" | "ai"; text: string; cite?: string };

export function useCopilot(apiKey?: string) {
  const [busy, setBusy] = useState(false);
  async function ask(question: string, sppgId?: string) {
    setBusy(true);
    try {
      const r = await fetch("/v1/copilot/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(apiKey ? { "X-Api-Key": apiKey } : {}) },
        body: JSON.stringify({ question, sppg_id: sppgId }),
      });
      const j = (await r.json()) as Record<string, unknown>;
      if (r.status === 503) return { honest: true as const, answer: "Layanan tanya SOP sementara tidak tersedia, korpus belum ada. Coba lagi nanti." };
      if (r.status === 401 || r.status === 403) return { honest: true, answer: "Tanya SOP belum aktif di perangkat ini. Hubungi admin dapur." };
      if (!r.ok) return { honest: true, answer: String(j.detail || "Gagal bertanya. Coba lagi.").replace(/_/g, " ") };
      const cites = Array.isArray(j.citations) ? (j.citations as string[]) : [];
      return { honest: false, answer: String(j.answer || j.text || ""), cite: cites[0] };
    } catch {
      return { honest: true, answer: "Tidak tersambung, pertanyaan tidak bisa dikirim. Hubungi dapur bila mendesak." };
    } finally { setBusy(false); }
  }
  return { ask, busy };
}

export function SoraChat({ apiKey, sppgId, placeholder }: { apiKey?: string; sppgId?: string; placeholder?: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "ai", text: "Halo! Tanya SOP dapur di sini. Jawaban selalu bersitasi atau jujur bila korpus belum ada." }]);
  const [input, setInput] = useState("");
  const { ask, busy } = useCopilot(apiKey);
  const send = async () => {
    const q = input.trim();
    if (!q) return;
    setMsgs((m) => [...m, { from: "user", text: q }]);
    setInput("");
    const out = await ask(q, sppgId);
    setMsgs((m) => [...m, { from: "ai", text: out.answer, cite: out.cite }]);
  };
  return (
    <div className="card" aria-label="Tanya SOP">
      <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 320, overflowY: "auto" }}>
        {msgs.map((m, i) => (
          <div key={i} style={{ alignSelf: m.from === "user" ? "flex-end" : "flex-start", maxWidth: "85%", padding: "8px 12px", borderRadius: 12, background: m.from === "user" ? "var(--primary,#2563EB)" : "var(--muted,#e2e8f0)", color: m.from === "user" ? "var(--on-primary,#fff)" : "var(--fg,#0f172a)", fontSize: 14 }}>
            {m.text}
            {m.cite ? <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>Sumber: {m.cite}</div> : null}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={2} aria-label="Pertanyaan untuk SOP dapur" placeholder={placeholder || "Contoh: bolehkah menu ini untuk siswa alergi kacang?"} style={{ flex: 1, minWidth: 0, minHeight: 48 }} />
        <button className="btn primary" disabled={busy || !input.trim()} onClick={() => void send()} style={{ minHeight: 48 }}>{busy ? "…" : "Kirim"}</button>
      </div>
      <p className="hint">{navigator.onLine ? "Tanya SOP butuh jaringan. Jawaban selalu bersitasi atau jujur bila korpus belum ada." : "Offline: pertanyaan tidak diantre, jaringan dibutuhkan untuk RAG."}</p>
    </div>
  );
}
