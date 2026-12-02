// Detail & triase batch terpilih — P1 dari audit screenshot 2026-12-02.
// Menggantikan onDetail/onTriage + dump mentah + "Gagal memuat…".
// Pola sama dengan WasteDecisionPanel: auto-load saat batch ganti, Skeleton,
// Alert + Retry, empty state, error via toUserMessage, komponen repo yang ada.
import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Badge } from "@shared/ui/shadcn/card";
import { Button } from "@shared/ui/shadcn/button";
import { Alert, AlertTitle, AlertDescription } from "@shared/ui/shadcn/feedback";
import { Skeleton } from "@shared/ui/shadcn/feedback";
import { Table, TableBody, TableRow, TableHead, TableCell } from "@shared/ui/shadcn/data";
import { getBatch, getTriage } from "./api.ts";
import { toUserMessage } from "./wasteDecisions";

interface BatchDetail {
  batch_id: string; sppg_id?: string; school_id?: string; tanggal?: string;
  porsi?: number; status?: string; jumlah_diterima?: number | null;
  jumlah_dibalikin?: number | null;
}

interface Triage {
  batch_id: string; category?: string | null; confidence?: number | null;
  evidence?: string[]; gate?: string; note?: string;
}

const GATE_LABEL: Record<string, string> = { auto: "Bisa dipakai", needs_review: "Perlu ditinjau" };

interface Props {
  batchId: string | null;
  schoolLabel: (id: string) => string;
}

export function WasteBatchDetailPanel({ batchId, schoolLabel }: Props) {
  const [detail, setDetail] = useState<BatchDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [triage, setTriage] = useState<Triage | null>(null);
  const [triageLoading, setTriageLoading] = useState(false);
  const [triageError, setTriageError] = useState<string | null>(null);

  const load = () => {
    if (!batchId) return;
    setDetailLoading(true);
    setDetailError(null);
    setTriageLoading(true);
    setTriageError(null);
    (getBatch(batchId) as Promise<BatchDetail>)
      .then((j) => { setDetail(j); setDetailLoading(false); })
      .catch((e) => { setDetail(null); setDetailError(toUserMessage(e)); setDetailLoading(false); });
    (getTriage(batchId) as Promise<Triage>)
      .then((j) => { setTriage(j); setTriageLoading(false); })
      .catch((e) => { setTriage(null); setTriageError(toUserMessage(e)); setTriageLoading(false); });
  };
  useEffect(load, [batchId]);

  if (!batchId) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Detail &amp; triase batch terpilih</CardTitle>
          <CardDescription>Pilih batch untuk melihat detail dan triase AI.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const loading = detailLoading || triageLoading;
  const copied = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch { /* abaikan: clipboard tidak tersedia */ }
  };

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>
            Detail &amp; triase · {detail?.school_id ? schoolLabel(detail.school_id) : "…"}
          </CardTitle>
          <CardDescription>
            Batch {batchId}{" "}
            <Button variant="ghost" size="sm" onClick={() => void copied(batchId)}>
              Salin ID
            </Button>
          </CardDescription>
        </div>
        {detail?.status && <Badge variant="secondary">{detail.status}</Badge>}
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-2">
        <section aria-label="Detail batch">
          <h3 className="mb-2 font-medium">Detail batch</h3>
          {detailLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : detailError ? (
            <Alert variant="destructive">
              <AlertTitle>Detail tidak dapat dimuat</AlertTitle>
              <AlertDescription>
                {detailError}{" "}
                <Button variant="ghost" onClick={load}>
                  Coba lagi
                </Button>
              </AlertDescription>
            </Alert>
          ) : detail ? (
            <Table>
              <TableBody>
                {[
                  ["Sekolah", detail.school_id ? schoolLabel(detail.school_id) : "-"],
                  ["Tanggal", detail.tanggal ?? "-"],
                  ["Porsi", detail.porsi != null ? String(detail.porsi) : "-"],
                  ["Diterima", detail.jumlah_diterima != null ? String(detail.jumlah_diterima) : "-"],
                  ["Dibalikin", detail.jumlah_dibalikin != null ? String(detail.jumlah_dibalikin) : "-"],
                  ["SPPG", detail.sppg_id ?? "-"],
                ].map(([k, v]) => (
                  <TableRow key={k}>
                    <TableHead>{k}</TableHead>
                    <TableCell>{v}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="hint">Belum ada detail.</p>
          )}
        </section>

        <section aria-label="Triase AI">
          <h3 className="mb-2 font-medium">Triase AI</h3>
          {triageLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : triageError ? (
            <Alert variant="destructive">
              <AlertTitle>Triase tidak dapat dimuat</AlertTitle>
              <AlertDescription>
                {triageError}{" "}
                <Button variant="ghost" onClick={load}>
                  Coba lagi
                </Button>
              </AlertDescription>
            </Alert>
          ) : triage ? (
            <div className="flex flex-col gap-2">
              <p>
                <Badge variant={triage.gate === "auto" ? "default" : "destructive"}>
                  {GATE_LABEL[triage.gate ?? ""] ?? triage.gate ?? "Perlu ditinjau"}
                </Badge>{" "}
                {triage.category && <strong>{triage.category}</strong>}{" "}
                {triage.confidence != null && (
                  <span className="hint">keyakinan {Math.round(triage.confidence * 100)}%</span>
                )}
              </p>
              {triage.evidence && triage.evidence.length > 0 && (
                <p>
                  {triage.evidence.map((e, i) => (
                    <Badge key={i} variant="outline" title={e} className="mr-1 max-w-56 truncate">
                      {e.length > 28 ? `${e.slice(0, 18)}…${e.slice(-6)}` : e}
                    </Badge>
                  ))}
                </p>
              )}
              {triage.note && <p className="hint">{triage.note}</p>}
              <p className="hint">Hasil AI hanya saran. Petugas tetap yang memutuskan.</p>
            </div>
          ) : (
            <p className="hint">Belum ada triase.</p>
          )}
        </section>
      </CardContent>
      <div className="flex gap-2 px-4 pb-4">
        <Button variant="secondary" onClick={load} disabled={loading}>
          {loading ? "Memuat…" : "Muat ulang"}
        </Button>
      </div>
    </Card>
  );
}
