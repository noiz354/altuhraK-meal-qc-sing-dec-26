// Tab Kiriman & QR: (1) buat kiriman ke sekolah, (2) QR sekali-pakai untuk
// mengikat HP sekolah, (3) daftar kiriman terbaru. Tanpa ID mentah di layar.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@shared/ui/shadcn/button";
import { Badge } from "@shared/ui/shadcn/card";
import { Input } from "@shared/ui/shadcn/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@shared/ui/shadcn/data";
import { createBatch, createDeviceLink, listBatches, type BatchRow, type DeviceLink } from "../api.ts";
import {
  errText, hariIni, LoadState, NoticeBar, SchoolPicker, SppgPicker, StepCard, tanggalPanjang, useMaster, type Notice,
} from "./ui.tsx";

const STATUS: Record<string, { label: string; tone: "secondary" | "default" | "destructive" | "outline" }> = {
  dikirim: { label: "Dikirim", tone: "outline" },
  diterima: { label: "Diterima sekolah", tone: "secondary" },
  dihitung: { label: "Sisa dihitung", tone: "secondary" },
  dibalikkan: { label: "Ompreng kembali", tone: "default" },
  tidak_diterima: { label: "Ditolak sekolah", tone: "destructive" },
};
const PORSI = [50, 100, 150, 200, 300];
// URL aplikasi sekolah (opsional). Tanpa ini QR berisi kode saja; aplikasi
// sekolah menerima kode mentah maupun URL ?kode= (frontend/sekolah/src/App.tsx redeemQr).
const SEKOLAH_URL = ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_SEKOLAH_URL || "").replace(/\/$/, "");

function menitLagi(iso: string | null, now: number): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : Math.max(0, Math.round((t - now) / 60000));
}

