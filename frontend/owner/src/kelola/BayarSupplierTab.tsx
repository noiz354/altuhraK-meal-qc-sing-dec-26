// Tab Bayar supplier: pilih supplier -> pratinjau nota yang akan dilunasi
// (centang, total) -> dialog konfirmasi -> catat lunas per nota.
// Aplikasi hanya MENCATAT pelunasan; uang tidak berpindah lewat aplikasi.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@shared/ui/shadcn/button";
import { Badge } from "@shared/ui/shadcn/card";
import { Select } from "@shared/ui/shadcn/input";
import { Dialog, DialogActions, DialogDescription, DialogTitle, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@shared/ui/shadcn/data";
import { listInvoices, listSuppliers, paySupplier, type InvoiceSummary, type Supplier } from "../api.ts";
import { errText, kodePendek, LoadState, NoticeBar, rupiah, Stat, StepCard, tanggalPanjang, type Notice } from "./ui.tsx";

type Inv = InvoiceSummary & { supplier_lunas?: boolean };
const METODE = [{ id: "transfer", label: "Transfer bank" }, { id: "tunai", label: "Tunai" }];

export function BayarSupplierTab({ onGoNota }: { onGoNota: () => void }) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [invoices, setInvoices] = useState<Inv[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [supplierId, setSupplierId] = useState("");
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [paidNow, setPaidNow] = useState<Record<string, boolean>>({});
  const [metode, setMetode] = useState("transfer");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const load = useCallback(() => {
    setLoading(true); setError(null);
    Promise.all([listSuppliers(), listInvoices(100)])
      .then(([s, i]) => { setSuppliers(s.items ?? []); setInvoices((i.items ?? []) as Inv[]); })
      .catch((e) => setError(errText(e, "Data supplier dan nota belum bisa dimuat.")))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const lunas = useCallback((v: Inv) => !!(v.supplier_lunas || paidNow[v.id]), [paidNow]);
  const tanpaSupplier = invoices.filter((v) => !v.supplier_id).length;
  const perSupplier = useMemo(() => {
    const m: Record<string, { n: number; total: number }> = {};
    for (const v of invoices) {
      if (!v.supplier_id || lunas(v)) continue;
      m[v.supplier_id] = m[v.supplier_id] ?? { n: 0, total: 0 };
      m[v.supplier_id].n += 1; m[v.supplier_id].total += v.total_rp ?? 0;
    }
    return m;
  }, [invoices, lunas]);

  const notaSupplier = useMemo(() => invoices.filter((v) => v.supplier_id === supplierId), [invoices, supplierId]);
  const belum = notaSupplier.filter((v) => !lunas(v));
  const dipilih = belum.filter((v) => picked[v.id]);
  const total = dipilih.reduce((a, v) => a + (v.total_rp ?? 0), 0);
  const belumKonfirmasi = dipilih.filter((v) => v.status_total && v.status_total !== "dikonfirmasi").length;
  const supNama = suppliers.find((s) => s.supplier_id === supplierId)?.nama ?? supplierId;

  function pilihSupplier(id: string) {
    setSupplierId(id); setNotice(null);
    // Default: centang nota yang totalnya sudah dikonfirmasi.
    const next: Record<string, boolean> = {};
    for (const v of invoices) if (v.supplier_id === id && !lunas(v)) next[v.id] = v.status_total === "dikonfirmasi";
    setPicked(next);
  }

  async function bayar() {
    setPaying(true);
    const ok: string[] = []; const gagal: string[] = [];
    for (const v of dipilih) {
      try { await paySupplier(v.id, metode); ok.push(v.id); }
      catch (e) { gagal.push(`${kodePendek(v.id)}: ${errText(e)}`); }
    }
    setPaidNow((p) => ({ ...p, ...Object.fromEntries(ok.map((id) => [id, true])) }));
    setPicked({});
    setPaying(false); setConfirmOpen(false);
    setNotice(gagal.length
      ? { kind: "err", text: `${ok.length} nota tercatat lunas, ${gagal.length} gagal. ${gagal.join(" · ")}` }
      : { kind: "ok", text: `${ok.length} nota ke ${supNama} tercatat lunas (${rupiah(dipilih.filter((v) => ok.includes(v.id)).reduce((a, v) => a + (v.total_rp ?? 0), 0))}).` });
  }

  return (
    <div className="kl-stack">
      <StepCard n={1} title="Pilih supplier" desc="Supplier dengan nota yang belum dilunasi.">
        <LoadState loading={loading} error={error} onRetry={load} empty={!suppliers.length} emptyText="Belum ada supplier. Tambahkan di tab Supplier & susut.">
          <div className="kl-supplier-grid" role="radiogroup" aria-label="Supplier">
            {suppliers.map((s) => {
              const info = perSupplier[s.supplier_id];
              return (
                <button key={s.supplier_id} type="button" role="radio" aria-checked={supplierId === s.supplier_id}
                  className={`kl-pick${supplierId === s.supplier_id ? " on" : ""}`} onClick={() => pilihSupplier(s.supplier_id)}>
                  <strong>{s.nama}</strong>
                  <small>{info ? `${info.n} nota belum lunas · ${rupiah(info.total)}` : "Tidak ada tagihan"}</small>
                </button>
              );
            })}
          </div>
          {tanpaSupplier > 0 && (
            <p className="kl-warn-line">
              {tanpaSupplier} nota belum dikaitkan ke supplier, jadi belum bisa dibayar.{" "}
              <button type="button" className="btn kl-inline-btn" onClick={onGoNota}>Kaitkan di tab Nota</button>
            </p>
          )}
        </LoadState>
      </StepCard>

      {supplierId && (
        <StepCard n={2} title={`Pratinjau tagihan ${supNama}`} desc="Centang nota yang akan dilunasi. Total dihitung sebelum dibayar.">
          {notaSupplier.length === 0 ? (
            <p className="kl-empty">Supplier ini belum punya nota.</p>
          ) : (
            <>
              <div className="table-scroll">
                <Table>
                  <TableHeader><TableRow>
                    <TableHead className="w-10"><span className="sr-only">Pilih</span></TableHead>
                    <TableHead>Nota</TableHead><TableHead>Tanggal</TableHead><TableHead>Total nota</TableHead><TableHead className="tnum">Jumlah</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {notaSupplier.map((v) => {
                      const done = lunas(v);
                      return (
                        <TableRow key={v.id} className={done ? "kl-row-done" : undefined}>
                          <TableCell>
                            <input type="checkbox" aria-label={`Pilih nota ${kodePendek(v.id)}`} disabled={done}
                              checked={!done && !!picked[v.id]} onChange={(e) => setPicked((p) => ({ ...p, [v.id]: e.target.checked }))} />
                          </TableCell>
                          <TableCell>{kodePendek(v.id)}{v.supplier_teks ? <small className="kl-sub">{v.supplier_teks}</small> : null}</TableCell>
                          <TableCell>{tanggalPanjang(v.created_at)}</TableCell>
                          <TableCell>
                            {done ? <Badge variant="secondary">Lunas</Badge>
                              : v.status_total === "dikonfirmasi" ? <Badge variant="outline">Sudah dicek</Badge>
                              : <Badge variant="destructive">Perlu dicek</Badge>}
                          </TableCell>
                          <TableCell className="tnum">{rupiah(v.total_rp)}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="kl-summary">
                <Stat label="Nota dipilih" value={`${dipilih.length} dari ${belum.length}`} />
                <Stat label="Total dibayar" value={rupiah(total)} tone={total > 0 ? "ok" : undefined} />
                <label className="field kl-metode" htmlFor="bs-metode"><span>Metode</span>
                  <Select id="bs-metode" value={metode} onChange={(e) => setMetode(e.target.value)}>
                    {METODE.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                  </Select>
                </label>
              </div>
              {belumKonfirmasi > 0 && (
                <p className="kl-warn-line">{belumKonfirmasi} nota terpilih totalnya belum dicek. Cek dulu di tab Nota supaya angka benar.</p>
              )}
              <div className="kl-actions">
                <Button onClick={() => setConfirmOpen(true)} disabled={!dipilih.length}>Tinjau pembayaran</Button>
              </div>
            </>
          )}
          <NoticeBar notice={notice} />
        </StepCard>
      )}

      <Dialog open={confirmOpen} onClose={() => !paying && setConfirmOpen(false)} label="Konfirmasi pelunasan supplier">
        <DialogTitle>Lunasi {dipilih.length} nota ke {supNama}?</DialogTitle>
        <DialogDescription>
          Periksa sekali lagi. Aplikasi hanya mencatat pelunasan; transfer uang tetap dilakukan di bank.
        </DialogDescription>
        <ul className="kl-confirm-list">
          {dipilih.map((v) => <li key={v.id}><span>{kodePendek(v.id)} · {tanggalPanjang(v.created_at)}</span><b className="tnum">{rupiah(v.total_rp)}</b></li>)}
        </ul>
        <p className="kl-confirm-total"><span>Total · {METODE.find((x) => x.id === metode)?.label}</span><b className="tnum">{rupiah(total)}</b></p>
        <DialogActions>
          <Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={paying}>Batal</Button>
          <Button onClick={() => void bayar()} disabled={paying}>{paying ? "Mencatat…" : `Catat lunas ${rupiah(total)}`}</Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
