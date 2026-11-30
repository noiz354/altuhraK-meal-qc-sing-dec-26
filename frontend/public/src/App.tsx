import { useEffect, useState } from "react";
import { listBatches, createSignal } from "./api.js";
import { BatchListSchema, type Batch } from "@shared/schemas";
import { BatchIdSchema } from "@shared/forms";
import { guardedSubmit, checkRateLimit, markRateLimit, saveDraft, loadDraft, clearDraft } from "@shared/flowGuard";

export default function App() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchId, setBatchId] = useState("");
  const [gejala, setGejala] = useState("");
  const [sekolah, setSekolah] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<{ signal_id?: string; id?: string } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listBatches().then(({ result }) => {
      const parsed = BatchListSchema.safeParse(result ?? {});
      if (parsed.success) setBatches(parsed.data.items);
    }).catch(() => {});
    // P1: restore draft aduan (gejala/sekolah/batchId) agar tidak hilang saat navigasi
    const draft = loadDraft<{ gejala?: string; sekolah?: string; batchId?: string }>("mealqc.public.draft");
    if (draft?.gejala) setGejala(draft.gejala);
    if (draft?.sekolah) setSekolah(draft.sekolah);
    if (draft?.batchId) setBatchId(draft.batchId);
  }, []);

  useEffect(() => { saveDraft("mealqc.public.draft", { gejala, sekolah, batchId }); }, [gejala, sekolah, batchId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const batchParsed = BatchIdSchema.safeParse(batchId);
    if (!batchParsed.success || !gejala.trim()) { setError("Pilih batch dan tulis laporan."); return; }
    // P2: client rate limit 30 dtk per submit per device (spam publik)
    const rl = checkRateLimit();
    if (!rl.ok) { setError(`Anda sudah kirim laporan — tunggu ${Math.ceil(rl.waitMs / 1000)} dtk lagi.`); return; }
    markRateLimit();
    return guardedSubmit(sending, setSending, async () => {
      const { result, error } = await createSignal(batchParsed.data, "ortu", `[${sekolah || "sekolah"}] ${gejala.trim()}`);
      if (error) { setError(error); return; }
      setDone(result as { signal_id?: string; id?: string });
      setError("");
      clearDraft("mealqc.public.draft");
    }, () => setError("Sedang mengirim… ditunggu dulu."));
  }

  return (
    <div className="page">
      <h1>Kanal aduan orang tua</h1>
      <p className="hint">Tanpa akun. Laporan Anda diteruskan ke petugas SPPG untuk ditindaklanjuti.</p>

      {done ? (
        <div className="card" role="status">
          <h2>Laporan tercatat</h2>
          <p>Signal ID: <strong>{done.signal_id || done.id || "—"}</strong></p>
          <p className="hint">ID ini dipakai petugas untuk tindak lanjut.</p>
          <button className="btn primary" onClick={() => { setDone(null); setGejala(""); setSekolah(""); }}>Kirim laporan lain</button>
        </div>
      ) : (
        <form className="card" onSubmit={(e) => void submit(e)}>
          <label className="field">
            <span>Batch / sekolah</span>
            <select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">— pilih —</option>
              {batches.map((b) => (
                <option key={b.batch_id} value={b.batch_id}>{b.school_id} · {b.batch_id}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Sekolah (opsional)</span>
            <input type="text" value={sekolah} onChange={(e) => setSekolah(e.target.value)} placeholder="SDN 05" />
          </label>
          <label className="field">
            <span>Gejala / keluhan</span>
            <textarea value={gejala} onChange={(e) => setGejala(e.target.value)} rows={4} placeholder="Contoh: anak saya mual setelah makan siang" />
          </label>
          {error && <p className="hint" role="alert">{error}</p>}
          <button className="btn primary" disabled={sending}>{sending ? "Mengirim…" : "Kirim laporan"}</button>
        </form>
      )}

      <p className="hint">Sinyal masuk triase (F08) — cluster ≥3 gejala sama dalam 24 jam → dipantau dinas.</p>
    </div>
  );
}
