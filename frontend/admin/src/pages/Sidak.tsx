// A01 Sidak + A02 Jejak audit. Dua alur yang saling melengkapi: catat inspeksi
// lapangan, lalu verifikasi rantai hash batch. Batch dipilih global di topbar.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Audit, Batch } from "@shared/schemas";
import { AuditSchema } from "@shared/schemas";
import { InspectFormSchema, StrataSchema } from "@shared/forms";
import { clearDraft, debounce, guardedSubmit, loadDraft, resetIdem, saveDraft, stableIdem } from "@shared/flowGuard";
import { createInspection, getAudit, listSchools } from "../api";
import { Empty, Feedback, Tag, useAction } from "../lib/action";

type SchoolOpt = { id: string; nama: string };
const STRATA = StrataSchema.options;
const DRAFT_KEY = "mealqc.admin.draft";

export function Sidak({ batches, batchId }: { batches: Batch[]; batchId: string }) {
  const [schools, setSchools] = useState<SchoolOpt[]>([]);
  const [schoolId, setSchoolId] = useState("");
  const [strata, setStrata] = useState<string>("menengah");
  const [checklist, setChecklist] = useState("");
  const [sending, setSending] = useState(false);
  const idemRef = useRef<string | null>(null);
  const sidak = useAction();

  const [audit, setAudit] = useState<Audit | null>(null);
  const auditAct = useAction();

  // Sekolah: opsi dari batch yang ada (selalu tersedia) + hasil cari server.
  const batchSchools = useMemo(
    () => [...new Map(batches.map((b) => [b.school_id, { id: b.school_id, nama: b.school_id }])).values()],
    [batches],
  );
  const options = useMemo(
    () => [...new Map([...batchSchools, ...schools].map((s) => [s.id, s])).values()],
    [batchSchools, schools],
  );

  useEffect(() => {
    listSchools("").then(({ result }) => {
      const items = (result as { items?: SchoolOpt[] } | undefined)?.items;
      if (Array.isArray(items)) setSchools(items.slice(0, 50));
    }).catch(() => undefined);
  }, []);

  const search = useMemo(
    () => debounce((q: string) => {
      listSchools(q).then(({ result }) => {
        const items = (result as { items?: SchoolOpt[] } | undefined)?.items;
        if (Array.isArray(items)) setSchools(items.slice(0, 50));
      }).catch(() => undefined);
    }, 300),
    [],
  );

  useEffect(() => {
    const d = loadDraft<{ schoolId?: string; strata?: string; checklist?: string }>(DRAFT_KEY);
    if (d?.schoolId) setSchoolId(d.schoolId);
    if (d?.strata) setStrata(d.strata);
    if (d?.checklist) setChecklist(d.checklist);
  }, []);
  useEffect(() => { saveDraft(DRAFT_KEY, { schoolId, strata, checklist }); }, [schoolId, strata, checklist]);

  const tags = checklist.split(",").map((s) => s.trim()).filter(Boolean);
  const tooMany = tags.length > 8;

  async function submit() {
    const parsed = InspectFormSchema.safeParse({ school_id: schoolId, strata, checklist });
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      sidak.setState({ kind: "err", msg: first?.message ?? "Form sidak belum lengkap.", next: "Lengkapi sekolah, strata, dan checklist" });
      return;
    }
    await guardedSubmit(sending, setSending, async () => {
      await sidak.run(async () => {
        const r = await createInspection(parsed.data.school_id, parsed.data.strata, parsed.data.checklist);
        if (!r.error) {
          clearDraft(DRAFT_KEY);
          resetIdem(idemRef);
        }
        return r;
      }, "Sidak tercatat dan masuk rantai audit.");
    }, () => sidak.setState({ kind: "busy" }));
  }

  async function verify() {
    if (!batchId) {
      auditAct.setState({ kind: "err", msg: "Batch belum dipilih.", next: "Pilih batch di bilah atas" });
      return;
    }
    await auditAct.run(async () => {
      const r = await getAudit(batchId);
      if (!r.error) {
        const parsed = AuditSchema.safeParse(r.result ?? {});
        if (parsed.success) setAudit(parsed.data);
      }
      return r;
    }, "Rantai audit diverifikasi.");
  }

  return (
    <div className="grid grid-2">
      <section className="card" style={{ marginBottom: 0 }}>
        <h2>A01 · Catat sidak</h2>
        <p className="hint" style={{ marginTop: 0 }}>Inspeksi lapangan dicatat ke rantai audit bersama batch.</p>

        <label className="field" htmlFor="adm-school">
          <span>Sekolah</span>
          <input
            id="adm-school"
            list="adm-school-list"
            value={schoolId}
            onChange={(e) => { setSchoolId(e.target.value); search(e.target.value); }}
            placeholder="Cari nama atau ID sekolah"
            autoComplete="off"
          />
        </label>
        <datalist id="adm-school-list">
          {options.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}
        </datalist>

        <label className="field" htmlFor="adm-strata">
          <span>Strata</span>
          <select id="adm-strata" value={strata} onChange={(e) => setStrata(e.target.value)}>
            {STRATA.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>

        <label className="field" htmlFor="adm-checklist">
          <span>Checklist (pisahkan koma, maksimal 8)</span>
          <input
            id="adm-checklist"
            value={checklist}
            onChange={(e) => setChecklist(e.target.value)}
            placeholder="cuci tangan, suhu penyimpanan, kebersihan alat"
          />
        </label>

        <div className="row" style={{ gap: 6, marginBottom: 10 }}>
          {tags.slice(0, 8).map((t, i) => <Tag key={`${t}-${i}`} tone="ok">{t}</Tag>)}
          {tooMany && <Tag tone="alert">lebih dari 8 — dipotong</Tag>}
          {tags.length > 0 && <span className="hint" style={{ margin: 0 }}>{Math.min(tags.length, 8)}/8 item</span>}
        </div>

        <div className="row">
          <button className="btn primary" onClick={() => void submit()} disabled={sending}>
            {sending ? "Mengirim…" : "Catat sidak"}
          </button>
          <span className="hint" style={{ margin: 0 }}>Draf tersimpan otomatis di perangkat ini.</span>
        </div>
        <Feedback state={sidak.state} />
      </section>

      <section className="card" style={{ marginBottom: 0 }}>
        <h2>A02 · Jejak audit hash-chain</h2>
        <div className="row">
          <button className="btn" onClick={() => void verify()}>Verifikasi rantai</button>
          {audit && (
            <Tag tone={audit.chain_ok ? "ok" : "alert"}>{audit.chain_ok ? "rantai utuh" : "rantai rusak"}</Tag>
          )}
          {audit && <span className="hint" style={{ margin: 0 }}>{audit.rows?.length ?? 0} baris</span>}
        </div>
        <Feedback state={auditAct.state} />

        {!batchId && <Empty>Pilih batch di bilah atas untuk memeriksa rantai.</Empty>}
        {batchId && !audit && auditAct.state.kind === "idle" && <Empty>Tekan “Verifikasi rantai” untuk membaca jejak batch ini.</Empty>}
        {audit && (audit.rows?.length ?? 0) === 0 && <Empty>Batch ini belum punya catatan audit.</Empty>}

        {audit && (audit.rows?.length ?? 0) > 0 && (
          <div className="table-scroll" style={{ marginTop: 10 }}>
            <table>
              <thead>
                <tr><th>Seq</th><th>Event</th><th>Prev hash</th><th>Row hash</th><th>Waktu</th></tr>
              </thead>
              <tbody>
                {audit.rows?.slice(0, 20).map((r, i) => {
                  const row = r as { seq?: number; event?: string; prev_hash?: string; row_hash?: string; created_at?: string };
                  return (
                    <tr key={i}>
                      <td className="mono">{row.seq ?? i + 1}</td>
                      <td>{row.event}</td>
                      <td className="mono" title={row.prev_hash}>{String(row.prev_hash ?? "—").slice(0, 10)}…</td>
                      <td className="mono" title={row.row_hash}>{String(row.row_hash ?? "—").slice(0, 10)}…</td>
                      <td className="mono">{row.created_at ? new Date(row.created_at).toLocaleString("id-ID") : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
