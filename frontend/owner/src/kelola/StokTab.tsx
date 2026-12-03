// Tab Stok bahan: kartu stok per dapur (butuh vs terpakai vs sisa) +
// tambah kebutuhan + catat pemakaian. Nama bahan dari katalog, bukan kode.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@shared/ui/shadcn/button";
import { Badge } from "@shared/ui/shadcn/card";
import { Input, Select } from "@shared/ui/shadcn/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@shared/ui/shadcn/data";
import {
  getSppgStok, importSppgBahan, listBahanCatalog, listSppgBahan, pakaiSppgBahan, setSppgBahan, type BahanCatalogRow,
} from "../api.ts";
import { errText, LoadState, NoticeBar, SppgPicker, Stat, StepCard, useMaster, type Notice } from "./ui.tsx";

type StokRow = { bahan_kode: string; satuan: string; butuh: number; terpakai: number; sisa: number; status: string };
const SATUAN = ["kg", "g", "L", "ml", "pcs", "sdm", "sdt"];
const STATUS: Record<string, { label: string; tone: "secondary" | "outline" | "destructive" }> = {
  aman: { label: "Aman", tone: "secondary" },
  menipis: { label: "Menipis", tone: "outline" },
  habis: { label: "Habis", tone: "destructive" },
};

function BahanPicker({ id, value, onChange, katalog }: { id: string; value: string; onChange: (kode: string, satuan?: string) => void; katalog: BahanCatalogRow[] }) {
  return (
    <label className="field" htmlFor={id}><span>Bahan</span>
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value, katalog.find((b) => b.kode === e.target.value)?.satuan)}>
        <option value="">{katalog.length ? "Pilih bahan…" : "Katalog bahan kosong"}</option>
        {katalog.map((b) => <option key={b.kode} value={b.kode}>{b.nama}</option>)}
      </Select>
    </label>
  );
}

