import { useState } from "react";
import { fetchSupplierObservation } from "./api.js";
import type { SupplierObservation } from "./api.ts";

// AT-12 Slice 3: dashboard supplier + kartu alert variance.
// Hanya tampil bila VITE_AT12_SUPPLIER=1 (flag fraud_detection OFF default).
// Label wajib "Eksperimen · data simulasi" + "indikasi, perlu verifikasi" (bukan fraud).

type Obs = SupplierObservation;

export function SupplierDashboard() {
  const [supplierId, setSupplierId] = useState("");
  const [hargaPorsi, setHargaPorsi] = useState("");
  const [hargaPasar, setHargaPasar] = useState("");
  const [obs, setObs] = useState<Obs | null>(null);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const load = async () => {
    if (!supplierId.trim()) return;
    setLoading(true);
    setMsg("");
    try {
      const r = await fetchSupplierObservation(supplierId.trim(), {
        harga_per_porsi: hargaPorsi ? Number(hargaPorsi) : undefined,
        harga_pasar: hargaPasar ? Number(hargaPasar) : undefined,
      }) as { observasi: Obs };
      setObs(r.observasi);
    } catch {
      setMsg("Data supplier belum bisa ditampilkan. Coba lagi.");
      setObs(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="card" aria-label="Skor supplier (observasi)">
      <h2>Skor supplier — observasi (Eksperimen · data simulasi)</h2>
      <p className="hint">Skor adalah observasi, bukan vonis. Supplier tidak divonis buruk otomatis.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <label>
          ID supplier
          <input
            aria-label="ID supplier"
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            placeholder="mis. SUP-001"
          />
        </label>
        <label>
          Harga per porsi (Rp, opsional)
          <input aria-label="Harga per porsi" inputMode="numeric" value={hargaPorsi} onChange={(e) => setHargaPorsi(e.target.value)} />
        </label>
        <label>
          Indeks pasar/kontrak (Rp, opsional)
          <input aria-label="Harga pasar" inputMode="numeric" value={hargaPasar} onChange={(e) => setHargaPasar(e.target.value)} />
        </label>
        <button className="btn primary" disabled={!supplierId.trim() || loading} type="submit">
          {loading ? "Memuat…" : "Lihat skor"}
        </button>
      </form>
      {msg && <p className="hint" role="status">{msg}</p>}
      {obs && obs.status === "insufficient_data" && (
        <p role="status">Data belum cukup ({obs.jumlah_evals} riwayat). Butuh {obs.jumlah_evals} dari ambang — bukan skor rendah.</p>
      )}
      {obs && obs.status === "ok" && (
        <>
          <p><strong>Skor observasi:</strong> {obs.skor} / 100 · keyakinan {obs.confidence.toFixed(2)} · basis: observasi</p>
          <p className="hint">Fitur pendukung: riwayat pengiriman {obs.fitur.riwayat_pengiriman} · komplain {obs.fitur.komplain} · model {obs.model.id} · NDCG@5 {obs.model.ndcg_at_5.toFixed(2)}</p>
          {obs.harga && obs.harga.prediksi !== null && (
            <p className="hint">Prediksi harga/porsi: {obs.harga.prediksi} (rentang {obs.harga.q10}–{obs.harga.q90}, error terukur {obs.harga.measured_error})</p>
          )}
          {obs.alert && (
            <div className="mini-alert" role="status">
              <strong>{obs.alert.label}</strong> · variance {obs.alert.variance_pct}% vs indeks pasar
              <p className="hint">{obs.alert.detail}</p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
