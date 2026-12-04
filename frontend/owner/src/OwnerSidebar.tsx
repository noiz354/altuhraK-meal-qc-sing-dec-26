// Sidebar owner — navigasi produksi: grup accordion (Keputusan/Operasional/
// Supplier/Audit) + Command palette global (CommandDialog).
// Aturan skill: Sheet side kiri di HP (drawer), statis di desktop; Command di
// dalam Dialog; Items selalu dalam Group; ikon data-icon tanpa sizing class.
import { useEffect, useMemo, useState } from "react";
import {
  ClipboardCheck, CookingPot, Settings, SlidersHorizontal, ShieldCheck,
  Search, ChevronDown, LayoutDashboard, Truck, FlaskConical, FileText,
} from "lucide-react";
import { Button } from "@shared/ui/shadcn/button";
import { Badge } from "@shared/ui/shadcn/card";
import { Sheet, SheetTitle } from "@shared/ui/shadcn/data";
import { Input } from "@shared/ui/shadcn/input";
import { cn } from "@shared/ui/utils";
import { t } from "./i18n.js";

export type OwnerSection = "keputusan" | "kelola" | "settings" | "cctv";
export type OwnerRoute =
  | { section: OwnerSection }
  | { section: "batch"; batchId: string };

export interface NavItem {
  id: string;
  label: string;
  icon: typeof Settings;
  route: OwnerRoute;
  badge?: string | number;
}

export interface NavGroup {
  id: string;
  label: string;
  icon: typeof Settings;
  items: NavItem[];
}

export function ownerNavGroups(opts: {
  pendingCount: number;
  batchCount: number;
  invoiceCount: number;
}): NavGroup[] {
  return [
    {
      id: "keputusan",
      label: "Keputusan",
      icon: ClipboardCheck,
      items: [
        { id: "keputusan", label: "Ringkasan keputusan", icon: LayoutDashboard, route: { section: "keputusan" }, badge: opts.pendingCount > 0 ? opts.pendingCount : undefined },
      ],
    },
    {
      id: "kelola",
      label: "Operasional",
      icon: SlidersHorizontal,
      items: [
        { id: "kelola", label: "Kelola dapur", icon: CookingPot, route: { section: "kelola" } },
        { id: "kirim", label: `Kiriman (${opts.batchCount})`, icon: Truck, route: { section: "kelola" } },
        { id: "lab", label: "Lab & eksperimen", icon: FlaskConical, route: { section: "kelola" } },
      ],
    },
    {
      id: "supplier",
      label: "Supplier",
      icon: FileText,
      items: [
        { id: "invoice", label: `Nota (${opts.invoiceCount})`, icon: FileText, route: { section: "kelola" } },
      ],
    },
    {
      id: "settings",
      label: "Sistem",
      icon: Settings,
      items: [
        { id: "settings", label: "Pengaturan", icon: Settings, route: { section: "settings" } },
        { id: "cctv", label: "Pantau dapur", icon: CookingPot, route: { section: "cctv" } },
      ],
    },
  ];
}

function isActive(item: NavItem, route: OwnerRoute): boolean {
  if (item.route.section !== route.section) return false;
  if (item.route.section === "batch" && route.section === "batch") {
    return (item.route as { batchId: string }).batchId === (route as { batchId: string }).batchId;
  }
  return item.id === "keputusan" || item.id === "kelola" || item.id === "settings" || item.id === "cctv"
    ? true
    : false;
}