export function StokTab({ menuPlanId }: { menuPlanId?: string }) {
  const m = useMaster();
  const [sppgId, setSppgId] = useState("");
  const [katalog, setKatalog] = useState<BahanCatalogRow[]>([]);
  const [stok, setStok] = useState<StokRow[]>([]);
  const [butuhRows, setButuhRows] = useState<Array<{ bahan_kode: string; qty: number; satuan: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);
  const [aksi, setAksi] = useState<"butuh" | "pakai">("pakai");
  const [form, setForm] = useState({ bahan_kode: "", qty: "", satuan: "kg" });

  useEffect(() => { if (!sppgId && m.sppg.length === 1) setSppgId(m.sppg[0].id); }, [m.sppg, sppgId]);
  useEffect(() => { listBahanCatalog().then((r) => setKatalog(r.items ?? [])).catch(() => setKatalog([])); }, []);
  const nama = useCallback((kode: string) => katalog.find((b) => b.kode === kode)?.nama ?? kode.replace(/_/g, " ").toLowerCase(), [katalog]);

  const load = useCallback(() => {
    if (!sppgId) return;
    setLoading(true); setError(null);
    Promise.all([getSppgStok(sppgId), listSppgBahan(sppgId)])
      .then(([s, b]) => {
        setStok((s.items ?? []) as StokRow[]);
        setButuhRows((b.items ?? []).map((x) => ({ bahan_kode: x.bahan_kode, qty: Number(x.qty), satuan: x.satuan })));
      })
      .catch((e) => setError(errText(e, "Stok belum bisa dimuat.")))
      .finally(() => setLoading(false));
  }, [sppgId]);
  useEffect(() => { load(); }, [load]);

  const ringkas = useMemo(() => ({
    aman: stok.filter((r) => r.status === "aman").length,
    menipis: stok.filter((r) => r.status === "menipis").length,
    habis: stok.filter((r) => r.status === "habis").length,
  }), [stok]);

  async function onSubmit() {
    const qty = Number(form.qty);
    if (!form.bahan_kode || !(qty > 0)) { setNotice({ kind: "err", text: "Pilih bahan dan isi jumlah lebih dari 0." }); return; }
    setBusy(true); setNotice(null);
    try {
      if (aksi === "pakai") {
        await pakaiSppgBahan(sppgId, [{ bahan_kode: form.bahan_kode, qty, satuan: form.satuan }]);
        setNotice({ kind: "ok", text: `Pemakaian ${qty} ${form.satuan} ${nama(form.bahan_kode)} tercatat.` });
      } else {
        // PUT mengganti seluruh daftar: gabungkan dengan kebutuhan yang sudah ada.
        const rest = butuhRows.filter((x) => x.bahan_kode !== form.bahan_kode);
        await setSppgBahan(sppgId, [...rest, { bahan_kode: form.bahan_kode, qty, satuan: form.satuan }]);
        setNotice({ kind: "ok", text: `Kebutuhan ${nama(form.bahan_kode)} jadi ${qty} ${form.satuan}.` });
      }
      setForm({ bahan_kode: "", qty: "", satuan: form.satuan });
      load();
    } catch (e) {
      setNotice({ kind: "err", text: errText(e, aksi === "pakai" ? "Pemakaian gagal dicatat. Stok mungkin kurang." : "Kebutuhan gagal disimpan.") });
    } finally { setBusy(false); }
  }

  async function onImport() {
    if (!menuPlanId) return;
    setBusy(true); setNotice(null);
    try {
      const r = await importSppgBahan(sppgId, menuPlanId);
      setNotice({ kind: (r.warnings ?? []).length ? "info" : "ok", text: `${(r.items ?? []).length} bahan diambil dari menu 2 minggu.${(r.warnings ?? []).length ? ` Catatan: ${(r.warnings ?? []).join("; ")}` : ""}` });
      load();
    } catch (e) { setNotice({ kind: "err", text: errText(e, "Gagal mengambil bahan dari menu.") }); }
    finally { setBusy(false); }
  }

  return (
    <div className="kl-stack">
      <StepCard title="Kartu stok bahan" desc="Kebutuhan dari menu dikurangi pemakaian. Menipis = sisa di bawah 20% kebutuhan."
        aside={sppgId ? <Button size="sm" variant="ghost" onClick={load}>Muat ulang</Button> : undefined}>
        <LoadState loading={m.loading} error={m.error} onRetry={m.reload}>
          <div className="field-row"><SppgPicker id="st-sppg" value={sppgId} onChange={setSppgId} sppg={m.sppg} /></div>
          {sppgId && (
            <LoadState loading={loading} error={error} onRetry={load} empty={!stok.length}
              emptyText={menuPlanId ? "Belum ada kebutuhan bahan. Ambil dari menu 2 minggu atau tambah manual di bawah." : "Belum ada kebutuhan bahan. Buat menu 2 minggu di tab Nota & menu, atau tambah manual di bawah."}>
              <div className="kl-summary">
                <Stat label="Aman" value={ringkas.aman} tone="ok" />
                <Stat label="Menipis" value={ringkas.menipis} tone={ringkas.menipis ? "warn" : undefined} />
                <Stat label="Habis" value={ringkas.habis} tone={ringkas.habis ? "bad" : undefined} />
              </div>
              <div className="table-scroll">
                <Table>
                  <TableHeader><TableRow><TableHead>Bahan</TableHead><TableHead className="tnum">Butuh</TableHead><TableHead className="tnum">Terpakai</TableHead><TableHead className="tnum">Sisa</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {[...stok].sort((a, b) => ["habis", "menipis", "aman"].indexOf(a.status) - ["habis", "menipis", "aman"].indexOf(b.status)).map((r) => {
                      const st = STATUS[r.status] ?? { label: r.status, tone: "outline" as const };
                      return (
                        <TableRow key={`${r.bahan_kode}-${r.satuan}`}>
                          <TableCell>{nama(r.bahan_kode)}</TableCell>
                          <TableCell className="tnum">{r.butuh} {r.satuan}</TableCell>
                          <TableCell className="tnum">{r.terpakai} {r.satuan}</TableCell>
                          <TableCell className="tnum">{r.sisa} {r.satuan}</TableCell>
                          <TableCell><Badge variant={st.tone}>{st.label}</Badge></TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </LoadState>
          )}
        </LoadState>
      </StepCard>

      {sppgId && (
        <StepCard title="Catat bahan" desc="Pemakaian mengurangi sisa. Kebutuhan menambah target belanja.">
          <div className="kl-seg" role="radiogroup" aria-label="Jenis catatan">
            <button type="button" role="radio" aria-checked={aksi === "pakai"} className={aksi === "pakai" ? "on" : ""} onClick={() => setAksi("pakai")}>Catat pemakaian</button>
            <button type="button" role="radio" aria-checked={aksi === "butuh"} className={aksi === "butuh" ? "on" : ""} onClick={() => setAksi("butuh")}>Atur kebutuhan</button>
          </div>
          <div className="field-row">
            <BahanPicker id="st-bahan" value={form.bahan_kode} katalog={katalog}
              onChange={(kode, satuan) => setForm({ ...form, bahan_kode: kode, satuan: satuan && SATUAN.includes(satuan) ? satuan : form.satuan })} />
            <label className="field" htmlFor="st-qty"><span>Jumlah</span><Input id="st-qty" type="number" min={0} step="any" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} /></label>
            <label className="field" htmlFor="st-sat"><span>Satuan</span>
              <Select id="st-sat" value={form.satuan} onChange={(e) => setForm({ ...form, satuan: e.target.value })}>{SATUAN.map((u) => <option key={u}>{u}</option>)}</Select>
            </label>
          </div>
          <div className="kl-actions">
            <Button onClick={() => void onSubmit()} disabled={busy}>{busy ? "Menyimpan…" : aksi === "pakai" ? "Catat pemakaian" : "Simpan kebutuhan"}</Button>
            {menuPlanId && <Button variant="secondary" onClick={() => void onImport()} disabled={busy}>Ambil kebutuhan dari menu 2 minggu</Button>}
          </div>
          <NoticeBar notice={notice} />
        </StepCard>
      )}
    </div>
  );
}
