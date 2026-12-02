// Data master: SPPG, sekolah, dan koordinat lokasi. Nilai `kind` memakai enum
// backend apa adanya (`school`/`sppg`) — label Indonesia hanya untuk tampilan.
import { useEffect, useState } from "react";
import { createSchool, createSppg, listLocations, listSchools, listSppg, putLocation } from "../api";
import { Empty, Feedback, useAction } from "../lib/action";

type Sppg = { id?: string; nama?: string; alamat?: string; kapasitas_per_hari?: number; status?: string };
type School = { id?: string; nama?: string; sppg_id?: string; kuota_porsi_per_hari?: number };
type Loc = { id?: string; lat?: number; lon?: number; jam_makan?: string | null };

const KINDS = [
  { value: "school", label: "Sekolah" },
  { value: "sppg", label: "SPPG" },
] as const;

export function Master() {
  const sppg = useAction();
  const [sppgList, setSppgList] = useState<Sppg[]>([]);
  const [sppgForm, setSppgForm] = useState({ nama: "", alamat: "", kapasitas_per_hari: 300 });

  const schools = useAction();
  const [schoolList, setSchoolList] = useState<School[]>([]);
  const [schoolForm, setSchoolForm] = useState({ nama: "", sppg_id: "", kuota_porsi_per_hari: 300 });

  const locs = useAction();
  const [kind, setKind] = useState<(typeof KINDS)[number]["value"]>("school");
  const [locList, setLocList] = useState<Loc[]>([]);
  const [locForm, setLocForm] = useState({ ref_id: "", lat: "", lon: "" });

  async function loadSppg() {
    await sppg.run(async () => {
      const r = await listSppg();
      if (!r.error) setSppgList((r.result as { items?: Sppg[] })?.items ?? []);
      return r;
    }, "Daftar SPPG dimuat.");
  }

  async function loadSchools() {
    await schools.run(async () => {
      const r = await listSchools("");
      if (!r.error) setSchoolList((r.result as { items?: School[] })?.items ?? []);
      return r;
    }, "Daftar sekolah dimuat.");
  }

  async function loadLocs() {
    await locs.run(async () => {
      const r = await listLocations(kind);
      if (!r.error) setLocList((r.result as { items?: Loc[] })?.items ?? []);
      return r;
    }, "Daftar lokasi dimuat.");
  }

  useEffect(() => { void loadSppg(); void loadSchools(); }, []);

  async function addSppg() {
    await sppg.run(async () => {
      const r = await createSppg(sppgForm);
      if (!r.error) {
        setSppgForm({ nama: "", alamat: "", kapasitas_per_hari: 300 });
        const l = await listSppg();
        if (!l.error) setSppgList((l.result as { items?: Sppg[] })?.items ?? []);
      }
      return r;
    }, "SPPG terdaftar.");
  }

  async function addSchool() {
    await schools.run(async () => {
      const r = await createSchool(schoolForm);
      if (!r.error) {
        setSchoolForm({ nama: "", sppg_id: "", kuota_porsi_per_hari: 300 });
        const l = await listSchools("");
        if (!l.error) setSchoolList((l.result as { items?: School[] })?.items ?? []);
      }
      return r;
    }, "Sekolah terdaftar.");
  }

  async function saveLoc() {
    await locs.run(async () => {
      const r = await putLocation(kind, locForm.ref_id, { lat: Number(locForm.lat), lon: Number(locForm.lon) });
      if (!r.error) {
        const l = await listLocations(kind);
        if (!l.error) setLocList((l.result as { items?: Loc[] })?.items ?? []);
      }
      return r;
    }, "Koordinat tersimpan.");
  }

  return (
    <div className="grid grid-2">
      <section className="card" style={{ marginBottom: 0 }}>
        <div className="row">
          <h2 style={{ margin: 0 }}>SPPG</h2>
          <button className="btn" style={{ marginLeft: "auto" }} onClick={() => void loadSppg()} disabled={sppg.busy}>Muat</button>
        </div>
        <Feedback state={sppg.state} />
        {sppgList.length === 0 && <Empty>Belum ada SPPG terdaftar.</Empty>}
        {sppgList.length > 0 && (
          <div className="table-scroll" style={{ marginTop: 10 }}>
            <table>
              <thead><tr><th>ID</th><th>Nama</th><th>Kapasitas/hari</th><th>Status</th></tr></thead>
              <tbody>
                {sppgList.map((s, i) => (
                  <tr key={i}><td className="mono">{s.id}</td><td>{s.nama}</td><td>{s.kapasitas_per_hari}</td><td>{s.status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h3>Daftarkan SPPG</h3>
        <label className="field" htmlFor="m-sppg-nama"><span>Nama</span>
          <input id="m-sppg-nama" value={sppgForm.nama} onChange={(e) => setSppgForm({ ...sppgForm, nama: e.target.value })} /></label>
        <label className="field" htmlFor="m-sppg-alamat"><span>Alamat</span>
          <input id="m-sppg-alamat" value={sppgForm.alamat} onChange={(e) => setSppgForm({ ...sppgForm, alamat: e.target.value })} /></label>
        <label className="field" htmlFor="m-sppg-kap"><span>Kapasitas per hari</span>
          <input id="m-sppg-kap" type="number" min={1} value={sppgForm.kapasitas_per_hari}
            onChange={(e) => setSppgForm({ ...sppgForm, kapasitas_per_hari: Number(e.target.value) })} /></label>
        <button className="btn primary" onClick={() => void addSppg()} disabled={sppg.busy}>Tambah SPPG</button>
      </section>

      <section className="card" style={{ marginBottom: 0 }}>
        <div className="row">
          <h2 style={{ margin: 0 }}>Sekolah</h2>
          <button className="btn" style={{ marginLeft: "auto" }} onClick={() => void loadSchools()} disabled={schools.busy}>Muat</button>
        </div>
        <Feedback state={schools.state} />
        {schoolList.length === 0 && <Empty>Belum ada sekolah terdaftar.</Empty>}
        {schoolList.length > 0 && (
          <div className="table-scroll" style={{ marginTop: 10 }}>
            <table>
              <thead><tr><th>ID</th><th>Nama</th><th>SPPG</th><th>Kuota</th></tr></thead>
              <tbody>
                {schoolList.map((s, i) => (
                  <tr key={i}><td className="mono">{s.id}</td><td>{s.nama}</td><td className="mono">{s.sppg_id}</td><td>{s.kuota_porsi_per_hari}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h3>Daftarkan sekolah</h3>
        <label className="field" htmlFor="m-sch-nama"><span>Nama</span>
          <input id="m-sch-nama" value={schoolForm.nama} onChange={(e) => setSchoolForm({ ...schoolForm, nama: e.target.value })} /></label>
        <label className="field" htmlFor="m-sch-sppg"><span>SPPG</span>
          <select id="m-sch-sppg" value={schoolForm.sppg_id} onChange={(e) => setSchoolForm({ ...schoolForm, sppg_id: e.target.value })}>
            <option value="">— pilih SPPG —</option>
            {sppgList.map((s) => <option key={s.id} value={s.id}>{s.nama} · {s.id}</option>)}
          </select></label>
        <label className="field" htmlFor="m-sch-kuota"><span>Kuota porsi per hari</span>
          <input id="m-sch-kuota" type="number" min={1} value={schoolForm.kuota_porsi_per_hari}
            onChange={(e) => setSchoolForm({ ...schoolForm, kuota_porsi_per_hari: Number(e.target.value) })} /></label>
        <button className="btn primary" onClick={() => void addSchool()} disabled={schools.busy}>Tambah sekolah</button>
      </section>

      <section className="card" style={{ marginBottom: 0 }}>
        <div className="row">
          <h2 style={{ margin: 0 }}>Koordinat lokasi</h2>
          <button className="btn" style={{ marginLeft: "auto" }} onClick={() => void loadLocs()} disabled={locs.busy}>Muat</button>
        </div>
        <label className="field" htmlFor="m-loc-kind" style={{ marginTop: 10 }}><span>Jenis</span>
          <select id="m-loc-kind" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
            {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select></label>
        <Feedback state={locs.state} />
        {locList.length === 0 && <Empty>Belum ada koordinat tersimpan untuk jenis ini.</Empty>}
        {locList.length > 0 && (
          <div className="table-scroll" style={{ marginTop: 10 }}>
            <table>
              <thead><tr><th>ID</th><th>Lat</th><th>Lon</th><th>Jam makan</th></tr></thead>
              <tbody>
                {locList.map((l, i) => (
                  <tr key={i}><td className="mono">{l.id}</td><td className="mono">{l.lat}</td><td className="mono">{l.lon}</td><td>{l.jam_makan ?? "—"}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h3>Simpan koordinat</h3>
        <label className="field" htmlFor="m-loc-ref"><span>ID referensi ({KINDS.find((k) => k.value === kind)?.label})</span>
          <input id="m-loc-ref" value={locForm.ref_id} onChange={(e) => setLocForm({ ...locForm, ref_id: e.target.value })} /></label>
        <div className="row">
          <label className="field" htmlFor="m-loc-lat" style={{ flex: 1, margin: 0 }}><span>Latitude</span>
            <input id="m-loc-lat" type="number" step="any" value={locForm.lat} onChange={(e) => setLocForm({ ...locForm, lat: e.target.value })} /></label>
          <label className="field" htmlFor="m-loc-lon" style={{ flex: 1, margin: 0 }}><span>Longitude</span>
            <input id="m-loc-lon" type="number" step="any" value={locForm.lon} onChange={(e) => setLocForm({ ...locForm, lon: e.target.value })} /></label>
        </div>
        <button className="btn primary" style={{ marginTop: 10 }} onClick={() => void saveLoc()} disabled={locs.busy}>Simpan lokasi</button>
      </section>
    </div>
  );
}
