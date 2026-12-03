// Tab Supplier & susut: daftar supplier, tambah supplier, catat susut bahan,
// dan penilaian supplier (observasi, bukan vonis). Pelunasan ada di tab Bayar.
import { useCallback, useEffect, useState } from "react";
import { Button } from "@shared/ui/shadcn/button";
import { Badge } from "@shared/ui/shadcn/card";
import { Input, Select } from "@shared/ui/shadcn/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@shared/ui/shadcn/data";
import { addSupplierEval, addSusut, createSupplier, listSuppliers, listSusut, type Supplier } from "../api.ts";
import { errText, LoadState, NoticeBar, StepCard, type Notice } from "./ui.tsx";

const SATUAN = ["kg", "g", "L", "ml", "pcs"];
const HASIL = [
  { id: "bersih", label: "Sesuai", desc: "Barang sesuai pesanan" },
  { id: "perlu_dicek", label: "Perlu dicek", desc: "Ada selisih kecil" },
  { id: "tidak_layak", label: "Tidak layak", desc: "Barang ditolak" },
];

/** Kode supplier otomatis dari nama: "Tani Makmur" -> "SUP-TANI-MAKMUR". */
const kodeDari = (nama: string) => `SUP-${nama.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40)}`;

export function SupplierTab() {
  const [list, setList] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    setLoading(true); setError(null);
    listSuppliers().then((r) => setList(r.items ?? []))
      .catch((e) => setError(errText(e, "Daftar supplier belum bisa dimuat.")))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const [form, setForm] = useState({ nama: "", kontak: "" });
  const [addBusy, setAddBusy] = useState(false);
  const [addNotice, setAddNotice] = useState<Notice>(null);
  async function onAdd() {
    if (!form.nama.trim()) { setAddNotice({ kind: "err", text: "Isi nama supplier." }); return; }
    setAddBusy(true); setAddNotice(null);
    try {
      await createSupplier({ supplier_id: kodeDari(form.nama), nama: form.nama.trim(), kontak: form.kontak.trim() });
      setAddNotice({ kind: "ok", text: `${form.nama.trim()} ditambahkan.` });
      setForm({ nama: "", kontak: "" });
      load();
    } catch (e) { setAddNotice({ kind: "err", text: errText(e, "Supplier gagal ditambahkan.") }); }
    finally { setAddBusy(false); }
  }

  const [sus, setSus] = useState({ supplier_id: "", bahan: "", satuan: "kg", terima: "", pakai: "", sisa: "" });
  const [susRows, setSusRows] = useState<Array<{ bahan_kode: string; satuan: string; terima: number; pakai: number; sisa_opname: number; susut: number }>>([]);
  const [susBusy, setSusBusy] = useState(false);
  const [susNotice, setSusNotice] = useState<Notice>(null);
  const t = Number(sus.terima), p = Number(sus.pakai), s = Number(sus.sisa);
  const susutPreview = sus.terima && sus.pakai && sus.sisa ? Math.round((t - p - s) * 100) / 100 : null;
  async function onSusut() {
    if (!sus.supplier_id || !sus.bahan.trim() || !(t >= 0 && p >= 0 && s >= 0) || !sus.terima) {
      setSusNotice({ kind: "err", text: "Pilih supplier, isi nama bahan, dan tiga angka (boleh 0)." }); return;
    }
    setSusBusy(true); setSusNotice(null);
    try {
      const kode = sus.bahan.trim().toUpperCase().replace(/\s+/g, "_");
      const r = await addSusut(sus.supplier_id, { bahan_kode: kode, satuan: sus.satuan, terima: t, pakai: p, sisa_opname: s });
      setSusNotice({ kind: r.susut > 0 ? "info" : "ok", text: r.susut > 0 ? `Susut ${r.susut} ${sus.satuan} tercatat. Perlu dicek penyebabnya.` : "Tidak ada susut. Tercatat." });
      setSusRows((await listSusut(sus.supplier_id, kode)).items ?? []);
    } catch (e) { setSusNotice({ kind: "err", text: errText(e, "Susut gagal dicatat.") }); }
    finally { setSusBusy(false); }
  }

  const [ev, setEv] = useState({ supplier_id: "", hasil: "bersih", catatan: "" });
  const [evBusy, setEvBusy] = useState(false);
  const [evNotice, setEvNotice] = useState<Notice>(null);
  async function onEval() {
    if (!ev.supplier_id) { setEvNotice({ kind: "err", text: "Pilih supplier dulu." }); return; }
    setEvBusy(true); setEvNotice(null);
    try {
      await addSupplierEval(ev.supplier_id, ev);
      setEvNotice({ kind: "ok", text: "Penilaian tercatat." });
      setEv({ ...ev, catatan: "" });
    } catch (e) { setEvNotice({ kind: "err", text: errText(e, "Penilaian gagal dicatat.") }); }
    finally { setEvBusy(false); }
  }

  const supSelect = (id: string, value: string, onChange: (v: string) => void) => (
    <label className="field" htmlFor={id}><span>Supplier</span>
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{list.length ? "Pilih supplier…" : "Belum ada supplier"}</option>
        {list.map((x) => <option key={x.supplier_id} value={x.supplier_id}>{x.nama}</option>)}
      </Select>
    </label>
  );

  return (
    <div className="kl-stack">
      <StepCard title="Daftar supplier" desc="1 nota = 1 supplier. Tambahkan supplier baru di sini." aside={<Button size="sm" variant="ghost" onClick={load}>Muat ulang</Button>}>
        <LoadState loading={loading} error={error} onRetry={load} empty={!list.length} emptyText="Belum ada supplier.">
          <div className="table-scroll">
            <Table>
              <TableHeader><TableRow><TableHead>Nama</TableHead><TableHead>Kontak</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {list.map((x) => (
                  <TableRow key={x.supplier_id}>
                    <TableCell>{x.nama}</TableCell>
                    <TableCell>{x.kontak || "-"}</TableCell>
                    <TableCell>{x.aktif === false ? <Badge variant="destructive">Nonaktif</Badge> : <Badge variant="secondary">Aktif</Badge>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </LoadState>
        <div className="kl-inline-form">
          <label className="field" htmlFor="sp-nama"><span>Nama supplier baru</span><Input id="sp-nama" value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} placeholder="mis. Tani Makmur" /></label>
          <label className="field" htmlFor="sp-kontak"><span>Kontak (opsional)</span><Input id="sp-kontak" value={form.kontak} onChange={(e) => setForm({ ...form, kontak: e.target.value })} placeholder="No. HP" /></label>
          <Button onClick={() => void onAdd()} disabled={addBusy || !form.nama.trim()}>{addBusy ? "Menambah…" : "Tambah"}</Button>
        </div>
        <NoticeBar notice={addNotice} />
      </StepCard>

      <StepCard title="Susut bahan" desc="Susut = diterima dikurangi dipakai dikurangi sisa di gudang. Angka besar perlu dicek.">
        <div className="field-row">
          {supSelect("ss-sup", sus.supplier_id, (v) => setSus({ ...sus, supplier_id: v }))}
          <label className="field" htmlFor="ss-bahan"><span>Bahan</span><Input id="ss-bahan" value={sus.bahan} onChange={(e) => setSus({ ...sus, bahan: e.target.value })} placeholder="mis. Beras" /></label>
          <label className="field" htmlFor="ss-sat"><span>Satuan</span><Select id="ss-sat" value={sus.satuan} onChange={(e) => setSus({ ...sus, satuan: e.target.value })}>{SATUAN.map((u) => <option key={u}>{u}</option>)}</Select></label>
        </div>
        <div className="field-row">
          <label className="field" htmlFor="ss-t"><span>Diterima</span><Input id="ss-t" type="number" min={0} value={sus.terima} onChange={(e) => setSus({ ...sus, terima: e.target.value })} /></label>
          <label className="field" htmlFor="ss-p"><span>Dipakai</span><Input id="ss-p" type="number" min={0} value={sus.pakai} onChange={(e) => setSus({ ...sus, pakai: e.target.value })} /></label>
          <label className="field" htmlFor="ss-s"><span>Sisa di gudang</span><Input id="ss-s" type="number" min={0} value={sus.sisa} onChange={(e) => setSus({ ...sus, sisa: e.target.value })} /></label>
        </div>
        {susutPreview != null && <p className="hint">Perkiraan susut: <b>{susutPreview} {sus.satuan}</b></p>}
        <div className="kl-actions"><Button onClick={() => void onSusut()} disabled={susBusy}>{susBusy ? "Mencatat…" : "Catat susut"}</Button></div>
        <NoticeBar notice={susNotice} />
        {susRows.length > 0 && (
          <div className="table-scroll">
            <Table>
              <TableHeader><TableRow><TableHead>Bahan</TableHead><TableHead className="tnum">Diterima</TableHead><TableHead className="tnum">Dipakai</TableHead><TableHead className="tnum">Sisa</TableHead><TableHead>Susut</TableHead></TableRow></TableHeader>
              <TableBody>
                {susRows.map((r, i) => (
                  <TableRow key={i}>
                    <TableCell>{r.bahan_kode.replace(/_/g, " ").toLowerCase()}</TableCell>
                    <TableCell className="tnum">{r.terima} {r.satuan}</TableCell>
                    <TableCell className="tnum">{r.pakai} {r.satuan}</TableCell>
                    <TableCell className="tnum">{r.sisa_opname} {r.satuan}</TableCell>
                    <TableCell><Badge variant={r.susut > 0 ? "destructive" : "secondary"}>{r.susut} {r.satuan}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </StepCard>

      <StepCard title="Penilaian supplier" desc="Catatan kiriman supplier. Ini observasi, bukan vonis.">
        <div className="field-row">{supSelect("ev-sup", ev.supplier_id, (v) => setEv({ ...ev, supplier_id: v }))}</div>
        <div className="kl-seg" role="radiogroup" aria-label="Hasil penilaian">
          {HASIL.map((h) => (
            <button key={h.id} type="button" role="radio" aria-checked={ev.hasil === h.id} className={ev.hasil === h.id ? "on" : ""} onClick={() => setEv({ ...ev, hasil: h.id })} title={h.desc}>{h.label}</button>
          ))}
        </div>
        <label className="field" htmlFor="ev-cat"><span>Catatan (opsional)</span><Input id="ev-cat" value={ev.catatan} onChange={(e) => setEv({ ...ev, catatan: e.target.value })} placeholder="mis. Sayur layu 2 ikat" /></label>
        <div className="kl-actions"><Button onClick={() => void onEval()} disabled={evBusy || !ev.supplier_id}>{evBusy ? "Menyimpan…" : "Simpan penilaian"}</Button></div>
        <NoticeBar notice={evNotice} />
      </StepCard>
    </div>
  );
}
