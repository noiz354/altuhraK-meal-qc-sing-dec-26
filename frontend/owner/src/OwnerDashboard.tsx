// Dashboard Owner high-fidelity — komposisi shadcn (Card/Badge/Alert/Skeleton/
// Table/Sheet) mengikuti struktur mockup docs/inspiration/index.html:
// alert → 4 KPI cards → tren + keputusan → tabel sisa per sekolah → sinyal +
// audit. DATA TETAP DARI BACKEND (null tetap null, P4); mockup hanya pola visual.
import { Suspense, lazy, useState } from "react";
import { t } from "./i18n.js";
import {
  Utensils, Package, Clock, ShieldCheck, TrendingDown, TriangleAlert, Sparkles, Info, Thermometer, Building2, CheckCircle2,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Badge } from "@shared/ui/shadcn/card";
import { Button } from "@shared/ui/shadcn/button";
import { Alert, AlertTitle, AlertDescription } from "@shared/ui/shadcn/feedback";
import { Skeleton } from "@shared/ui/shadcn/feedback";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@shared/ui/shadcn/data";
import { Sheet, SheetTitle, SheetDescription } from "@shared/ui/shadcn/data";
import { PageHeader } from "@shared/ui/PageHeader";
import { useCountUp } from "@shared/ui/motion";
import type { AggRow, AuditRow } from "./api.ts";
import type { WasteTrendPoint } from "./wastePanelApi";

const WasteTrendLazy = lazy(() => import("./trendLazy").then((m) => ({ default: m.WasteTrendLazy })));

export type DashboardDecision = {
  id: string;
  title: string;
  meta: string;
  /** Ringkasan dampak 1 baris (label berstatus, mis. "Rata-rata 7 hari Q4: 50% · Batch terbaru Q4: 49%").
   *  Bila kosong, kartu memakai meta (kompatibel decisions lama). */
  summary?: string;
  evidence: string[];
  evidenceUi?: Array<{ kind: string; label: string }>;
  confidence: number;
  gate: "auto" | "needs_review" | string;
};

// Chip metadata: head…tail — awalan untuk konteks, 6 char akhir (nomor batch)
// tidak pernah hilang. Title asli tetap di `title` untuk hover penuh.
function shortChip(label: string) {
  const s = String(label);
  if (s.length <= 28) return s;
  return `${s.slice(0, 18)}…${s.slice(-6)}`;
}

export type DashboardSignal = { id: string; source: string; text: string; urgency: string; created_at?: string };

function severityRank(q4: number | null | undefined) {
  if (q4 === null || q4 === undefined) return 2;
  if (q4 < 35) return 0;
  if (q4 < 60) return 1;
  return 3;
}

function statusPill(q4: number | null | undefined) {
  if (q4 === null || q4 === undefined) return <Badge>Belum dicatat</Badge>;
  if (q4 < 35) return <Badge variant="destructive">Kritis</Badge>;
  if (q4 < 60) return <Badge variant="secondary">Pantau</Badge>;
  return <Badge>Aman</Badge>;
}

function qbarClass(v: number | null) {
  if (v === null || v === undefined) return "";
  if (v < 35) return "danger";
  if (v < 60) return "warn";
  return "";
}

function gateBadge(gate: string) {
  return gate === "auto" ? <Badge variant="secondary">Bisa dipakai</Badge> : <Badge variant="destructive">Perlu ditinjau</Badge>;
}

// Empty state satu baris: ikon + judul + langkah lanjut (bukan paragraf panjang).
// Critique #8 — wall-of-text kosong terkesan rusak.
function EmptyState({ icon: Icon, title, description }: { icon: typeof Info; title: string; description: string }) {
  return (
    <div className="empty">
      <span className="empty-icon" aria-hidden="true"><Icon size={20} /></span>
      <strong className="empty-title">{title}</strong>
      <p className="empty-desc">{description}</p>
    </div>
  );
}

