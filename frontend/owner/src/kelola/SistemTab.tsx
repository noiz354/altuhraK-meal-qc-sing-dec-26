// Tab Sistem: insiden suhu (tabel), lokasi dapur/sekolah (untuk rute),
// rekap sisa semua sekolah, kartu bukti sisa, dan hapus frame live.
// Dulu: hasil ditampilkan sebagai JSON mentah dan jenis lokasi "sekolah"
// selalu ditolak server (backend hanya menerima sppg|school).
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Button } from "@shared/ui/shadcn/button";
import { Badge } from "@shared/ui/shadcn/card";
import { Input } from "@shared/ui/shadcn/input";
import { Dialog, DialogActions, DialogDescription, DialogTitle, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@shared/ui/shadcn/data";
import { listIncidentsGlobal, listLocations, purgeLive, putLocation, type AggRow, type IncidentRow, type LocationRow } from "../api.ts";
import { errText, jamTanggal, LoadState, NoticeBar, SchoolPicker, SppgPicker, StepCard, useMaster, type Notice } from "./ui.tsx";

const KONDISI: Record<string, string> = { berlangsung: "Berlangsung", pulih: "Sudah pulih", selesai: "Selesai" };
const pct = (v: number | null) => (v == null ? "-" : `${Math.round(v)}%`);

export function SistemTab({ agg, aggLoading, aggError, buktiPanel }: {
  agg: AggRow[]; aggLoading: boolean; aggError: string | null; buktiPanel: ReactNode;
}) {
  const m = useMaster();

  // Insiden suhu
  const [inc, setInc] = useState<IncidentRow[]>([]);
  const [incLoading, setIncLoading] = useState(true);
  const [incErr, setIncErr] = useState<string | null>(null);
  const loadInc = useCallback(() => {
    setIncLoading(true); setIncErr(null);
    listIncidentsGlobal().then((r) => setInc(((r as { items?: IncidentRow[] }).items ?? [])))
      .catch((e) => setIncErr(errText(e, "Insiden belum bisa dimuat.")))
      .finally(() => setIncLoading(false));
  }, []);
  useEffect(() => { loadInc(); }, [loadInc]);

  // Lokasi
  const [kind, setKind] = useState<"school" | "sppg">("school");
  const [refId, setRefId] = useState("");
  const [lat, setLat] = useState("");
  const [lon, setLon] = useState("");
  const [jam, setJam] = useState("");
  const [locs, setLocs] = useState<Record<string, LocationRow>>({});
  const [locBusy, setLocBusy] = useState(false);
  const [locNotice, setLocNotice] = useState<Notice>(null);
  const loadLocs = useCallback((k: "school" | "sppg") => {
    listLocations(k).then((r) => setLocs(Object.fromEntries((r.items ?? []).map((x) => [x.id, x])))).catch(() => setLocs({}));
  }, []);
  useEffect(() => { loadLocs(kind); setRefId(""); }, [kind, loadLocs]);
  useEffect(() => {
    const l = locs[refId];
    setLat(l ? String(l.lat) : ""); setLon(l ? String(l.lon) : ""); setJam(l?.jam_makan ?? "");
  }, [refId, locs]);

  function pakaiLokasiSaya() {
    if (!navigator.geolocation) { setLocNotice({ kind: "err", text: "Perangkat ini tidak mendukung lokasi." }); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => { setLat(p.coords.latitude.toFixed(6)); setLon(p.coords.longitude.toFixed(6)); },
      () => setLocNotice({ kind: "err", text: "Izin lokasi ditolak. Isi koordinat manual." }),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }
  async function onSaveLoc() {
    const la = Number(lat), lo = Number(lon);
    if (!refId || !lat || !lon || Number.isNaN(la) || Number.isNaN(lo)) { setLocNotice({ kind: "err", text: "Pilih tempat dan isi lintang serta bujur." }); return; }
    setLocBusy(true); setLocNotice(null);
    try {
      await putLocation(kind, refId, { lat: la, lon: lo, ...(kind === "school" && jam ? { jam_makan: jam } : {}) });
      setLocNotice({ kind: "ok", text: `Lokasi ${kind === "school" ? m.schoolName(refId) : m.sppgName(refId)} tersimpan.` });
      loadLocs(kind);
    } catch (e) { setLocNotice({ kind: "err", text: errText(e, "Lokasi gagal disimpan.") }); }
    finally { setLocBusy(false); }
  }

  // Hapus frame live
  const [purgeOpen, setPurgeOpen] = useState(false);
  const [purging, setPurging] = useState(false);
  const [purgeNotice, setPurgeNotice] = useState<Notice>(null);
  async function onPurge() {
    setPurging(true);
    try {
      const r = await purgeLive() as { purged?: number };
      setPurgeNotice({ kind: "ok", text: `${r.purged ?? 0} frame lama dihapus. Riwayat audit tetap tercatat.` });
    } catch (e) { setPurgeNotice({ kind: "err", text: errText(e, "Frame gagal dihapus.") }); }
    finally { setPurging(false); setPurgeOpen(false); }
  }

  const belumLokasi = kind === "school"
    ? m.schools.filter((s) => !locs[s.id]).length
    : m.sppg.filter((s) => !locs[s.id]).length;

  return (
    <div className="kl-stack">
      <StepCard title="Insiden suhu aktif" desc="Unit pendingin yang suhunya keluar batas." aside={<Button size="sm" variant="ghost" onClick={loadInc}>Muat ulang</Button>}>
        <LoadState loading={incLoading} error={incErr} onRetry={loadInc} empty={!inc.length} emptyText="Tidak ada insiden suhu aktif.">
          <div className="table-scroll">
            <Table>
              <TableHeader><TableRow><TableHead>Unit</TableHead><TableHead>Terdeteksi</TableHead><TableHead className="tnum">Suhu puncak</TableHead><TableHead>Kondisi</TableHead><TableHead>Respons</TableHead></TableRow></TableHeader>
              <TableBody>
                {inc.map((i) => (
                  <TableRow key={i.incident_id}>
                    <TableCell>{i.nama_unit || "Unit tanpa nama"}</TableCell>
                    <TableCell>{jamTanggal(i.terdeteksi_pada)}</TableCell>
                    <TableCell className="tnum">{i.suhu_puncak}°C{i.batas_ambang != null ? <small className="kl-sub">batas {i.batas_ambang}°C</small> : null}</TableCell>
                    <TableCell>{KONDISI[i.kondisi] ?? i.kondisi}</TableCell>
                    <TableCell>{i.pengakuan === "sudah" ? <Badge variant="secondary">Ditangani</Badge> : <Badge variant="destructive">Belum direspons</Badge>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </LoadState>
      </StepCard>

      <StepCard title="Lokasi dapur dan sekolah" desc="Dipakai untuk menyusun rute pengantaran. Tanpa lokasi, sekolah tidak bisa masuk rute.">
        <LoadState loading={m.loading} error={m.error} onRetry={m.reload}>
          <div className="kl-seg" role="radiogroup" aria-label="Jenis tempat">
            <button type="button" role="radio" aria-checked={kind === "school"} className={kind === "school" ? "on" : ""} onClick={() => setKind("school")}>Sekolah</button>
            <button type="button" role="radio" aria-checked={kind === "sppg"} className={kind === "sppg" ? "on" : ""} onClick={() => setKind("sppg")}>Dapur (SPPG)</button>
          </div>
          {belumLokasi > 0 && <p className="hint">{belumLokasi} {kind === "school" ? "sekolah" : "dapur"} belum punya lokasi.</p>}
          <div className="field-row">
            {kind === "school"
              ? <SchoolPicker id="lc-ref" value={refId} onChange={setRefId} schools={m.schools} />
              : <SppgPicker id="lc-ref" value={refId} onChange={setRefId} sppg={m.sppg} label="Dapur" />}
            <label className="field" htmlFor="lc-lat"><span>Lintang</span><Input id="lc-lat" type="number" step="any" value={lat} onChange={(e) => setLat(e.target.value)} placeholder="-6.2" /></label>
            <label className="field" htmlFor="lc-lon"><span>Bujur</span><Input id="lc-lon" type="number" step="any" value={lon} onChange={(e) => setLon(e.target.value)} placeholder="106.8" /></label>
            {kind === "school" && (
              <label className="field" htmlFor="lc-jam"><span>Jam makan siswa</span><Input id="lc-jam" type="time" value={jam} onChange={(e) => setJam(e.target.value)} /></label>
            )}
          </div>
          {refId && locs[refId] && <p className="hint">Lokasi sudah tersimpan; simpan lagi untuk memperbarui.</p>}
          <div className="kl-actions">
            <Button onClick={() => void onSaveLoc()} disabled={locBusy || !refId}>{locBusy ? "Menyimpan…" : "Simpan lokasi"}</Button>
            <Button variant="secondary" onClick={pakaiLokasiSaya}>Pakai lokasi saya sekarang</Button>
          </div>
          <NoticeBar notice={locNotice} />
        </LoadState>
      </StepCard>

      <StepCard title="Rekap sisa semua sekolah" desc="Rata-rata sisa 7 hari per bagian ompreng. Sisa tinggi bukan bukti siswa tidak suka.">
        <LoadState loading={aggLoading} error={aggError} empty={!agg.length} emptyText="Belum ada data sisa.">
          <div className="table-scroll">
            <Table>
              <TableHeader><TableRow><TableHead>Sekolah</TableHead><TableHead className="tnum">Kiriman</TableHead><TableHead className="tnum">Q1</TableHead><TableHead className="tnum">Q2</TableHead><TableHead className="tnum">Q3</TableHead><TableHead className="tnum">Q4</TableHead><TableHead className="tnum">Rata-rata</TableHead></TableRow></TableHeader>
              <TableBody>
                {[...agg].sort((a, b) => (b.avg_total_persen ?? 0) - (a.avg_total_persen ?? 0)).map((r) => (
                  <TableRow key={r.school_id}>
                    <TableCell>{m.schoolName(r.school_id)}</TableCell>
                    <TableCell className="tnum">{r.batches}</TableCell>
                    <TableCell className="tnum">{pct(r.avg_q1)}</TableCell>
                    <TableCell className="tnum">{pct(r.avg_q2)}</TableCell>
                    <TableCell className="tnum">{pct(r.avg_q3)}</TableCell>
                    <TableCell className="tnum">{pct(r.avg_q4)}</TableCell>
                    <TableCell className="tnum"><b>{pct(r.avg_total_persen)}</b></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </LoadState>
      </StepCard>

      <StepCard title="Kartu bukti sisa Q1-Q4" desc="Empat kartu bukti untuk kiriman yang dipilih di tab Sisa & prediksi.">
        {buktiPanel}
      </StepCard>

      <StepCard title="Hapus frame pantauan lama" desc="Menghapus gambar pantauan dapur yang sudah lewat masa simpan.">
        <div className="kl-actions"><Button variant="secondary" onClick={() => setPurgeOpen(true)}>Hapus frame live</Button></div>
        <NoticeBar notice={purgeNotice} />
        <Dialog open={purgeOpen} onClose={() => !purging && setPurgeOpen(false)} label="Hapus semua frame live?">
          <DialogTitle>Hapus semua frame live?</DialogTitle>
          <DialogDescription>Frame pantauan dapur yang tersimpan akan dihapus permanen dan tidak bisa dibatalkan. Riwayat audit tetap tercatat.</DialogDescription>
          <DialogActions>
            <Button variant="secondary" onClick={() => setPurgeOpen(false)} disabled={purging}>Batal</Button>
            <Button onClick={() => void onPurge()} disabled={purging}>{purging ? "Menghapus…" : "Hapus permanen"}</Button>
          </DialogActions>
        </Dialog>
      </StepCard>
    </div>
  );
}
