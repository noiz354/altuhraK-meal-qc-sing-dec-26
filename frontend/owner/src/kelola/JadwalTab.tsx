// Tab Jadwal: kalender 2 minggu per dapur. Klik hari -> isi menu + porsi.
// Dulu hanya formulir simpan tanpa bisa melihat jadwal yang sudah ada.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@shared/ui/shadcn/button";
import { Input } from "@shared/ui/shadcn/input";
import { listSchedules, putSchedule, type ScheduleRow } from "../api.ts";
import { errText, hariIni, LoadState, NoticeBar, SppgPicker, StepCard, tambahHari, useMaster, type Notice } from "./ui.tsx";

const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

/** Senin pada minggu tanggal iso. */
function senin(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  const off = (d.getDay() + 6) % 7;
  return tambahHari(iso, -off);
}

export function JadwalTab() {
  const m = useMaster();
  const [sppgId, setSppgId] = useState("");
  const [mulai, setMulai] = useState(senin(hariIni()));
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ tanggal: string; menu: string; porsi: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => { if (!sppgId && m.sppg.length === 1) setSppgId(m.sppg[0].id); }, [m.sppg, sppgId]);
  const akhir = tambahHari(mulai, 13);
  const hari = useMemo(() => Array.from({ length: 14 }, (_, i) => tambahHari(mulai, i)), [mulai]);
  const byDate = useMemo(() => Object.fromEntries(rows.map((r) => [r.tanggal, r])), [rows]);
  const totalPorsiDefault = useMemo(
    () => m.schools.filter((s) => s.sppg_id === sppgId).reduce((a, s) => a + (s.kuota_porsi_per_hari || 0), 0) || 100,
    [m.schools, sppgId],
  );

  const load = useCallback(() => {
    if (!sppgId) return;
    setLoading(true); setError(null);
    listSchedules(sppgId, mulai, akhir)
      .then((r) => setRows(r.items ?? []))
      .catch((e) => setError(errText(e, "Jadwal belum bisa dimuat.")))
      .finally(() => setLoading(false));
  }, [sppgId, mulai, akhir]);
  useEffect(() => { load(); }, [load]);

  function openDay(t: string) {
    const r = byDate[t];
    setNotice(null);
    setEdit({ tanggal: t, menu: r?.menu ?? "", porsi: r?.porsi ?? totalPorsiDefault });
  }

  async function onSave() {
    if (!edit || !edit.menu.trim() || edit.porsi < 1) return;
    setSaving(true); setNotice(null);
    try {
      await putSchedule(sppgId, edit.tanggal, { sppg_id: sppgId, tanggal: edit.tanggal, menu: edit.menu.trim(), porsi: edit.porsi });
      setNotice({ kind: "ok", text: `Jadwal ${new Date(`${edit.tanggal}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })} tersimpan.` });
      setEdit(null);
      load();
    } catch (e) { setNotice({ kind: "err", text: errText(e, "Jadwal gagal disimpan.") }); }
    finally { setSaving(false); }
  }

  const terisi = hari.filter((t) => byDate[t]).length;
  const today = hariIni();

  return (
    <div className="kl-stack">
      <StepCard title="Jadwal masak dapur" desc="Menu dan jumlah porsi per hari. Klik satu hari untuk mengisi atau mengubah.">
        <LoadState loading={m.loading} error={m.error} onRetry={m.reload}>
          <div className="kl-toolbar">
            <SppgPicker id="jd-sppg" value={sppgId} onChange={setSppgId} sppg={m.sppg} />
            {sppgId && (
              <div className="kl-week-nav" aria-label="Pindah periode">
                <Button size="sm" variant="secondary" onClick={() => setMulai(tambahHari(mulai, -14))}>‹ 2 minggu lalu</Button>
                <Button size="sm" variant="ghost" onClick={() => setMulai(senin(hariIni()))}>Minggu ini</Button>
                <Button size="sm" variant="secondary" onClick={() => setMulai(tambahHari(mulai, 14))}>2 minggu depan ›</Button>
              </div>
            )}
          </div>
          {sppgId && (
            <LoadState loading={loading} error={error} onRetry={load}>
              <p className="hint">{terisi} dari 10 hari sekolah sudah terjadwal.</p>
              <div className="kl-cal" role="grid" aria-label="Kalender jadwal 2 minggu">
                {hari.map((t) => {
                  const d = new Date(`${t}T00:00:00`);
                  const libur = d.getDay() === 0 || d.getDay() === 6;
                  const r = byDate[t];
                  return (
                    <button key={t} type="button" role="gridcell"
                      className={`kl-day${libur ? " libur" : ""}${r ? " isi" : ""}${t === today ? " today" : ""}${edit?.tanggal === t ? " on" : ""}`}
                      onClick={() => openDay(t)} aria-label={`${HARI[d.getDay()]} ${d.getDate()}: ${r ? `${r.menu}, ${r.porsi} porsi` : "belum dijadwalkan"}`}>
                      <span className="kl-day-head">{HARI[d.getDay()]} <b>{d.getDate()}</b></span>
                      {r ? (<><span className="kl-day-menu">{r.menu}</span><small>{r.porsi} porsi</small></>)
                        : <small className="kl-day-empty">{libur ? "Libur" : "Belum ada"}</small>}
                    </button>
                  );
                })}
              </div>
            </LoadState>
          )}
          <NoticeBar notice={notice} />
        </LoadState>
      </StepCard>

      {edit && (
        <StepCard title={`Atur ${new Date(`${edit.tanggal}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}`}
          desc={byDate[edit.tanggal] ? "Ubah menu atau porsi hari ini." : "Hari ini belum terjadwal."}>
          <div className="field-row">
            <label className="field" htmlFor="jd-menu"><span>Menu</span>
              <Input id="jd-menu" value={edit.menu} onChange={(e) => setEdit({ ...edit, menu: e.target.value })} placeholder="mis. Nasi, ayam bakar, sayur bayam, pisang" />
            </label>
            <label className="field" htmlFor="jd-porsi"><span>Porsi</span>
              <Input id="jd-porsi" type="number" min={1} value={edit.porsi} onChange={(e) => setEdit({ ...edit, porsi: Math.max(0, Number(e.target.value) || 0) })} />
            </label>
          </div>
          <p className="hint">Saran porsi: {totalPorsiDefault} (jumlah kuota harian sekolah di dapur ini).</p>
          <div className="kl-actions">
            <Button onClick={() => void onSave()} disabled={saving || !edit.menu.trim() || edit.porsi < 1}>{saving ? "Menyimpan…" : "Simpan jadwal"}</Button>
            <Button variant="ghost" onClick={() => setEdit(null)} disabled={saving}>Batal</Button>
          </div>
        </StepCard>
      )}
    </div>
  );
}