export function OwnerDashboard(props: {
  loading: boolean;
  q4: number | null;
  q4Delta: number | null;
  kpi: { kiriman: number; menunggu: number; sinyal: number; diterima: number };
  trend: { points: WasteTrendPoint[]; loading: boolean; error: string | null };
  decisions: DashboardDecision[];
  onReview: (d: DashboardDecision) => void;
  agg: { items: AggRow[]; loading: boolean; error: string | null };
  signalsState: { items: DashboardSignal[]; loading: boolean; error: string | null };
  onFollowUp: (s: DashboardSignal) => void;
  sendingId: string | null;
  cold: { suhu: number | null; dicatatPada: string | null; ambang: string; loading: boolean; error: string | null };
  audit: { rows: AuditRow[]; chainOk: boolean | null; loading: boolean; error: string | null };
  onVerifyAudit: () => void;
  review: DashboardDecision | null;
  reviewChoice: string;
  setReviewChoice: (v: string) => void;
  reviewMsg: string | null;
  onConfirmReview: () => void;
  onCloseReview: () => void;
  sending: boolean;
  deferred: Record<string, string>;
}) {
  const {
    loading, q4, q4Delta, kpi, trend, decisions, onReview, agg,
    signalsState, onFollowUp, sendingId, cold, audit, onVerifyAudit,
    review, reviewChoice, setReviewChoice, reviewMsg, onConfirmReview, onCloseReview, sending, deferred,
  } = props;
  // Pola 11 — count-up KPI: animasi murni presentasi; nilai akhir = props backend (P4 aman).
  // null tetap null (belum ada data), bukan 0.
  const q4Shown = useCountUp(typeof q4 === "number" ? q4 : null);
  const kirimanShown = useCountUp(kpi.diterima);
  const menungguShown = useCountUp(kpi.menunggu);
  const sinyalShown = useCountUp(kpi.sinyal);
  if (loading) {
    return (
      <div className="flex flex-col gap-3" role="status" aria-busy="true" aria-label="Memuat keputusan…">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i}><CardContent><Skeleton className="h-8 w-24" /><Skeleton className="h-4 w-full" /></CardContent></Card>
          ))}
        </div>
        <Card><CardContent><Skeleton className="h-40 w-full" /></CardContent></Card>
      </div>
    );
  }

  const ambangMap: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    belum_diputuskan: { label: "Belum diputuskan", variant: "default" },
    aman: { label: "Aman", variant: "secondary" },
    berisiko: { label: "Berisiko", variant: "destructive" },
  };
  const ambangInfo = ambangMap[cold.ambang] ?? { label: cold.ambang.replace(/_/g, " "), variant: "outline" as const };

  return (
    <div className="flex flex-col gap-4 dashboard-stack" data-testid="owner-dashboard">
      <PageHeader
        title={t("Keputusan pagi ini")}
        subtitle={t("Sisa ompreng Q1-Q4 dan sinyal lapangan. Petugas yang memutuskan.")}
        badge={decisions.length > 0 ? { label: `${decisions.length} menunggu tinjauan`, color: "amber" } : undefined}
      />
      {q4 !== null && q4 !== undefined && q4 >= 30 && (
        <Alert variant="destructive">
          <TriangleAlert size={16} data-icon="inline-start" />
          <AlertTitle>{`Sisa Q4 ${q4}% pada kiriman terpilih`}</AlertTitle>
          <AlertDescription>Sisa tinggi bukan bukti selera. Cek porsi, lauk, dan waktu makan sebelum menyimpulkan.</AlertDescription>
        </Alert>
      )}
      {q4 === null && (
        <Alert>
          <TriangleAlert size={16} data-icon="inline-start" />
          <AlertTitle>Menunggu data sisa Q4</AlertTitle>
          <AlertDescription>Jangan memutuskan tanpa bukti. Data muncul setelah sekolah mencatat sisa.</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 kpi-grid">
        <Card className={q4 !== null && q4 >= 30 ? "kpi-alert" : q4 !== null ? "kpi-ok" : ""}>
          <CardHeader>
            <CardDescription>Sisa Q4</CardDescription>
            <span className="kpi-icon danger" aria-hidden="true"><Utensils size={16} /></span>
          </CardHeader>
          <CardContent>
            <strong className="kpi-value tnum">{q4Shown === null || q4Shown === undefined ? "–" : `${q4Shown}%`}</strong>
            {q4 !== null && q4 !== undefined && (
              <Badge variant={q4 >= 30 ? "destructive" : "secondary"} className="kpi-badge">
                {q4 >= 30 ? "Di atas ambang 30%" : "Di bawah ambang 30%"}
              </Badge>
            )}
            {q4Delta !== null && q4Delta !== undefined ? (
              <span className={`delta ${q4Delta <= 0 ? "down" : "up"}`}>
                <TrendingDown size={14} aria-hidden="true" />
                {`${q4Delta > 0 ? "+" : ""}${q4Delta} poin vs kemarin`}
              </span>
            ) : (
              <span className="hint">Sisa kuadran 4 · kiriman terpilih</span>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Kiriman tercatat</CardDescription>
            <span className="kpi-icon" aria-hidden="true"><Package size={16} /></span>
          </CardHeader>
          <CardContent>
            <strong className="kpi-value tnum">{kirimanShown ?? 0}</strong>
            <span className="hint">{kpi.diterima === kpi.kiriman ? `${kpi.kiriman} kiriman · semua diterima/dihitung` : `${kpi.diterima} dari ${kpi.kiriman} kiriman diterima/dihitung`}</span>
          </CardContent>
        </Card>
        <Card className={kpi.menunggu > 0 ? "kpi-pending" : ""}>
          <CardHeader>
            <CardDescription>Keputusan menunggu</CardDescription>
            <span className="kpi-icon info" aria-hidden="true"><Clock size={16} /></span>
          </CardHeader>
          <CardContent>
            <strong className="kpi-value tnum">{menungguShown ?? 0}</strong>
            <span className="hint">{kpi.menunggu > 0 ? `${kpi.menunggu} perlu tinjau hari ini` : "Tidak ada yang mendesak"}</span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Sinyal lapangan</CardDescription>
            <span className="kpi-icon warn" aria-hidden="true"><ShieldCheck size={16} /></span>
          </CardHeader>
          <CardContent>
            <strong className="kpi-value tnum">{sinyalShown ?? 0}</strong>
            <span className="hint">Belum terverifikasi medis</span>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.45fr_1fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Tren sisa Q1-Q4</CardTitle>
              <CardDescription>Persentase sisa per kuadran (bukan habis). Merah = sisa tinggi = perhatian. Hari tanpa data = gap, bukan 0.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {trend.loading ? (
              <Skeleton className="h-40 w-full" />
            ) : trend.error ? (
              <p className="hint" role="alert">Gagal memuat tren.</p>
            ) : (
              <Suspense fallback={<Skeleton className="h-40 w-full" />}>
                <WasteTrendLazy points={trend.points} />
              </Suspense>
            )}
          </CardContent>
        </Card>

        <Card className={decisions.length > 0 ? "border-[var(--warn-fg)] shadow-[0_0_0_1px_var(--warn-fg)]" : ""}>
          <CardHeader className="flex items-center justify-between gap-2 flex-wrap">
            <CardTitle className="flex flex-wrap items-center gap-2">
              Keputusan menunggu
              <Badge variant="secondary">{decisions.length}</Badge>
              <Badge variant="outline"><Sparkles size={12} aria-hidden="true" /> AI saran</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {decisions.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="Tidak ada keputusan menunggu"
                description="Usulan menu dan sinyal muncul setelah kiriman dan hitungan sisa tercatat."
              />
            ) : (
              decisions.map((d) => (
                <article key={d.id} className="flex flex-col gap-4 rounded-[12px] border border-[var(--border)] bg-[var(--card)] p-5">
                  {/* APA */}
                  <div className="flex flex-col gap-1">
                    <span className="mb-2 inline-flex w-fit">{gateBadge(d.gate)}</span>
                    <h3 className="text-[15px] font-semibold leading-snug">{d.title}</h3>
                    <p className="hint decision-alasan">{d.summary || d.meta}</p>
                    <p className="hint decision-meta text-xs">{d.meta.split("·")[0]?.trim()}</p>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <strong className="tnum text-xl font-semibold">{`${Math.round(d.confidence * 100)}%`}</strong>
                    <span className="hint">Confidence AI</span>
                  </div>
                  {/* KENAPA */}
                  <div className="flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-3">
                    {(d.evidenceUi && d.evidenceUi.length > 0
                      ? d.evidenceUi.map((e, i) => <Badge key={i} variant="outline" title={e.label} className="max-w-56 truncate">{shortChip(e.label)}</Badge>)
                      : d.evidence.map((e, i) => <Badge key={i} variant="outline" title={e} className="max-w-56 truncate">{shortChip(e)}</Badge>))}
                  </div>
                  {deferred[d.id] && <p className="hint">{deferred[d.id]}</p>}
                  {/* AKSI full-width di bawah, bukan tepi kanan */}
                  <Button type="button" onClick={() => onReview(d)} className="w-full min-h-[42px]">
                    Tinjau <span aria-hidden="true">→</span>
                  </Button>
                </article>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex flex-wrap items-center gap-2">
              Sisa per sekolah
              <Badge variant="secondary">{agg.items.length}</Badge>
            </CardTitle>
            <CardDescription>Persentase sisa rata-rata 7 hari per kuadran (bukan habis). Merah = sisa tinggi. Urutan: Kritis dulu.</CardDescription>
          </div>
          {agg.loading ? null : <Badge>{`${agg.items.length} sekolah`}</Badge>}
        </CardHeader>
        <CardContent>
          {agg.loading ? (
            <Skeleton className="h-24 w-full" />
          ) : agg.error ? (
            <p className="hint" role="alert">Gagal memuat agregat.</p>
          ) : agg.items.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="Belum ada agregat sekolah"
              description="Data muncul setelah sekolah mencatat sisa."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sekolah</TableHead>
                  <TableHead>Q1</TableHead>
                  <TableHead>Q2</TableHead>
                  <TableHead>Q3</TableHead>
                  <TableHead>Q4</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead><span className="sr-only">Aksi</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...agg.items].sort((a, b) => severityRank(a.avg_q4) - severityRank(b.avg_q4)).slice(0, 8).map((r) => {
                  const v = (x: number | null) => (x === null || x === undefined ? "–" : `${x.toFixed(0)}%`);
                  return (
                    <TableRow key={`${r.school_id}-${r.sppg_id}`}>
                      <TableCell><strong>{r.school_id}</strong><br /><span className="hint">{`${r.batches} kiriman`}</span></TableCell>
                      <TableCell><span className={`qbar ${qbarClass(r.avg_q1)}`}>{/* PRIMITIVE-ALLOW: lebar dinamis runtime */}<i style={{ width: `${r.avg_q1 ?? 0}%` }} /></span>{v(r.avg_q1)}</TableCell>
                      <TableCell><span className={`qbar ${qbarClass(r.avg_q2)}`}>{/* PRIMITIVE-ALLOW: lebar dinamis runtime */}<i style={{ width: `${r.avg_q2 ?? 0}%` }} /></span>{v(r.avg_q2)}</TableCell>
                      <TableCell><span className={`qbar ${qbarClass(r.avg_q3)}`}>{/* PRIMITIVE-ALLOW: lebar dinamis runtime */}<i style={{ width: `${r.avg_q3 ?? 0}%` }} /></span>{v(r.avg_q3)}</TableCell>
                      <TableCell><span className={`qbar ${qbarClass(r.avg_q4)}`}>{/* PRIMITIVE-ALLOW: lebar dinamis runtime */}<i style={{ width: `${r.avg_q4 ?? 0}%` }} /></span>{v(r.avg_q4)}</TableCell>
                      <TableCell>{statusPill(r.avg_q4)}</TableCell>
                      <TableCell>
                        <button
                          type="button"
                          className="link"
                          onClick={() => {
                            const d = decisions.find((x) => x.meta.includes(r.school_id));
                            if (d) onReview(d);
                          }}
                        >
                          Tinjau
                        </button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-3 lg:grid-cols-[1.45fr_1fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Sinyal lapangan</CardTitle>
              <CardDescription>Satu laporan adalah sinyal awal, bukan bukti.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {signalsState.loading ? (
              <Skeleton className="h-16 w-full" />
            ) : signalsState.error ? (
              <p className="hint" role="alert">Gagal memuat sinyal.</p>
            ) : signalsState.items.length === 0 ? (
              <EmptyState
                icon={ShieldCheck}
                title="Tidak ada sinyal lapangan"
                description="Laporan dari sekolah, guru, dan chef akan muncul di sini."
              />
            ) : (
              <ul className="feed">
                {signalsState.items.slice(0, 6).map((s) => (
                  <li key={s.id}>
                    <span className={`dot ${s.urgency === "high" ? "danger" : s.urgency === "low" ? "ok" : "warn"}`} aria-hidden="true" />
                    <div>
                      <strong>{s.text || "(tanpa teks)"}</strong>
                      <p>{s.source}{s.created_at ? ` · ${s.created_at}` : ""}</p>
                    </div>
                    <button className="btn primary" disabled={sendingId === s.id} onClick={() => onFollowUp(s)}>
                      {sendingId === s.id ? "Mencatat…" : "Tindak lanjut"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Rantai dingin</CardTitle>
              <CardDescription>Dicatat, tidak menyimpulkan.</CardDescription>
            </div>
            {cold.loading ? null : <Badge variant={ambangInfo.variant}>{ambangInfo.label}</Badge>}
          </CardHeader>
          <CardContent>
            {cold.loading ? (
              <Skeleton className="h-16 w-full" />
            ) : cold.error ? (
              <p className="hint" role="alert">Gagal memuat suhu.</p>
            ) : cold.suhu === null || cold.suhu === undefined ? (
              <EmptyState
                icon={Thermometer}
                title="Belum ada pembacaan suhu"
                description="Ambang final belum diputuskan. Aplikasi mencatat, tidak menyimpulkan."
              />
            ) : (
              <>
                <div className="reading">
                  <span className="kpi-icon warn" aria-hidden="true"><Thermometer size={16} /></span>
                  <div>
                    <strong>{`${cold.suhu} °C`}</strong>
                    <span className="hint">{cold.dicatatPada ? ` dicatat ${cold.dicatatPada}` : ""}</span>
                  </div>
                </div>
                <p className="hint">Ambang final belum diputuskan. Aplikasi mencatat, tidak menyimpulkan.</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Jejak audit</CardTitle>
              <CardDescription>
                {audit.chainOk === null ? "Rantai hash kiriman terpilih." : audit.chainOk ? "Rantai utuh." : "Rantai terputus — perlu pemeriksaan."}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {audit.loading ? (
              <Skeleton className="h-16 w-full" />
            ) : audit.error ? (
              <p className="hint" role="alert">Gagal memuat audit.</p>
            ) : audit.rows.length === 0 ? (
              <EmptyState
                icon={Info}
                title="Belum ada catatan audit"
                description="Catatan audit muncul setelah ada aktivitas pada kiriman ini."
              />
            ) : (
              <>
                <ol className="audit">
                  {audit.rows.slice(0, 8).map((r) => (
                    <li key={r.seq}>
                      <time className="tnum">{r.created_at ? String(r.created_at).slice(11, 16) : `#${r.seq}`}</time>
                      <span>{r.event}</span>
                      <code className="hint tnum" title={`hash ${r.row_hash}`}>{String(r.row_hash || "").slice(0, 12)}</code>
                    </li>
                  ))}
                </ol>
                <p className="hint">
                  {audit.chainOk === null ? "Rantai hash kiriman terpilih." : audit.chainOk ? "Rantai utuh." : "Rantai terputus, perlu pemeriksaan."}{" "}
                  <button type="button" className="link" onClick={onVerifyAudit}>Verifikasi ulang</button>
                </p>
              </>
            )}
          </CardContent>
        </Card>

      <Sheet open={!!review} onClose={onCloseReview} label={review?.title || "Tinjau keputusan"} snap="full">
        {review && (
          <>
            <p className="hint">{`Saran AI · keyakinan ${Math.round(review.confidence * 100)}%`}</p>
            <SheetTitle>{review.title}</SheetTitle>
            <SheetDescription>{review.summary || review.meta}</SheetDescription>
            <p className="hint">{`Bukti: ${(review.evidenceUi && review.evidenceUi.length > 0 ? review.evidenceUi.map((e) => e.label) : review.evidence).join(" · ") || "-"}`}</p>
            <p className="hint"><Sparkles size={14} data-icon="inline-start" /> Hasil AI hanya saran. Petugas tetap yang memutuskan.</p>
            {[
              ["terima", "Terima saran AI"],
              ["tolak", "Tolak saran AI"],
              ["tunda", "Tunda, butuh bukti tambahan"],
              ["medis", "Kirim ke petugas medis"],
            ].map(([v, l]) => (
              <label key={v} className={`option${reviewChoice === v ? " on" : ""}`}>
                <input type="radio" name="review-choice" value={v} checked={reviewChoice === v} onChange={() => setReviewChoice(v)} /> {l}
              </label>
            ))}
            {reviewMsg && <p className="hint" role="status">{reviewMsg}</p>}
            <div className="sheet-actions">
              <button className="btn primary" disabled={sending} onClick={onConfirmReview}>
                {sending ? "Mencatat…" : "Konfirmasi"}
              </button>
              <button className="btn" onClick={onCloseReview}>Tutup</button>
            </div>
          </>
        )}
      </Sheet>

      <p className="disclaimer">
        <Info size={14} aria-hidden="true" />
        Output AI advisory. Setiap angka menunjuk bukti; keputusan tetap di tangan petugas.
      </p>
    </div>
  );
}

// CSS kecil khusus dashboard (conf-ring + feed + audit + kpi-icon),
// disalin dari pola mockup docs/inspiration/styles.css — bukan token baru.
export const dashboardCss = `
.kpi-icon{display:grid;place-items:center;width:28px;height:28px;border-radius:8px;background:var(--muted);color:var(--muted-fg)}
.kpi-icon.danger{background:var(--fail-bg);color:var(--fail-fg)}
.kpi-icon.warn{background:var(--warn-bg);color:var(--warn-fg)}
.kpi-icon.info{background:var(--info-bg);color:var(--info-fg)}
.conf{--v:70;display:grid;place-items:center;width:46px;height:46px;border-radius:999px;background:conic-gradient(var(--primary) calc(var(--v)*1%),var(--muted) 0);flex-shrink:0;position:relative}
.conf::before{content:"";position:absolute;inset:5px;border-radius:999px;background:var(--card)}
.conf i{position:relative;font-style:normal;font-size:10px;font-weight:700;color:var(--muted-fg)}
/* Hi-fi kartu keputusan: 3 zona (aksi, ringkasan, chips) + 3 kolom asimetris. */
.decision-hifi{display:grid;grid-template-columns:68px minmax(0,1fr) auto;gap:16px;align-items:center}
/* V2: dashboard stack 3 level (1.5/4/6), hero, KPI status, pending chunking */
.dashboard-stack{gap:24px}
.dashboard-hero{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap}
.hero-copy{display:grid;gap:4px}
.hero-title{font-size:24px;font-weight:600;letter-spacing:-.02em;margin:0}
.hero-sub{font-size:14px;color:var(--muted-fg);margin:0}
.hero-badge{margin-top:6px}
.kpi-grid{gap:16px}
.kpi-badge{margin-top:4px}
.kpi-pending{border-color:var(--warn-fg)} /* Von Restorff: pending>0 menonjol */
.kpi-alert{border-color:var(--fail-fg)}
.kpi-ok{border-color:var(--pass-fg)}
/* Pending (dipakai ulang via util Tailwind di JSX; simpan 2 alias lama agar
   kontrak file-based tidak pecah bila ada snapshot CSS yang menyebutnya) */
.card-pending{border-color:var(--warn-fg);box-shadow:0 0 0 1px var(--warn-fg)}
.pending-item{border:1px solid var(--border);border-radius:12px;padding:20px;display:grid;gap:16px}
.pending-apa{display:grid;gap:4px}
.pending-apa h3{font-size:15px;font-weight:600;line-height:1.35;margin:0}
.decision-alasan{margin:0}
.decision-meta{margin:0;font-size:12px}
.pending-conf{display:flex;align-items:baseline;gap:6px}
.pending-conf strong{font-size:20px;font-weight:600}
.pending-chips{display:flex;flex-wrap:wrap;gap:6px;border-top:1px solid var(--border);padding-top:12px}
.pending-chips [data-slot="badge"]{font-size:12px;font-weight:500}
.decision-cta{width:100%;justify-content:center}
.kpi-grid{margin-top:24px}
.dashboard-stack{padding-top:8px}
/* Alias lama (tidak lagi dipakai JSX pending — styling kini Tailwind): */
.pending-chips{display:flex;flex-wrap:wrap;gap:6px;border-top:1px solid var(--border);padding-top:12px}
.pending-chips [data-slot="badge"]{font-size:12px;font-weight:500}
.pending-conf{display:flex;align-items:baseline;gap:6px}
.pending-conf strong{font-size:20px;font-weight:600}
.decision-cta{width:100%;justify-content:center}
.kpi-pending{border-color:var(--warn-fg)}
.kpi-alert{border-color:var(--fail-fg)}
.kpi-ok{border-color:var(--pass-fg)}
.kpi-badge{margin-top:4px}
.conf-hifi{width:68px;height:68px}
.conf-hifi i{font-size:15px;font-weight:700;color:var(--fg)}
.conf-hifi b{position:relative;font-size:9px;font-weight:700;letter-spacing:.08em;color:var(--muted-fg)}
.decision-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.decision-id{font-size:12px}
.decision-body h3{font-size:16px;font-weight:600;line-height:1.35;margin:0}
.decision-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.decision-chips [data-slot="badge"]{font-size:12px;font-weight:500}
.decision-cta{white-space:nowrap}
@media (max-width:640px){.decision-hifi{grid-template-columns:68px minmax(0,1fr)}.decision-cta{grid-column:1/-1;width:100%}}
.feed{list-style:none;padding:0;display:grid;gap:11px;margin:0}
.feed li{display:flex;gap:9px;align-items:flex-start}
.dot{width:8px;height:8px;border-radius:999px;margin-top:6px;flex-shrink:0;background:var(--muted-fg)}
.dot.danger{background:var(--fail-fg)}.dot.warn{background:var(--warn-fg)}.dot.ok{background:var(--pass-fg)}
.link{color:var(--primary);text-decoration:underline;background:none;border:0;cursor:pointer;font:inherit;min-height:44px;padding:6px 4px}
.audit{list-style:none;padding:0;display:grid;gap:8px;margin:0}
.audit li{display:flex;gap:12px;font-size:12px;align-items:flex-start}
.audit time{font-size:11px;color:var(--muted-fg);min-width:44px}
.legend{display:flex;gap:10px;flex-wrap:wrap;font-size:11px;color:var(--muted-fg)}
.legend .lg{width:8px;height:8px;border-radius:999px;display:inline-block;margin-right:4px}
/* Critique: banner amber blocking, empty state, footer disclaimer, type scale */
.banner-warn{border-color:var(--warn-fg);background:var(--warn-bg);color:var(--warn-fg)}
.banner-warn [data-slot="alert-title"]{color:var(--warn-fg)}
.banner-warn [data-slot="alert-description"]{color:var(--warn-fg);opacity:.9}
.empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;border:1px dashed var(--border);border-radius:12px;padding:24px 16px;gap:2px}
.empty-icon{display:grid;place-items:center;width:40px;height:40px;border-radius:999px;background:var(--muted);color:var(--muted-fg);margin-bottom:8px}
.empty-title{font-size:14px;font-weight:600;color:var(--fg)}
.empty-desc{font-size:12px;color:var(--muted-fg);margin:4px 0 0;max-width:320px}
.disclaimer{display:flex;align-items:center;justify-content:center;gap:6px;font-size:12px;color:var(--muted-fg);padding:8px 0 0;text-align:center}
.disclaimer svg{flex:none}
.kpi-value{font-size:28px;font-weight:600;letter-spacing:-.02em}
.tnum{font-variant-numeric:tabular-nums}
`;
