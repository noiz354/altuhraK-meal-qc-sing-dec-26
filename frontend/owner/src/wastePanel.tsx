import { useState } from "react";
import type { WasteCard } from "./wastePanelApi";

export function WasteCardView({ card }: { card: WasteCard }) {
  const isNull = card.sisa_pct === null;
  const pct = card.sisa_pct ?? 0;
  return (
    <article className="card" data-testid={`o01-card-${card.kuadran}`} aria-label={`Kartu bukti ${card.kuadran}`}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <h3>{card.kuadran}</h3>
        <span className={`badge ${card.status === "sinyal" ? "warn" : card.status === "belum_dicatat" ? "" : "ok"}`}>
          {card.label}
        </span>
      </header>
      {isNull ? (
        <p>belum dicatat. Sisa tercatat setelah sekolah mengisi Q1-Q4.</p>
      ) : (
        <p>
          <strong>{Number(card.sisa_pct).toFixed(1)}%</strong>
          <span className="qbar" aria-hidden="true"><i style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} /></span>
        </p>
      )}
      <dl>
        <dt>Confidence</dt>
        <dd>{card.confidence === null ? "null (input manual)" : card.confidence}</dd>
        {card.confidence === null && card.alasan_confidence_null && (
          <>
            <dt>Alasan confidence null</dt>
            <dd>{card.alasan_confidence_null}</dd>
          </>
        )}
        <dt>Bukti</dt>
        <dd>{card.bukti.length ? card.bukti.join(", ") : "—"}</dd>
        <dt>Verifikasi</dt>
        <dd>{card.verifikasi}</dd>
        {card.needs_review && (
          <>
            <dt>Review</dt>
            <dd>needs_review · {card.alasan_review || "bukti_foto_tidak_ada"}</dd>
          </>
        )}
        {card.status === "sinyal" && <dd>Sinyal, bukan bukti selera</dd>}
      </dl>
    </article>
  );
}

export function WastePanel({ batchId, panel, loading, error }: {
  batchId: string | null;
  panel: { cards: WasteCard[]; status: string } | null;
  loading: boolean;
  error: string | null;
}) {
  if (!batchId) return <p className="hint">Pilih batch untuk melihat bukti sisa.</p>;
  if (loading) return <p className="hint">Memuat bukti sisa…</p>;
  if (error) return <p className="hint" role="alert">Gagal memuat sisa. Coba lagi.</p>;
  if (!panel) return <p className="hint">Belum ada data sisa kiriman ini.</p>;
  return (
    <div
      className="grid"
      data-testid="o01-panel"
      style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
      aria-label="Panel evidence O01"
    >
      {panel.cards.map((c) => (
        <WasteCardView key={c.kuadran} card={c} />
      ))}
    </div>
  );
}

export function WastePredictionCard({ pred, loading, error, disabled }: {
  pred: { prediksi: Record<string, { p10: number; p50: number; p90: number }> | null; alasan_prediksi_null?: string; model_id?: string; label?: string; sumber_data: string } | null;
  loading: boolean;
  error: string | null;
  disabled: boolean;
}) {
  const [show, setShow] = useState(false);
  if (disabled || (!loading && !pred && !error)) {
    return (
      <div className="card" data-testid="o01-predictor-disabled">
        <h3>Prediksi sisa</h3>
        <p className="hint">Prediktor belum aktif untuk batch ini.</p>
      </div>
    );
  }
  if (loading) return <p className="hint">Memuat prediksi…</p>;
  if (error) return <p className="hint" role="alert">Prediksi belum bisa dilihat. Coba lagi.</p>;
  if (!pred) return null;
  if (pred.prediksi === null) {
    return (
      <div className="card" data-testid="o01-predictor-null">
        <h3>Prediksi sisa</h3>
        <p className="hint">Prediksi belum tersedia ({pred.alasan_prediksi_null || "prediktor_belum_terdaftar"}). Tanpa fallback diam-diam.</p>
        <p>Sumber data: {pred.sumber_data}</p>
      </div>
    );
  }
  return (
    <div className="card" data-testid="o01-predictor">
      <header style={{ display: "flex", justifyContent: "space-between" }}>
        <h3>Prediksi sisa</h3>
        <span className="badge warn">{pred.label || "Prediksi saran, bukan fakta"}</span>
      </header>
      <button className="btn" onClick={() => setShow(!show)} aria-expanded={show}>
        {show ? "Sembunyikan" : "Lihat p10/p50/p90"}
      </button>
      {show && (
        <table>
          <thead><tr><th>Kuadran</th><th>p10</th><th>p50</th><th>p90</th></tr></thead>
          <tbody>
            {Object.entries(pred.prediksi).map(([k, v]) => (
              <tr key={k}><td>{k}</td><td>{v.p10}</td><td>{v.p50}</td><td>{v.p90}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="hint">Sumber data: {pred.sumber_data} · Model: {pred.model_id || "-"}</p>
    </div>
  );
}

export function WasteTrendChart({ points }: { points: Array<{ tanggal: string; q1: number | null; q2: number | null; q3: number | null; q4: number | null; n: number }> }) {
  if (!points.length) return <p className="hint">Belum ada data tren.</p>;
  return (
    <div data-testid="o01-trend">
      <table>
        <thead><tr><th>Tanggal</th><th>Q1</th><th>Q2</th><th>Q3</th><th>Q4</th><th>n</th></tr></thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.tanggal}>
              <td>{p.tanggal}</td>
              <td>{p.q1 === null ? "null" : p.q1}</td>
              <td>{p.q2 === null ? "null" : p.q2}</td>
              <td>{p.q3 === null ? "null" : p.q3}</td>
              <td>{p.q4 === null ? "null" : p.q4}</td>
              <td>{p.n}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">Hari tanpa data bernilai null, bukan 0.</p>
    </div>
  );
}
