// Dashboard Owner high-fidelity — komposisi shadcn (Card/Badge/Alert/Skeleton/
// Table/Sheet) mengikuti struktur mockup docs/inspiration/index.html:
// alert → 4 KPI cards → tren + keputusan → tabel sisa per sekolah → sinyal +
// audit. DATA TETAP DARI BACKEND (null tetap null, P4); mockup hanya pola visual.
import { Suspense, lazy, useState } from "react";
import {
  Utensils, Package, Clock, ShieldCheck, TrendingDown, TriangleAlert, Sparkles, Info, Thermometer,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter, Badge } from "@shared/ui/shadcn/card";
import { Alert, AlertTitle, AlertDescription } from "@shared/ui/shadcn/feedback";
import { Skeleton } from "@shared/ui/shadcn/feedback";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@shared/ui/shadcn/data";
import { Sheet, SheetTitle, SheetDescription } from "@shared/ui/shadcn/data";
import type { AggRow, AuditRow } from "./api";
import type { WasteTrendPoint } from "./wastePanelApi";

const WasteTrendLazy = lazy(() => import("./trendLazy").then((m) => ({ default: m.WasteTrendLazy })));

export type DashboardDecision = {
  id: string;
  title: string;
  meta: string;
  evidence: string[];
  evidenceUi?: Array<{ kind: string; label: string }>;
  confidence: number;
  gate: "auto" | "needs_review" | string;
};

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
  const [showTrend, setShowTrend] = useState(false);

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

  return (
    <div className="flex flex-col gap-3">
      {q4 !== null && q4 !== undefined && q4 >= 30 && (
        <Alert variant="destructive">
          <TriangleAlert />
          <div>
            <AlertTitle>{`Sisa Q4 ${q4}% pada kiriman terpilih`}</AlertTitle>
            <AlertDescription>Sisa tinggi bukan bukti selera. Cek porsi, lauk, dan waktu makan sebelum menyimpulkan.</AlertDescription>
          </div>
        </Alert>
      )}
      {q4 === null && (
        <Alert>
          <Info />
          <div>
            <AlertTitle>Belum ada data sisa Q4</AlertTitle>
            <AlertDescription>Data sisa belum masuk. Jangan memutuskan tanpa bukti; tunggu hitungan sekolah.</AlertDescription>
          </div>
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardDescription>Sisa Q4</CardDescription>
            <span className="kpi-icon danger" aria-hidden="true"><Utensils size={16} /></span>
          </CardHeader>
          <CardContent>
            <strong className="kpi-value kpi-num">{q4 === null || q4 === undefined ? "–" : `${q4}%`}</strong>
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
            <strong className="kpi-value kpi-num">{kpi.diterima}</strong>
            <span className="hint">{`${kpi.kiriman} kiriman · status diterima/dihitung`}</span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Keputusan menunggu</CardDescription>
            <span className="kpi-icon info" aria-hidden="true"><Clock size={16} /></span>
          </CardHeader>
          <CardContent>
            <strong className="kpi-value kpi-num">{kpi.menunggu}</strong>
            <span className="hint">Butuh bukti tambahan</span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Sinyal lapangan</CardDescription>
            <span className="kpi-icon warn" aria-hidden="true"><ShieldCheck size={16} /></span>
          </CardHeader>
          <CardContent>
            <strong className="kpi-value kpi-num">{kpi.sinyal}</strong>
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
            ) : showTrend ? (
              <Suspense fallback={<Skeleton className="h-40 w-full" />}>
                <WasteTrendLazy points={trend.points} />
              </Suspense>
            ) : (
              <button className="btn" onClick={() => setShowTrend(true)}>
                <TrendingDown size={16} data-icon="inline-start" /> Tampilkan grafik
              </button>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{`Keputusan menunggu (${decisions.length})`}</CardTitle>
              <CardDescription>Hasil AI hanya saran. Petugas yang memutuskan.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {decisions.length === 0 ? (
              <p className="hint">Belum ada keputusan. Usulan menu dan sinyal muncul setelah kiriman dan hitungan sisa tercatat.</p>
            ) : (
              decisions.map((d) => (
                <article key={d.id} className="decision-card">
                  <span className="conf" style={{ ["--v" as string]: Math.round(d.confidence * 100) }} aria-hidden="true">
                    <i>{d.confidence.toFixed(2)}</i>
                  </span>
                  <div className="decision-body">
                    <h3>{d.title}</h3>
                    <p className="hint">{d.meta}</p>
                    <p className="hint">{`Keyakinan AI ${d.confidence.toFixed(2)} · ${d.gate === "auto" ? "bisa dipakai" : "perlu ditinjau"}`}</p>
                    <div>
                      {gateBadge(d.gate)}{" "}
                      {(d.evidenceUi && d.evidenceUi.length > 0
                        ? d.evidenceUi.map((e, i) => <Badge key={i} variant="outline">{e.label}</Badge>)
                        : d.evidence.map((e, i) => <Badge key={i} variant="outline">{e}</Badge>))}
                      <Badge variant="secondary"><Sparkles size={12} aria-hidden="true" /> AI</Badge>
                    </div>
                    {deferred[d.id] && <p className="hint">{deferred[d.id]}</p>}
                  </div>
                  <button className="btn primary" onClick={() => onReview(d)}>Tinjau</button>
                </article>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{`Sisa per sekolah [${agg.items.length}]`}</CardTitle>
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
            <p className="hint">Belum ada agregat. Data muncul setelah sekolah mencatat sisa.</p>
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
                      <TableCell><span className={`qbar ${qbarClass(r.avg_q1)}`}><i style={{ width: `${r.avg_q1 ?? 0}%` }} /></span>{v(r.avg_q1)}</TableCell>
                      <TableCell><span className={`qbar ${qbarClass(r.avg_q2)}`}><i style={{ width: `${r.avg_q2 ?? 0}%` }} /></span>{v(r.avg_q2)}</TableCell>
                      <TableCell><span className={`qbar ${qbarClass(r.avg_q3)}`}><i style={{ width: `${r.avg_q3 ?? 0}%` }} /></span>{v(r.avg_q3)}</TableCell>
                      <TableCell><span className={`qbar ${qbarClass(r.avg_q4)}`}><i style={{ width: `${r.avg_q4 ?? 0}%` }} /></span>{v(r.avg_q4)}</TableCell>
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
              <p className="hint">Belum ada sinyal.</p>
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
            {cold.loading ? null : <Badge>{cold.ambang}</Badge>}
          </CardHeader>
          <CardContent>
            {cold.loading ? (
              <Skeleton className="h-16 w-full" />
            ) : cold.error ? (
              <p className="hint" role="alert">Gagal memuat suhu.</p>
            ) : cold.suhu === null || cold.suhu === undefined ? (
              <p className="hint">Belum ada pembacaan suhu. Ambang final belum diputuskan.</p>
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
              <p className="hint">Belum ada catatan untuk kiriman ini.</p>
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

      <Sheet open={!!review} onClose={onCloseReview} label={review?.title || "Tinjau keputusan"}>
        {review && (
          <>
            <p className="hint">{`Saran AI · keyakinan ${review.confidence.toFixed(2)}`}</p>
            <SheetTitle>{review.title}</SheetTitle>
            <SheetDescription>{review.meta}</SheetDescription>
            <p className="hint">{`Bukti: ${review.evidence.join(" · ") || "-"}`}</p>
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

      <p className="hint">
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
`;
