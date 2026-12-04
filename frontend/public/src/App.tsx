// @ts-nocheck
// Kanal aduan orang tua (flow PDF 01: 7.10, 7.13). Gabungan TSX PR #9 (draf, batas kirim, skema)
// dengan alur kode QR PR #11 yang sempat hilang. Tanpa akun, tanpa nama anak.
import { useEffect, useMemo, useState } from "react";
import { listBatches, createSignal } from "./api.js";
import { BatchListSchema } from "@shared/schemas";
import { PageHeader } from "@shared/ui/PageHeader";
import { guardedSubmit, checkRateLimit, markRateLimit, saveDraft, loadDraft, clearDraft } from "@shared/flowGuard";

const DRAFT = "mealqc.public.draft";

export default function App() {
  const [batches, setBatches] = useState([]);
  const [batchId, setBatchId] = useState("");
  const [gejala, setGejala] = useState("");
  const [sekolah, setSekolah] = useState("");
  const [tanggal, setTanggal] = useState("");
  const [kode, setKode] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(null);
  const [error, setError] = useState("");

  // Kode dari QR di kotak ompreng / papan sekolah: ?kode=... di tautan, atau ditempel manual.
  function applyCode(code, list = batches) {
    const c = String(code || "").trim();
    if (!c) return;
    const hit = list.find((b) => b.batch_id === c || b.batch_id.endsWith(c) || c.includes(b.batch_id));
    if (hit) { setBatchId(hit.batch_id); setSekolah(hit.school_id || ""); setTanggal(hit.tanggal || ""); setError(""); }
    else setError("Kode tidak cocok dengan kiriman yang ada. Periksa lagi atau pilih manual di bawah.");
  }

  useEffect(() => {
    const draft = loadDraft(DRAFT);
    if (draft?.gejala) setGejala(draft.gejala);
    if (draft?.sekolah) setSekolah(draft.sekolah);
    if (draft?.batchId) setBatchId(draft.batchId);
    listBatches().then(({ result }) => {
      const parsed = BatchListSchema.safeParse(result ?? {});
      if (!parsed.success) { setError("Daftar kiriman belum bisa dimuat. Coba lagi sebentar."); return; }
      setBatches(parsed.data.items);
      const fromLink = new URLSearchParams(window.location.search).get("kode");
      if (fromLink) { setKode(fromLink); applyCode(fromLink, parsed.data.items); }
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { saveDraft(DRAFT, { gejala, sekolah, batchId }); }, [gejala, sekolah, batchId]);

  const schools = useMemo(() => [...new Set(batches.map((b) => b.school_id))].sort(), [batches]);
  const visible = batches.filter((b) => (!sekolah.trim() || b.school_id === sekolah.trim()) && (!tanggal || b.tanggal === tanggal));

  async function submit(e) {
    e.preventDefault();
    if (!batchId) { setError("Pilih sekolah dan tanggal makan, atau tempel kode dari QR."); return; }
    if (gejala.trim().length < 5) { setError("Tulis keluhan singkat, minimal 5 huruf."); return; }
    const rl = checkRateLimit();
    if (!rl.ok) { setError(`Laporan Anda sudah terkirim. Tunggu ${Math.ceil(rl.waitMs / 1000)} detik untuk mengirim lagi.`); return; }
    markRateLimit();
    return guardedSubmit(sending, setSending, async () => {
      const { result, error: err, offline, status } = await createSignal(batchId, "ortu", `[Orang tua · ${sekolah || "sekolah"}] ${gejala.trim()}`);
      if (offline) { setError("Tidak tersambung. Laporan masih tersimpan di kolom, coba kirim lagi saat ada sinyal."); return; }
      if (err) { setError(status === 429 ? "Terlalu banyak laporan dalam waktu singkat. Coba lagi 30 detik lagi." : "Laporan belum terkirim. Coba lagi."); return; }
      setDone(result);
      setError("");
      clearDraft(DRAFT);
    }, () => setError("Sedang mengirim. Tunggu sebentar."));
  }

  const nomor = done ? String(done.signal_id || done.id || "").slice(-8).toUpperCase() : "";

  return (
    <div className="page">
      <PageHeader title="Kanal aduan orang tua" subtitle="Tanpa akun dan tanpa nama anak. Laporan Anda diteruskan ke petugas SPPG untuk ditindaklanjuti." />

      {done ? (
        <div className="card" role="status">
          <h2>Laporan tercatat</h2>
          <p>{"Nomor laporan: "}<strong>{nomor || "-"}</strong></p>
          <p className="hint">Simpan nomor ini bila petugas menghubungi Anda.</p>
          <button className="btn primary" onClick={() => { setDone(null); setGejala(""); }}>Kirim laporan lain</button>
        </div>
      ) : (
        <form className="card field-stack" onSubmit={(e) => void submit(e)} aria-label="Form aduan orang tua">
          <div className="field">
            <span>Kode dari QR di kotak ompreng atau papan sekolah (opsional)</span>
            <input type="text" value={kode} onChange={(e) => setKode(e.target.value)} onBlur={() => applyCode(kode)} placeholder="Tempel kode dari QR" autoComplete="off" />
            <span className="hint">Bila cocok, sekolah dan tanggal terisi otomatis.</span>
          </div>
          <div className="field">
            <span>Sekolah</span>
            <input type="text" list="daftar-sekolah" value={sekolah} onChange={(e) => { setSekolah(e.target.value); setBatchId(""); }} placeholder="SDN 05" />
            <datalist id="daftar-sekolah">{schools.map((s) => <option key={s} value={s} />)}</datalist>
          </div>
          <div className="field">
            <span>Tanggal makan</span>
            <input type="date" value={tanggal} onChange={(e) => { setTanggal(e.target.value); setBatchId(""); }} />
          </div>
          <div className="field">
            <span>Kiriman makanan</span>
            <select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">Pilih kiriman</option>
              {visible.map((b) => <option key={b.batch_id} value={b.batch_id}>{`${b.school_id} · ${b.tanggal || ""}`}</option>)}
            </select>
            {(sekolah.trim() || tanggal) && !visible.length ? <span className="hint">Tidak ada kiriman untuk sekolah dan tanggal ini. Periksa ejaan atau kosongkan tanggal.</span> : null}
          </div>
          <div className="field">
            <span>Keluhan</span>
            <textarea value={gejala} onChange={(e) => setGejala(e.target.value)} rows={4} maxLength={1000} placeholder="Contoh: anak saya mual setelah makan siang" aria-describedby="pub-hint" />
            <span id="pub-hint" className="hint">Minimal 5 huruf. Tanpa nama anak — cukup ceritakan gejala.</span>
          </div>
          {error && <p className="hint error" role="alert">{error}</p>}
          <button className="btn primary" disabled={sending}>{sending ? "Mengirim…" : "Kirim laporan"}</button>
        </form>
      )}

      <section className="card" aria-label="Kepercayaan">
        <h2>Kepercayaan & transparansi</h2>
        <p className="hint">Laporan dibaca petugas SPPG untuk ditindaklanjuti. Bila ≥3 keluhan serupa muncul dalam 24 jam, petugas medis / Dinas Kesehatan ikut memantau (F08).</p>
        <p className="hint"><strong>Satu laporan adalah sinyal awal, bukan bukti keracunan.</strong> Jangan menyimpulkan tanpa hasil petugas.</p>
      </section>
    </div>
  );
}
