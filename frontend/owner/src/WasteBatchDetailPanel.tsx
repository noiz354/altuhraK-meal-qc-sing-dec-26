// Detail & triase batch terpilih — single-surface (tanpa kartu-dalam-kartu).
// Dipakai di Sheet BatchDetailDialog (App.tsx) dan seksi Kelola.
// Pola sama dengan WasteDecisionPanel: auto-load saat batch ganti, Skeleton,
// Alert + Retry, empty state, error via toUserMessage, komponen repo yang ada.
import { useEffect, useState } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { Badge } from "@shared/ui/shadcn/card";
import { Button } from "@shared/ui/shadcn/button";
import { Alert, AlertTitle, AlertDescription, AlertAction } from "@shared/ui/shadcn/feedback";
import { Skeleton } from "@shared/ui/shadcn/feedback";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@shared/ui/shadcn/tooltip";
import { getBatch, getTriage } from "./api.ts";
import { toUserMessage } from "./wasteDecisions";
import { locale } from "./i18n.js";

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

// STATUS_LABEL: backend mengirim status mentah (dihitung/diterima/…); UI tampil
// Indonesia. Jangan render detail.status mentah (screenshot: "counted" EN + crop).
const STATUS_LABEL: Record<string, string> = {
  dikirim: "Dikirim", diterima: "Diterima", dihitung: "Dihitung",
  dibalikkan: "Ompreng kembali", tidak_diterima: "Ditolak sekolah",
};

// Tanggal ISO backend (YYYY-MM-DD) -> "3 Des 2026" (ID) / "3 Dec 2026" (EN)
// mengikuti bahasa aktif. Di luar itu tampil mentah, bukan "-".
function fmtTanggal(iso?: string | null) {
  if (!iso) return "-";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return iso;
  }
}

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
      .catch((e) => {
        // Triase butuh foto QC (qc_records tanpa batch_id -> 500 bila batch
        // hanya punya waste manual). Retry tidak akan pernah berhasil, jadi
        // tandai unavailable + sembunyikan tombol Coba lagi.
        if ((e as { status?: number }).status === 500) {
          setTriage(null);
          setTriageError("unavailable");
        } else {
          setTriage(null);
          setTriageError(toUserMessage(e));
        }
        setTriageLoading(false);
      });
  };
  useEffect(load, [batchId]);

  if (!batchId) {
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
        <p className="text-sm font-semibold">Detail &amp; triase batch terpilih</p>
        <p className="hint">Pilih batch untuk melihat detail dan triase AI.</p>
      </div>
    );
  }

  const loading = detailLoading || triageLoading;
  const porsi = detail?.porsi ?? null;
  const diterima = detail?.jumlah_diterima ?? null;
  const retur = detail?.jumlah_dibalikin ?? null;
  // Sorot merah bila anomali operasional: retur > 0 atau diterima ≠ porsi.
  const mismatch = porsi != null && diterima != null && diterima !== porsi;
  const returAlert = retur != null && retur > 0;
  const kpis = [
    { label: "Porsi", value: porsi, alert: false },
    { label: "Diterima", value: diterima, alert: mismatch },
    { label: "Retur", value: retur, alert: returAlert },
  ];

  return (
    <div className="flex flex-col gap-4">
      {detail?.status && (
        <div>
          <Badge variant="secondary">
            {STATUS_LABEL[detail.status] ?? detail.status}
          </Badge>
        </div>
      )}

      <section aria-label="Ringkasan porsi">
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Ringkasan porsi">
          {kpis.map((k) => (
            <div key={k.label} className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3">
              <p className="text-xs text-[var(--muted-fg)]">{k.label}</p>
              <p className={k.value == null ? "text-sm font-normal text-[var(--muted-fg)]" : `tnum text-xl font-semibold${k.alert ? " text-[var(--fail-fg)]" : ""}`}>
                {k.value == null ? "Belum dicatat" : String(k.value)}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Detail batch">
        <h3 className="mb-2 text-sm font-semibold">Detail batch</h3>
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
          <dl className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3">
              <dt className="text-xs text-[var(--muted-fg)]">Sekolah</dt>
              <dd className="truncate text-sm font-medium" title={detail.school_id ? schoolLabel(detail.school_id) : "-"}>
                {detail.school_id ? schoolLabel(detail.school_id) : "-"}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3">
              <dt className="text-xs text-[var(--muted-fg)]">SPPG</dt>
              <dd className="truncate text-sm font-medium" title={detail.sppg_id ?? "-"}>
                {detail.sppg_id ?? "-"}
              </dd>
            </div>
            <div className="col-span-2 rounded-xl border border-[var(--border)] bg-[var(--card)] p-3">
              <dt className="text-xs text-[var(--muted-fg)]">Tanggal</dt>
              <dd className="tnum text-sm font-medium">{fmtTanggal(detail.tanggal)}</dd>
            </div>
          </dl>
        ) : (
          <p className="hint">Belum ada detail.</p>
        )}
      </section>

      <section aria-label="Triase AI" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Triase AI</h3>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="size-12 shrink-0 px-0"
                  aria-label="Muat ulang triase"
                  onClick={load}
                  disabled={loading}
                >
                  <RefreshCw size={16} aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Muat ulang triase</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        {triageLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : triageError === "unavailable" ? (
          <Alert>
            <AlertTitle>Triase belum tersedia</AlertTitle>
            <AlertDescription>
              Batch ini belum punya foto QC, jadi triase AI tidak bisa dihitung.
              Keputusan tetap bisa dicatat dari data waste manual di bawah.
            </AlertDescription>
          </Alert>
        ) : triageError ? (
          <Alert variant="destructive">
            <TriangleAlert size={16} aria-hidden="true" data-icon="inline-start" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <AlertTitle>Triase tidak dapat dimuat</AlertTitle>
              <AlertDescription>
                Batch tidak ditemukan — kemungkinan DB dev baru di-reset. Pilih batch lain atau jalankan seed ulang.
              </AlertDescription>
            </div>
            <AlertAction>
              <Button variant="ghost" size="sm" onClick={load}>Coba lagi</Button>
            </AlertAction>
          </Alert>
        ) : triage ? (
          <Alert variant={triage.gate === "auto" ? "default" : "destructive"}>
            {triage.gate !== "auto" && <TriangleAlert size={16} aria-hidden="true" />}
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <AlertTitle>
                <Badge variant={triage.gate === "auto" ? "default" : "destructive"}>
                  {GATE_LABEL[triage.gate ?? ""] ?? triage.gate ?? "Perlu ditinjau"}
                </Badge>{" "}
                {triage.category && <strong>{triage.category}</strong>}{" "}
                {triage.confidence != null && (
                  <span className="hint">Keyakinan {Math.round(triage.confidence * 100)}%</span>
                )}
              </AlertTitle>
              <AlertDescription>
                {triage.evidence && triage.evidence.length > 0 && (
                  <span>
                    {triage.evidence.map((e, i) => (
                      <Badge key={i} variant="outline" title={e} className="mr-1 max-w-56 truncate">
                        {e.length > 28 ? `${e.slice(0, 18)}…${e.slice(-6)}` : e}
                      </Badge>
                    ))}
                  </span>
                )}
                {triage.note && <span>{triage.note}</span>}
              </AlertDescription>
              <p className="text-xs text-[var(--muted-fg)]">Hasil AI hanya saran. Petugas tetap yang memutuskan.</p>
            </div>
          </Alert>
        ) : (
          <p className="hint">Belum ada triase.</p>
        )}
      </section>
    </div>
  );
}
