// Tab Rute: (1) sekolah yang dilayani dapur + pemasok utama, (2) susun urutan
// antar/jemput otomatis -> hasil per kendaraan, bukan JSON.
import { useEffect, useMemo, useState } from "react";
import { Button } from "@shared/ui/shadcn/button";
import { Badge } from "@shared/ui/shadcn/card";
import { Input } from "@shared/ui/shadcn/input";
import { getRoute, optimizeRoute, putRoute, type RoutePlan, type RouteRow } from "../api.ts";
import { errText, hariIni, LoadState, NoticeBar, SppgPicker, Stat, StepCard, tanggalPanjang, useMaster, type Notice } from "./ui.tsx";

const ALASAN: Record<string, string> = {
  tanpa_koordinat: "lokasi sekolah belum diisi",
  melebihi_kapasitas: "muatan melebihi kapasitas kendaraan",
  duplikat: "tercatat dua kali",
  muatan_negatif: "jumlah porsi tidak valid",
};

export function RuteTab({ onGoSistem }: { onGoSistem: () => void }) {
  const m = useMaster();
  const [sppgId, setSppgId] = useState("");
  const [route, setRoute] = useState<RouteRow | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [supplier, setSupplier] = useState("");
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const [tanggal, setTanggal] = useState(hariIni());
  const [mode, setMode] = useState<"antar" | "jemput">("antar");
  const [kendaraan, setKendaraan] = useState(1);
  const [kapasitas, setKapasitas] = useState(300);
  const [plan, setPlan] = useState<RoutePlan | null>(null);
  const [planBusy, setPlanBusy] = useState(false);
  const [planErr, setPlanErr] = useState<{ text: string; depot: boolean } | null>(null);

  useEffect(() => { if (!sppgId && m.sppg.length === 1) setSppgId(m.sppg[0].id); }, [m.sppg, sppgId]);
  const schools = useMemo(() => m.schools.filter((s) => s.sppg_id === sppgId), [m.schools, sppgId]);

  useEffect(() => {
    if (!sppgId) return;
    let alive = true;
    setLoading(true); setLoadErr(null); setRoute(null); setPlan(null); setNotice(null);
    getRoute(sppgId)
      .then((r) => {
        if (!alive) return;
        const row = r as RouteRow;
        setRoute(row); setSupplier(row.supplier ?? "");
        setPicked(Object.fromEntries((row.sekolah_ids ?? []).map((id) => [id, true])));
      })
      .catch((e) => {
        if (!alive) return;
        const code = (e as { code?: string }).code;
        if (code === "not_found") { setSupplier(""); setPicked({}); return; } // belum ada rute = kosong, bukan error
        setLoadErr(errText(e, "Rute belum bisa dimuat."));
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [sppgId]);

  const dipilih = schools.filter((s) => picked[s.id]).map((s) => s.id);

  async function onSave() {
    setSaving(true); setNotice(null);
    try {
      await putRoute(sppgId, { sppg_id: sppgId, supplier: supplier.trim(), sekolah_ids: dipilih });
      setRoute({ sppg_id: sppgId, supplier: supplier.trim(), sekolah_ids: dipilih });
      setNotice({ kind: "ok", text: `Rute ${m.sppgName(sppgId)} tersimpan: ${dipilih.length} sekolah.` });
    } catch (e) { setNotice({ kind: "err", text: errText(e, "Rute gagal disimpan.") }); }
    finally { setSaving(false); }
  }

  async function onPlan() {
    setPlanBusy(true); setPlanErr(null); setPlan(null);
    try {
      setPlan(await optimizeRoute(sppgId, { tanggal, mode, kendaraan, kapasitas }) as RoutePlan);
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      setPlanErr({ text: errText(e, "Urutan belum bisa disusun."), depot: code === "depot_tanpa_koordinat" });
    } finally { setPlanBusy(false); }
  }

  return (
    <div className="kl-stack">
      <StepCard n={1} title="Sekolah yang dilayani" desc="Tentukan sekolah yang diantar dari dapur ini dan pemasok utamanya.">
        <LoadState loading={m.loading} error={m.error} onRetry={m.reload}>
          <div className="field-row">
            <SppgPicker id="rt-sppg" value={sppgId} onChange={setSppgId} sppg={m.sppg} />
          </div>
          {sppgId && (
            <LoadState loading={loading} error={loadErr}>
              {!route && <p className="hint">Dapur ini belum punya rute. Pilih sekolah lalu simpan.</p>}
              <label className="field" htmlFor="rt-supplier"><span>Pemasok utama</span>
                <Input id="rt-supplier" value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="mis. Tani Makmur" />
              </label>
              <fieldset className="kl-fieldset">
                <legend>Sekolah ({dipilih.length} dari {schools.length} dipilih)</legend>
                {schools.length === 0 ? <p className="kl-empty">Dapur ini belum punya sekolah terdaftar.</p> : (
                  <div className="kl-check-grid">
                    {schools.map((s) => (
                      <label key={s.id} className={`kl-check${picked[s.id] ? " on" : ""}`}>
                        <input type="checkbox" checked={!!picked[s.id]} onChange={(e) => setPicked((p) => ({ ...p, [s.id]: e.target.checked }))} />
                        <span>{s.nama}<small>{s.kuota_porsi_per_hari} porsi/hari</small></span>
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
              <div className="kl-actions">
                <Button onClick={() => void onSave()} disabled={saving || !supplier.trim()}>{saving ? "Menyimpan…" : "Simpan rute"}</Button>
                {!supplier.trim() && <span className="hint">Isi pemasok utama dulu.</span>}
              </div>
              <NoticeBar notice={notice} />
            </LoadState>
          )}
        </LoadState>
      </StepCard>

      {sppgId && (
        <StepCard n={2} title="Susun urutan pengantaran" desc="Sistem mengusulkan urutan sekolah per kendaraan dari kiriman di tanggal itu. Sopir tetap memutuskan.">
          <div className="field-row">
            <label className="field" htmlFor="rt-tgl"><span>Tanggal</span><Input id="rt-tgl" type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} /></label>
            <div className="field"><span>Jenis</span>
              <div className="kl-seg" role="radiogroup" aria-label="Jenis perjalanan">
                {(["antar", "jemput"] as const).map((x) => (
                  <button key={x} type="button" role="radio" aria-checked={mode === x} className={mode === x ? "on" : ""} onClick={() => setMode(x)}>
                    {x === "antar" ? "Antar makanan" : "Jemput ompreng"}
                  </button>
                ))}
              </div>
            </div>
            <label className="field" htmlFor="rt-kend"><span>Jumlah kendaraan</span><Input id="rt-kend" type="number" min={1} max={50} value={kendaraan} onChange={(e) => setKendaraan(Math.max(1, Number(e.target.value) || 1))} /></label>
            <label className="field" htmlFor="rt-kap"><span>Muatan per kendaraan (porsi)</span><Input id="rt-kap" type="number" min={1} value={kapasitas} onChange={(e) => setKapasitas(Math.max(1, Number(e.target.value) || 1))} /></label>
          </div>
          <div className="kl-actions">
            <Button onClick={() => void onPlan()} disabled={planBusy}>{planBusy ? "Menyusun…" : "Susun urutan"}</Button>
          </div>
          {planErr && (
            <div className="kl-warn-line" role="alert">
              {planErr.text}{" "}
              {planErr.depot && <button type="button" className="btn kl-inline-btn" onClick={onGoSistem}>Isi lokasi dapur</button>}
            </div>
          )}
          {plan && (
            <div className="kl-stack">
              <div className="kl-summary">
                <Stat label="Sekolah" value={plan.ringkasan.jumlah_sekolah} />
                <Stat label="Perjalanan" value={`${plan.ringkasan.jumlah_trip} trip · ${plan.ringkasan.kendaraan_dipakai} kendaraan`} />
                <Stat label="Total jarak" value={`${plan.ringkasan.total_jarak_km} km`} />
                <Stat label="Lebih hemat" value={`${plan.ringkasan.hemat_persen}%`} tone={plan.ringkasan.hemat_persen > 0 ? "ok" : undefined} />
                <Stat label="Terlambat" value={plan.ringkasan.terlambat} tone={plan.ringkasan.terlambat ? "bad" : "ok"} />
              </div>
              {plan.ringkasan.armada_kurang && <p className="kl-warn-line">Kendaraan kurang: sebagian kendaraan harus jalan lebih dari sekali.</p>}
              {plan.routes.length === 0 && <p className="kl-empty">Tidak ada kiriman {mode === "antar" ? "berangkat" : "untuk dijemput"} pada {tanggalPanjang(tanggal)}.</p>}
              {plan.routes.map((r) => (
                <div key={`${r.kendaraan}-${r.trip}`} className="kl-trip">
                  <div className="kl-trip-head">
                    <strong>Kendaraan {r.kendaraan}{r.trip > 1 ? ` · trip ${r.trip}` : ""}</strong>
                    <span className="hint">Berangkat {r.berangkat} · kembali {r.kembali} · {r.jarak_km} km · {r.muatan} porsi</span>
                  </div>
                  <ol className="kl-stops">
                    {r.stops.map((s) => (
                      <li key={s.urutan}>
                        <span className="kl-stop-num">{s.urutan}</span>
                        <span className="kl-stop-main"><b>{m.schoolName(s.id)}</b><small>{s.muatan} porsi · {s.jarak_dari_sebelumnya_km} km dari titik sebelumnya</small></span>
                        <span className="kl-stop-time">Tiba {s.tiba}{s.batas ? ` · batas ${s.batas}` : ""}</span>
                        {s.terlambat ? <Badge variant="destructive">Terlambat</Badge> : <Badge variant="secondary">Tepat waktu</Badge>}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
              {plan.tidak_terlayani.length > 0 && (
                <div className="kl-warn-line">
                  <b>Belum masuk rute:</b>{" "}
                  {plan.tidak_terlayani.map((t) => `${m.schoolName(t.id)} (${ALASAN[t.alasan] ?? t.alasan.replace(/_/g, " ")})`).join(", ")}.{" "}
                  {plan.tidak_terlayani.some((t) => t.alasan === "tanpa_koordinat") && (
                    <button type="button" className="btn kl-inline-btn" onClick={onGoSistem}>Isi lokasi sekolah</button>
                  )}
                </div>
              )}
              {plan.advisory && <p className="hint">{plan.advisory}</p>}
            </div>
          )}
        </StepCard>
      )}
    </div>
  );
}
