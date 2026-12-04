import { useState } from "react";
import type { WasteCard } from "./wastePanelApi";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Badge } from "@shared/ui/shadcn/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@shared/ui/shadcn/data";
import { Button } from "@shared/ui/shadcn/button";
import { Skeleton } from "@shared/ui/shadcn/feedback";

export function WasteCardView({ card }: { card: WasteCard }) {
  const isNull = card.sisa_pct === null;
  const pct = card.sisa_pct ?? 0;
  return (
    <Card data-testid={`o01-card-${card.kuadran}`} aria-label={`Kartu bukti ${card.kuadran}`}>
      <CardHeader>
        <CardTitle>{card.kuadran}</CardTitle>
        <CardDescription>
          <span className={`badge ${card.status === "sinyal" ? "warn" : card.status === "belum_dicatat" ? "" : "ok"}`}>
            {card.label}
          </span>
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isNull ? (
          <p>belum dicatat. Sisa tercatat setelah sekolah mengisi Q1-Q4.</p>
        ) : (
          <p>
            <strong>{Number(card.sisa_pct).toFixed(1)}%</strong>
            <span className="qbar" aria-hidden="true">
              {/* PRIMITIVE-ALLOW: lebar dinamis runtime, tidak bisa di Tailwind statis */}
              <i style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
            </span>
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
      </CardContent>
    </Card>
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
      className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      data-testid="o01-panel"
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
      <Card data-testid="o01-predictor-disabled">
        <CardHeader>
          <CardTitle>Prediksi sisa</CardTitle>
          <CardDescription>Prediktor belum aktif untuk batch ini.</CardDescription>
        </CardHeader>
      </Card>
    );
  }
  if (loading) return <Skeleton className="h-16 w-full" aria-label="Memuat prediksi" />;
  if (error) return <p className="hint" role="alert">Prediksi belum bisa dilihat. Coba lagi.</p>;
  if (!pred) return null;
  if (pred.prediksi === null) {
    return (
      <Card data-testid="o01-predictor-null">
        <CardHeader>
          <CardTitle>Prediksi sisa</CardTitle>
          <CardDescription>Prediksi belum tersedia ({pred.alasan_prediksi_null || "prediktor_belum_terdaftar"}). Tanpa fallback diam-diam.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="hint">Sumber data: {pred.sumber_data}</p>
        </CardContent>
      </Card>
    );
  }
  return (
    <Card data-testid="o01-predictor">
      <CardHeader>
        <CardTitle>Prediksi sisa</CardTitle>
        <CardDescription>
          <Badge variant="secondary">{pred.label || "Prediksi saran, bukan fakta"}</Badge>
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
      <Button variant="secondary" onClick={() => setShow(!show)} aria-expanded={show}>
        {show ? "Sembunyikan" : "Lihat p10/p50/p90"}
      </Button>
      {show && (
        <Table>
          <TableHeader>
            <TableRow><TableHead>Kuadran</TableHead><TableHead>p10</TableHead><TableHead>p50</TableHead><TableHead>p90</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {Object.entries(pred.prediksi).map(([k, v]) => (
              <TableRow key={k}><TableCell>{k}</TableCell><TableCell className="tnum">{v.p10}</TableCell><TableCell className="tnum">{v.p50}</TableCell><TableCell className="tnum">{v.p90}</TableCell></TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <p className="hint">Sumber data: {pred.sumber_data} · Model: {pred.model_id || "-"}</p>
      </CardContent>
    </Card>
  );
}

export function WasteTrendChart({ points }: { points: Array<{ tanggal: string; q1: number | null; q2: number | null; q3: number | null; q4: number | null; n: number }> }) {
  if (!points.length) return <p className="hint">Belum ada data tren.</p>;
  return (
    <div data-testid="o01-trend">
      <Table>
        <TableHeader>
          <TableRow><TableHead>Tanggal</TableHead><TableHead>Q1</TableHead><TableHead>Q2</TableHead><TableHead>Q3</TableHead><TableHead>Q4</TableHead><TableHead>n</TableHead></TableRow>
        </TableHeader>
        <TableBody>
          {points.map((p) => (
            <TableRow key={p.tanggal}>
              <TableCell>{p.tanggal}</TableCell>
              <TableCell className="tnum">{p.q1 === null ? "null" : p.q1}</TableCell>
              <TableCell className="tnum">{p.q2 === null ? "null" : p.q2}</TableCell>
              <TableCell className="tnum">{p.q3 === null ? "null" : p.q3}</TableCell>
              <TableCell className="tnum">{p.q4 === null ? "null" : p.q4}</TableCell>
              <TableCell className="tnum">{p.n}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="hint">Hari tanpa data bernilai null, bukan 0.</p>
    </div>
  );
}