function QrImage({ text }: { text: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let alive = true;
    setSvg(null); setErr(false);
    // Lazy-load: pustaka QR hanya dimuat saat QR pertama dibuat (AGENTS.md §3A).
    import("qrcode")
      .then((m) => m.toString(text, { type: "svg", margin: 1, width: 220, errorCorrectionLevel: "M" }))
      .then((s) => { if (alive) setSvg(s); })
      .catch(() => { if (alive) setErr(true); });
    return () => { alive = false; };
  }, [text]);
  if (err) return <p className="hint" role="alert">Gambar QR gagal dibuat. Pakai kode teks di samping.</p>;
  if (!svg) return <div className="kl-qr kl-qr-wait" aria-label="Membuat QR" />;
  return <div className="kl-qr" role="img" aria-label="Kode QR untuk HP sekolah" dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function KirimanTab() {
  const m = useMaster();
  const [sppgId, setSppgId] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const [tanggal, setTanggal] = useState(hariIni());
  const [porsi, setPorsi] = useState(100);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [created, setCreated] = useState<BatchRow | null>(null);

  // QR
  const [qrSchool, setQrSchool] = useState("");
  const [qr, setQr] = useState<DeviceLink | null>(null);
  const [qrBusy, setQrBusy] = useState(false);
  const [qrNotice, setQrNotice] = useState<Notice>(null);
  const [now, setNow] = useState(Date.now());

  // Kiriman terbaru
  const [rows, setRows] = useState<BatchRow[]>([]);
  const [rowsLoading, setRowsLoading] = useState(true);
  const [rowsErr, setRowsErr] = useState<string | null>(null);
  const loadRows = useCallback(() => {
    setRowsLoading(true); setRowsErr(null);
    listBatches().then((r) => setRows(r.items ?? []))
      .catch((e) => setRowsErr(errText(e, "Daftar kiriman belum bisa dimuat.")))
      .finally(() => setRowsLoading(false));
  }, []);
  useEffect(() => { loadRows(); }, [loadRows]);

  // Satu dapur saja -> pilih otomatis.
  useEffect(() => { if (!sppgId && m.sppg.length === 1) setSppgId(m.sppg[0].id); }, [m.sppg, sppgId]);
  // Porsi default = kuota harian sekolah.
  useEffect(() => {
    const s = m.schools.find((x) => x.id === schoolId);
    if (s?.kuota_porsi_per_hari) setPorsi(s.kuota_porsi_per_hari);
  }, [schoolId, m.schools]);
  // Hitung mundur masa berlaku QR.
  useEffect(() => {
    if (!qr) return;
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, [qr]);

  const canCreate = !!sppgId && !!schoolId && !!tanggal && porsi > 0 && !busy;

  async function onCreate() {
    if (!canCreate) return;
    setBusy(true); setNotice(null); setCreated(null);
    try {
      const r = await createBatch({ sppg_id: sppgId, school_id: schoolId, tanggal, porsi }) as BatchRow;
      setCreated(r);
      setNotice({ kind: "ok", text: `Kiriman ke ${m.schoolName(schoolId)} untuk ${tanggalPanjang(tanggal)} (${porsi} porsi) tercatat.` });
      setQrSchool(schoolId);
      loadRows();
    } catch (e) {
      setNotice({ kind: "err", text: errText(e, "Kiriman gagal dibuat. Coba lagi.") });
    } finally { setBusy(false); }
  }

  async function onQr() {
    if (!qrSchool) { setQrNotice({ kind: "err", text: "Pilih sekolah dulu." }); return; }
    setQrBusy(true); setQrNotice(null); setQr(null);
    try {
      setQr(await createDeviceLink(qrSchool));
      setNow(Date.now());
    } catch (e) {
      setQrNotice({ kind: "err", text: errText(e, "Kode QR gagal dibuat. Coba lagi.") });
    } finally { setQrBusy(false); }
  }

  const qrText = qr ? (SEKOLAH_URL ? `${SEKOLAH_URL}/?kode=${qr.code}` : qr.code) : "";
  const sisa = qr ? menitLagi(qr.kedaluwarsa, now) : null;
  const expired = sisa === 0;
  const recent = useMemo(() => rows.slice(0, 8), [rows]);

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); setQrNotice({ kind: "ok", text: "Kode disalin." }); }
    catch { setQrNotice({ kind: "info", text: "Salin manual: pilih kode lalu salin." }); }
  }

  return (
    <div className="kl-stack">
      <StepCard n={1} title="Buat kiriman" desc="Catat makanan yang berangkat dari dapur ke satu sekolah.">
        <LoadState loading={m.loading} error={m.error} onRetry={m.reload}>
          <div className="field-row">
            <SppgPicker id="kr-sppg" value={sppgId} onChange={(v) => { setSppgId(v); setSchoolId(""); }} sppg={m.sppg} />
            <SchoolPicker id="kr-school" value={schoolId} onChange={setSchoolId} schools={m.schools} sppgId={sppgId} />
            <label className="field" htmlFor="kr-tgl"><span>Tanggal kirim</span>
              <Input id="kr-tgl" type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
            </label>
          </div>
          <fieldset className="kl-fieldset">
            <legend>Jumlah porsi</legend>
            <div className="porsi-picks" role="radiogroup" aria-label="Pilih porsi cepat">
              {PORSI.map((p) => (
                <button key={p} type="button" role="radio" aria-checked={porsi === p} className={`chip${porsi === p ? " on" : ""}`} onClick={() => setPorsi(p)}>{p}</button>
              ))}
              <Input aria-label="Porsi lain" type="number" min={1} className="kl-porsi-input" value={porsi} onChange={(e) => setPorsi(Math.max(0, Number(e.target.value) || 0))} />
            </div>
          </fieldset>
          <div className="kl-actions">
            <Button onClick={() => void onCreate()} disabled={!canCreate}>{busy ? "Menyimpan…" : "Buat kiriman"}</Button>
            {!schoolId && <span className="hint">Pilih dapur dan sekolah dulu.</span>}
          </div>
          <NoticeBar notice={notice} />
          {created && (
            <div className="kl-next">
              <span>Langkah berikut: ikat HP sekolah supaya sekolah bisa konfirmasi terima dan foto sisa ompreng.</span>
              <Button variant="secondary" onClick={() => { setQrSchool(created.school_id); void onQrFor(created.school_id); }}>Buat QR untuk sekolah ini</Button>
            </div>
          )}
        </LoadState>
      </StepCard>

      <StepCard n={2} title="QR untuk HP sekolah" desc="Sekolah memindai QR ini sekali dari aplikasi Sekolah. Tidak perlu mengetik ID.">
        <div className="field-row">
          <SchoolPicker id="qr-school" value={qrSchool} onChange={(v) => { setQrSchool(v); setQr(null); }} schools={m.schools} />
        </div>
        <div className="kl-actions">
          <Button onClick={() => void onQr()} disabled={!qrSchool || qrBusy}>{qrBusy ? "Membuat…" : qr ? "Buat QR baru" : "Buat QR"}</Button>
        </div>
        <NoticeBar notice={qrNotice} />
        {qr && (
          <div className={`kl-qr-box${expired ? " expired" : ""}`}>
            <QrImage text={qrText} />
            <div className="kl-qr-info">
              <strong>{m.schoolName(qr.school_id)}</strong>
              <p className="hint">
                {expired ? "Kode sudah kedaluwarsa. Buat QR baru." : sisa != null ? `Berlaku ${sisa} menit lagi, sekali pakai.` : "Sekali pakai."}
              </p>
              <ol className="kl-howto">
                <li>Buka aplikasi <b>Sekolah</b> di HP sekolah.</li>
                <li>Pilih <b>Pindai QR</b>, arahkan kamera ke kode ini.</li>
                <li>HP langsung terikat ke {m.schoolName(qr.school_id)}.</li>
              </ol>
              <p className="hint">Kamera tidak bisa? Ketik kode ini di aplikasi Sekolah:</p>
              <div className="kl-code-row">
                <code className="kl-code">{qr.code}</code>
                <Button size="sm" variant="secondary" onClick={() => void copy(qr.code)}>Salin kode</Button>
                <Button size="sm" variant="ghost" onClick={() => window.print()}>Cetak</Button>
              </div>
            </div>
          </div>
        )}
      </StepCard>

      <StepCard title="Kiriman terbaru" desc="8 kiriman terakhir dari semua dapur." aside={<Button size="sm" variant="ghost" onClick={loadRows}>Muat ulang</Button>}>
        <LoadState loading={rowsLoading} error={rowsErr} onRetry={loadRows} empty={!recent.length} emptyText="Belum ada kiriman. Buat kiriman pertama di atas.">
          <div className="table-scroll">
            <Table>
              <TableHeader><TableRow><TableHead>Sekolah</TableHead><TableHead>Tanggal</TableHead><TableHead className="tnum">Porsi</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {recent.map((b) => {
                  const st = STATUS[b.status] ?? { label: b.status, tone: "default" as const };
                  return (
                    <TableRow key={b.batch_id}>
                      <TableCell>{m.schoolName(b.school_id)}</TableCell>
                      <TableCell>{tanggalPanjang(b.tanggal)}</TableCell>
                      <TableCell className="tnum">{b.porsi}</TableCell>
                      <TableCell><Badge variant={st.tone}>{st.label}</Badge></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </LoadState>
      </StepCard>
    </div>
  );

  async function onQrFor(id: string) {
    setQrBusy(true); setQrNotice(null); setQr(null);
    try { setQr(await createDeviceLink(id)); setNow(Date.now()); }
    catch (e) { setQrNotice({ kind: "err", text: errText(e, "Kode QR gagal dibuat. Coba lagi.") }); }
    finally { setQrBusy(false); }
  }
}