export function OwnerSidebar({ groups, route, onNavigate, open, onClose }: {
  groups: NavGroup[];
  route: OwnerRoute;
  onNavigate: (r: OwnerRoute) => void;
  open: boolean;
  onClose: () => void;
}) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ keputusan: true, kelola: true });
  const body = (
    <nav aria-label="Navigasi owner" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-3">
      {groups.map((g) => {
        const openG = expanded[g.id] ?? false;
        const GIcon = g.icon;
        return (
          <div key={g.id} data-slot="nav-group" className="flex flex-col gap-1">
            <button
              type="button"
              aria-expanded={openG}
              aria-controls={`nav-group-${g.id}`}
              onClick={() => setExpanded((e) => ({ ...e, [g.id]: !e[g.id] }))}
              className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-[var(--muted-fg)] hover:bg-[var(--muted)] hover:text-[var(--fg)]"
            >
              <GIcon size={16} aria-hidden="true" data-icon="inline-start" />
              <span className="flex-1 text-left">{t(g.label)}</span>
              <ChevronDown size={14} aria-hidden="true" className={cn("shrink-0 transition-transform duration-200 motion-reduce:transition-none", openG && "rotate-180")} />
            </button>
            <div
              id={`nav-group-${g.id}`}
              aria-hidden={!openG}
              className={cn("grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none", openG ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}
            >
              <div className="min-h-0 overflow-hidden">
                <div className="flex flex-col gap-1 pb-1 pl-2">
                  {g.items.map((item) => {
                    const Icon = item.icon;
                    const active =
                      item.route.section === route.section &&
                      (route.section !== "batch" || item.id === "kirim");
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={active ? "page" : undefined}
                        onClick={() => { onNavigate(item.route); onClose(); }}
                        className={cn(
                          "flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none",
                          active ? "bg-[var(--primary-soft)] text-[var(--primary)]" : "text-[var(--muted-fg)] hover:bg-[var(--muted)] hover:text-[var(--fg)]",
                        )}
                      >
                        <Icon size={16} aria-hidden="true" data-icon="inline-start" />
                        <span className="min-w-0 flex-1 truncate text-left">{t(item.label)}</span>
                        {item.badge != null && (
                          <Badge variant="secondary" className="shrink-0">{item.badge}</Badge>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop: statis. HP: drawer kiri */}
      <aside aria-label="Sidebar owner" className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-64 shrink-0 border-r border-[var(--border)] bg-[var(--card)] lg:flex lg:flex-col">
        {body}
      </aside>
      <Sheet open={open} onClose={onClose} label="Navigasi owner" snap="full">
        <SheetTitle className="px-4">Navigasi</SheetTitle>
        <div className="max-h-[80dvh] overflow-y-auto">{body}</div>
      </Sheet>
    </>
  );
}

export interface CommandHit {
  id: string;
  group: string;
  label: string;
  hint?: string;
  route: OwnerRoute;
}

export function OwnerCommandPalette({ open, onClose, hits, onPick }: {
  open: boolean;
  onClose: () => void;
  hits: CommandHit[];
  onPick: (h: CommandHit) => void;
}) {
  const [q, setQ] = useState("");
  useEffect(() => { if (open) setQ(""); }, [open ]);
  const needle = q.trim().toLowerCase();
  const rows = useMemo(() => {
    const f = needle
      ? hits.filter((h) => `${h.label} ${h.group} ${h.hint ?? ""}`.toLowerCase().includes(needle))
      : hits;
    const byGroup = new Map<string, CommandHit[]>();
    for (const h of f.slice(0, 30)) {
      const arr = byGroup.get(h.group) ?? [];
      arr.push(h);
      byGroup.set(h.group, arr);
    }
    return [...byGroup.entries()];
  }, [hits, needle]);
  if (!open) return null;
  return (
    <div className="sheet-backdrop motion-safe:animate-[sheet-fade_.18s_ease-out]" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cari batch, supplier, nota"
        onClick={(e) => e.stopPropagation()}
        className="sheet motion-safe:animate-[sheet-up_.22s_cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none sm:m-auto sm:max-w-lg"
      >
        <div className="flex items-center gap-2 border-b border-[var(--border)] p-3">
          <Search size={16} aria-hidden="true" data-icon="inline-start" className="shrink-0 text-[var(--muted-fg)]" />
          <Input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ketik batch / supplier / nota… (Esc tutup)"
            aria-label="Cari batch, supplier, nota"
            className="border-0 px-0 focus-visible:outline-none"
          />
        </div>
        <div className="max-h-[60dvh] overflow-y-auto p-2" role="listbox" aria-label="Hasil pencarian">
          {rows.length === 0 && (
            <p className="hint px-3 py-6 text-center" role="status">Tidak cocok. Coba kata kunci lain.</p>
          )}
          {rows.map(([group, items]) => (
            <div key={group} data-slot="command-group" role="group" aria-label={group}>
              <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted-fg)]">{group}</p>
              {items.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  role="option"
                  aria-selected="false"
                  onClick={() => { onPick(h); onClose(); }}
                  className="flex min-h-12 w-full items-center gap-2 rounded-lg px-3 text-left text-sm hover:bg-[var(--muted)]"
                >
                  <span className="min-w-0 flex-1 truncate">{h.label}</span>
                  {h.hint && <span className="hint shrink-0 truncate">{h.hint}</span>}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CommandButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="secondary" size="sm" onClick={onClick} aria-keyshortcuts="Control+k" title="Cari (Ctrl+K)">
      <Search size={14} aria-hidden="true" data-icon="inline-start" />
      <span className="hidden sm:inline">Cari…</span>
      <kbd aria-hidden="true" className="tnum hidden rounded border border-[var(--border)] px-1 text-[11px] text-[var(--muted-fg)] md:inline">Ctrl K</kbd>
    </Button>
  );
}
