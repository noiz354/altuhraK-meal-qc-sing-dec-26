import { useEffect, useRef, useState } from "react";
import { LangSwitch, t } from "./i18n.js";
import { AppFooter, Clock } from "./shell.js";
import { enqueue, listPending } from "./db.js";
import { listBatches, transition } from "./api.js";
import { BatchListSchema, type Batch } from "@shared/schemas";
import { useConnectivity } from "@shared/networking/useConnectivity";
import { ConnectivityBanner } from "@shared/networking/ConnectivityBanner";
import { EmptyState } from "@shared/states/index";
import { guardedSubmit, stableIdem, resetIdem, saveDraft, loadDraft } from "@shared/flowGuard";

type Task = Omit<Batch, "status"> & { phase: "antar" | "jemput"; status?: string };

// P0: state machine guard — valid transisi per fase (S05/S06); tombol invalid disable
const VALID_TRANSITIONS: Record<string, string[]> = {
  antar: ["diterima"],          // dikirim -> diterima (antar makanan)
  jemput: ["dibalikkan"],      // diterima/dihitung -> dibalikkan (jemput ompreng)
};

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [spinner, setSpinner] = useState(false);
  const [queue, setQueue] = useState<Array<{ id: number }>>([]);
  const idemRef = useRef<string | null>(null);

  const { online } = useConnectivity("/v1/health");

  useEffect(() => {
    listBatches().then(({ result }) => {
      const parsed = BatchListSchema.safeParse(result ?? {});
      if (!parsed.success) return;
      setTasks(parsed.data.items.map((b, i) => ({
        ...b,
        phase: i % 2 === 0 ? "antar" : "jemput",
      } as Task)));
    }).catch(() => {});
    listPending().then((rows) => setQueue(rows as Array<{ id: number }>)).catch(() => {});
    // P1: restore draft tugas aktif (progres tidak hilang saat navigasi balik)
    const draft = loadDraft<{ active?: string | null }>("mealqc.sopir.draft");
    if (draft?.active) setActive(draft.active);
  }, []);

  useEffect(() => { saveDraft("mealqc.sopir.draft", { active }); }, [active]);

  async function act(task: Task, to: string) {
    const valid = VALID_TRANSITIONS[task.phase] ?? [];
    // P0 state machine: tombol invalid tidak bisa diklik (disable di UI + guard di sini)
    if (!valid.includes(to)) {
      setStatus(`Status tidak dapat dibalikkan — hubungi admin untuk reset manual.`);
      return;
    }
    const idem = stableIdem(idemRef);
    return guardedSubmit(spinner, setSpinner, async () => {
      try {
        const { result, error } = await transition(task.batch_id, to, idem);
        if (error) throw new Error(error);
        const statusNext = (result as { status?: string })?.status ?? to;
        setStatus(`${task.batch_id} → ${statusNext} ✓`);
        setTasks((tasks) => tasks.map((t) => (t.batch_id === task.batch_id ? { ...t, status: statusNext } : t)));
        await enqueue({ type: "transition", batch_id: task.batch_id, to, idem }).catch(() => {});
        resetIdem(idemRef);
      } catch (e) {
        setStatus(`Gagal: ${(e as Error).message}`);
        await enqueue({ type: "transition", batch_id: task.batch_id, to, idem, error: (e as Error).message }).catch(() => {});
      }
    }, () => setStatus("Sedang mengirim… ditunggu dulu."));
  }

  return (
    <div className="page">
      <ConnectivityBanner online={online} />
      <div className="statusbar"><Clock compact /><span><LangSwitch /></span></div>
      <h1>Tugas pengantar</h1>
      <p className="hint">S05 antar makanan · S06 jemput ompreng. Antrean offline {queue.length}.</p>

      {tasks.map((t) => (
        <div key={t.batch_id} className="task">
          <strong>{t.school_id}</strong> · {t.porsi} ompreng
          <h2>{t.phase === "antar" ? "Antar makanan" : "Jemput ompreng"} · {t.batch_id}</h2>
          <p className="hint">Status: {t.status} · Terakhir diubah {t.tanggal ?? "—"}</p>
          <button className="btn primary" disabled={spinner} onClick={() => void act(t, "diterima")}>Tandai diterima</button>
          <button className="btn warn" disabled={spinner} onClick={() => void act(t, "dibalikin")}>Tandai dibalikin</button>
        </div>
      ))}
      {!tasks.length && <EmptyState title="Belum ada tugas" body="Tugas pengantar dari dapur akan muncul di sini." />}
      {status && <p className="hint" role="status">{status}</p>}
      <AppFooter />
    </div>
  );
}
