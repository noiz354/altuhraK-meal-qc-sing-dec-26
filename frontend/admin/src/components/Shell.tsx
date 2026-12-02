// Shell admin: sidebar persisten (desktop) / bar tab (mobile) + topbar dengan
// pemilih batch global. Semua fitur yang butuh batch memakai satu pilihan ini,
// menggantikan instruksi lama "pakai batch yang dipilih di A02 di atas".
import type { ReactNode } from "react";
import { Activity, ClipboardCheck, Database, Film, LayoutDashboard, Sparkles } from "lucide-react";
import type { Batch } from "@shared/schemas";

export type RouteId = "ringkasan" | "sidak" | "ai" | "galeri" | "operasional" | "master";

export const ROUTES: { id: RouteId; label: string; group: string; icon: typeof Activity }[] = [
  { id: "ringkasan", label: "Ringkasan", group: "Pantau", icon: LayoutDashboard },
  { id: "sidak", label: "Sidak & Audit", group: "Pantau", icon: ClipboardCheck },
  { id: "ai", label: "AI & Korpus", group: "Analisis", icon: Sparkles },
  { id: "galeri", label: "Galeri segmen", group: "Analisis", icon: Film },
  { id: "operasional", label: "Operasional", group: "Sistem", icon: Activity },
  { id: "master", label: "Data master", group: "Sistem", icon: Database },
];

export function routeFromHash(hash: string): RouteId {
  const id = hash.replace(/^#\/?/, "").split("?")[0];
  return (ROUTES.find((r) => r.id === id)?.id ?? "ringkasan") as RouteId;
}

export function Shell({
  route,
  batches,
  batchId,
  onBatch,
  children,
}: {
  route: RouteId;
  batches: Batch[];
  batchId: string;
  onBatch: (id: string) => void;
  children: ReactNode;
}) {
  const current = ROUTES.find((r) => r.id === route) ?? ROUTES[0];
  const groups = [...new Set(ROUTES.map((r) => r.group))];

  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Navigasi admin">
        <div className="brand">
          <span className="brand-mark" aria-hidden>MQ</span>
          <span>
            <span className="brand-name">Meal QC</span>
            <span className="brand-sub">Admin</span>
          </span>
        </div>
        {groups.map((g) => (
          <div key={g} style={{ display: "contents" }}>
            <div className="nav-group">{g}</div>
            {ROUTES.filter((r) => r.group === g).map((r) => {
              const Icon = r.icon;
              return (
                <a key={r.id} className="nav-link" href={`#/${r.id}`} aria-current={route === r.id ? "page" : undefined}>
                  <Icon size={16} aria-hidden />
                  {r.label}
                </a>
              );
            })}
          </div>
        ))}
        <div className="sidebar-foot">
          ENV lokal · API key <span className="mono">dev-admin-token</span>
          <br />
          Semua aksi tercatat di jejak audit.
        </div>
      </nav>

      <div>
        <header className="topbar">
          <div>
            <h1>{current.label}</h1>
            <div className="crumb">{current.group}</div>
          </div>
          <div className="row-end" />
          <label className="row" style={{ gap: 6 }}>
            <span className="crumb">Batch aktif</span>
            <select
              id="global-batch"
              value={batchId}
              onChange={(e) => onBatch(e.target.value)}
              style={{ width: "auto", minWidth: 220 }}
            >
              <option value="">— pilih batch —</option>
              {batches.map((b) => (
                <option key={b.batch_id} value={b.batch_id}>
                  {b.school_id} · {b.tanggal} · {b.batch_id.slice(0, 8)}
                </option>
              ))}
            </select>
          </label>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
