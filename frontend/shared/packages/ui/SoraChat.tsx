// SoraChat — tanya SOP (F02). Memanggil POST /v1/copilot/ask.
// Kontrak UI: setiap hasil backend punya wajah sendiri (jawaban / tidak ditemukan /
// error sementara / belum aktif di server), sitasi objek dirender sebagai daftar sumber,
// dan jawaban berkategori needs_review tidak tampil seperti vonis (P4).
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, BookOpen, Check, Copy, Loader2, RotateCcw, Send, Square } from "lucide-react";

type Citation = {
  chunk_id?: string;
  doc_title?: string;
  doc_title_readable?: string;
  page?: number | string;
  quote?: string;
};

type AskOk = {
  kind: "answer" | "no_evidence";
  text: string;
  citations: Citation[];
  gate: "auto" | "needs_review";
  model: string;
  conflict: boolean;
};
type ErrKind = "dbsementara" | "korpus" | "embedding" | "auth" | "rate" | "jaringan" | "lain";
type AskErr = { kind: "error"; error: ErrKind; text: string; retry: boolean };
type AskResult = AskOk | AskErr;

type Msg = { id: number; from: "user"; text: string } | ({ id: number; from: "ai" } & AskResult);

const EXAMPLES = [
  "Bolehkah menu ini untuk siswa alergi kacang?",
  "Berapa suhu aman untuk ayam matang?",
  "Berapa lama sisa ompreng boleh disimpan?",
];

const ERR_COPY: Record<ErrKind, { title: string; hint: string; retry: boolean }> = {
  dbsementara: { title: "Layanan sedang tidak tersedia", hint: "Basis data belum menjawab. Coba lagi sebentar.", retry: true },
  korpus: { title: "SOP belum tersedia", hint: "Korpus SOP/halal belum dimuat. Hubungi admin dapur.", retry: false },
  embedding: { title: "Pencarian SOP belum aktif", hint: "Server belum punya model pencarian. Hubungi admin dapur.", retry: false },
  auth: { title: "Tanya SOP belum aktif di perangkat ini", hint: "Kunci akses tidak diterima. Hubungi admin dapur.", retry: false },
  rate: { title: "Terlalu banyak pertanyaan", hint: "Tunggu sekitar satu menit lalu coba lagi.", retry: true },
  jaringan: { title: "Tidak tersambung", hint: "Pertanyaan belum terkirim. Periksa sinyal lalu coba lagi.", retry: true },
  lain: { title: "Pertanyaan gagal dijawab", hint: "Coba lagi. Bila berulang, hubungi admin dapur.", retry: true },
};

function citeLabel(c: Citation) {
  const t = c.doc_title_readable || c.doc_title || "Dokumen";
  return c.page ? `${t} · hal. ${c.page}` : t;
}

export function useCopilot(apiKey?: string) {
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const stop = useCallback(() => abortRef.current?.abort(), []);

  async function ask(question: string, sppgId?: string): Promise<AskResult> {
    const ac = new AbortController();
    abortRef.current = ac;
    setBusy(true);
    try {
      const r = await fetch("/v1/copilot/ask", {
        method: "POST",
        signal: ac.signal,
        headers: { "Content-Type": "application/json", ...(apiKey ? { "X-Api-Key": apiKey } : {}) },
        body: JSON.stringify({ question, sppg_id: sppgId }),
      });
      const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
      const detail = String(j.detail ?? "");
      // Pesan server dipakai apa adanya, kecuali ID open-question internal (mis. "(D3)")
      // yang tidak boleh bocor ke layar kru.
      const serverMsg = typeof j.message === "string" ? j.message.replace(/\s*\(D\d+[^)]*\)/g, "") : "";

      if (!r.ok) {
        const kind: ErrKind =
          detail === "db_unavailable" ? "dbsementara"
          : detail === "corpus_unavailable" ? "korpus"
          : detail === "embedding_not_registered" ? "embedding"
          : r.status === 401 || r.status === 403 ? "auth"
          : r.status === 429 ? "rate"
          : "lain";
        const c = ERR_COPY[kind];
        // State sisi-operator memakai kalimat lokal (sudah dua bahasa); pesan server
        // hanya dipakai untuk gangguan sementara, agar layar tidak campur bahasa.
        const operatorSide = kind === "korpus" || kind === "embedding" || kind === "auth";
        return { kind: "error", error: kind, text: operatorSide ? c.hint : serverMsg || c.hint, retry: c.retry };
      }

      const rawCites = Array.isArray(j.citations) ? (j.citations as unknown[]) : [];
      const citations: Citation[] = rawCites.map((c) =>
        typeof c === "string" ? { doc_title: c } : (c as Citation),
      );
      const status = String(j.status ?? "ok");
      return {
        kind: status === "no_evidence" ? "no_evidence" : "answer",
        text: String(j.answer ?? j.text ?? ""),
        citations,
        gate: (j.gate as "auto" | "needs_review") ?? "needs_review",
        model: String(j.model ?? ""),
        conflict: Boolean(j.conflict),
      };
    } catch (e) {
      const aborted = (e as Error)?.name === "AbortError";
      return aborted
        ? { kind: "error", error: "lain", text: "Pertanyaan dihentikan.", retry: true }
        : { kind: "error", error: "jaringan", text: ERR_COPY.jaringan.hint, retry: true };
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  }

  return { ask, busy, stop };
}

export function SoraChat({ apiKey, sppgId, placeholder }: { apiKey?: string; sppgId?: string; placeholder?: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [copied, setCopied] = useState<number | null>(null);
  const { ask, busy, stop } = useCopilot(apiKey);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // State operator (korpus/embedding/auth) bukan kesalahan kru: hentikan alur tanya.
  const blocked = msgs.find(
    (m): m is Extract<Msg, { from: "ai" }> & AskErr =>
      m.from === "ai" && m.kind === "error" && !ERR_COPY[m.error].retry,
  );

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [msgs]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  async function send(text?: string) {
    const q = (text ?? input).trim();
    if (!q || busy) return;
    const id = Date.now();
    setMsgs((m) => [...m, { id, from: "user", text: q }]);
    setInput("");
    const out = await ask(q, sppgId);
    setMsgs((m) => [...m, { id: id + 1, from: "ai", ...out }]);
  }

  async function copy(id: number, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      window.setTimeout(() => setCopied(null), 1500);
    } catch { /* clipboard ditolak browser; abaikan */ }
  }

  const showExamples = msgs.length === 0;

  return (
    <div className="rounded-xl border border-outline-variant bg-surface p-3" aria-label="Tanya SOP">
      <div
        ref={listRef}
        aria-live="polite"
        aria-busy={busy}
        className="flex max-h-[320px] flex-col gap-2 overflow-y-auto"
      >
        {showExamples && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-on-surface-variant">Tanya tentang SOP dapur. Jawaban disertai sumber, atau jujur bila tidak ada.</p>
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => { setInput(ex); inputRef.current?.focus(); }}
                className="min-h-[44px] rounded-lg border border-outline-variant px-3 text-left text-sm text-on-surface"
              >
                {ex}
              </button>
            ))}
          </div>
        )}

        {msgs.map((m) => {
          if (m.from === "user") {
            return (
              <div key={m.id} className="ml-auto max-w-[85%] rounded-xl bg-primary px-3 py-2 text-sm text-on-primary">
                {m.text}
              </div>
            );
          }
          if (m.kind === "error") {
            const c = ERR_COPY[m.error];
            return (
              <div key={m.id} role="alert" className="flex flex-col gap-2 rounded-xl border border-status-error/40 bg-surface-variant px-3 py-2 text-sm">
                <span className="flex items-center gap-2 font-semibold text-on-surface">
                  <AlertTriangle size={16} aria-hidden="true" /> {c.title}
                </span>
                <span className="text-on-surface-variant">{m.text}</span>
                {m.retry && (
                  <button
                    type="button"
                    onClick={() => void send(msgs.filter((x) => x.from === "user").at(-1)?.text)}
                    className="inline-flex min-h-[44px] w-fit items-center gap-2 rounded-lg border border-outline-variant px-3 font-semibold"
                  >
                    <RotateCcw size={16} aria-hidden="true" /> Coba lagi
                  </button>
                )}
              </div>
            );
          }
          const needsReview = m.kind === "no_evidence" || m.gate === "needs_review";
          return (
            <div key={m.id} className="flex flex-col gap-2 rounded-xl border border-outline-variant px-3 py-2 text-sm">
              <p className="text-on-surface">{m.text}</p>

              {needsReview && (
                <span className="w-fit rounded-full bg-status-warn/20 px-2 py-0.5 text-xs font-semibold text-on-surface">
                  {m.kind === "no_evidence" ? "Tidak ditemukan di dokumen" : m.conflict ? "Dokumen bertentangan · perlu ditinjau" : "Perlu ditinjau"}
                </span>
              )}

              {m.citations.length > 0 && (
                <details className="text-xs text-on-surface-variant">
                  <summary className="flex min-h-[32px] cursor-pointer items-center gap-1 font-semibold">
                    <BookOpen size={14} aria-hidden="true" /> {m.citations.length} sumber
                  </summary>
                  <ol className="mt-1 list-decimal space-y-1 pl-5">
                    {m.citations.map((c, i) => (
                      <li key={c.chunk_id ?? i}>
                        <span className="font-medium text-on-surface">{citeLabel(c)}</span>
                        {c.quote ? <span className="block">{c.quote}</span> : null}
                      </li>
                    ))}
                  </ol>
                </details>
              )}

              <div className="flex items-center gap-3 text-xs text-on-surface-variant">
                {m.model ? <span>{m.model}</span> : null}
                <button
                  type="button"
                  onClick={() => void copy(m.id, m.text)}
                  className="ml-auto inline-flex min-h-[32px] items-center gap-1 font-semibold"
                >
                  {copied === m.id ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                  {copied === m.id ? "Tersalin" : "Salin"}
                </button>
              </div>
            </div>
          );
        })}

        {busy && (
          <p className="flex items-center gap-2 py-1 text-sm text-on-surface-variant" role="status">
            <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> Mencari SOP…
          </p>
        )}
      </div>

      {blocked ? null : (
        <div className="mt-3 flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              const coarse = window.matchMedia("(pointer: coarse)").matches;
              if (e.key === "Enter" && !e.shiftKey && !coarse) { e.preventDefault(); void send(); }
            }}
            rows={1}
            aria-label="Pertanyaan untuk SOP dapur"
            aria-describedby="tanya-sop-hint"
            placeholder={placeholder || "Tulis pertanyaan…"}
            className="min-h-[48px] flex-1 resize-none rounded-lg border border-outline-variant bg-transparent px-3 py-3 text-sm"
          />
          {busy ? (
            <button
              type="button"
              onClick={stop}
              aria-label="Hentikan"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-outline-variant"
            >
              <Square size={18} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void send()}
              disabled={!input.trim()}
              aria-label="Kirim"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary disabled:opacity-40"
            >
              <Send size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {blocked ? null : (
        <p id="tanya-sop-hint" className="mt-2 text-xs text-on-surface-variant">
          {navigator.onLine
            ? "Jawaban dari dokumen SOP; tanpa dokumen yang cocok, kami katakan tidak ditemukan."
            : "Offline: pertanyaan tidak diantre — SOP butuh jaringan."}
        </p>
      )}
    </div>
  );
}
