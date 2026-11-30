// Shared 5 Screen States (Google standard): Empty / Loading / Partial / Error / Success
// Konsumen: 7 SPA (semua tabel/list/form harus punya 5 state ini — tidak ada layar kosong mati).
// Token: --card/--fg/--muted-fg/--pass-bg/--warn-bg/--fail-bg (00-MASTER.md). Button min-h-12.

import type { ReactNode } from "react";

export type StateKind = "empty" | "loading" | "partial" | "error" | "success";

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, padding: 16 }}>
      <strong>{title}</strong>
      {body && <p className="hint">{body}</p>}
      {action}
    </div>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, padding: 16 }} role="status">
      <p className="hint">{label}</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ height: 18, background: "var(--muted, #E9EFF8)", borderRadius: 4 }} />
        ))}
      </div>
    </div>
  );
}

export function PartialState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div style={{ background: "var(--warn-bg, #FEF3C7)", border: "1px solid var(--border)", borderRadius: 8, padding: 16 }}>
      <strong>{title}</strong>
      {body && <p style={{ color: "var(--warn-fg, #B45309)" }}>{body}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ title, body, onRetry }: { title: string; body?: string; onRetry?: () => void }) {
  return (
    <div role="alert" style={{ background: "var(--fail-bg, #FEE2E2)", border: "1px solid var(--border)", borderRadius: 8, padding: 16 }}>
      <strong style={{ color: "var(--fail-fg, #B91C1C)" }}>{title}</strong>
      {body && <p style={{ color: "var(--fail-fg, #B91C1C)" }}>{body}</p>}
      {onRetry && (
        <button className="btn" style={{ minHeight: 48 }} onClick={onRetry}>
          Coba lagi
        </button>
      )}
    </div>
  );
}

export function SuccessState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div role="status" style={{ background: "var(--pass-bg, #DCFCE7)", border: "1px solid var(--border)", borderRadius: 8, padding: 16 }}>
      <strong style={{ color: "var(--pass-fg, #15803D)" }}>{title}</strong>
      {body && <p style={{ color: "var(--pass-fg, #15803D)" }}>{body}</p>}
      {action}
    </div>
  );
}

/** Router 5 state untuk tabel/list: loading → error → empty → partial → success. */
export function StateRouter({
  loading, error, empty, partial, children, onRetry,
}: {
  loading: boolean;
  error: string | null;
  empty: boolean;
  partial: boolean;
  children: ReactNode;
  onRetry?: () => void;
}) {
  if (loading) return <LoadingState label="Memuat…" />;
  if (error) return <ErrorState title="Gagal memuat" body={error} onRetry={onRetry} />;
  if (empty) return <EmptyState title="Belum ada data" action={onRetry ? <button className="btn" style={{ minHeight: 48 }} onClick={onRetry}>Muat ulang</button> : undefined} />;
  if (partial) return <PartialState title="Data sebagian" action={onRetry ? <button className="btn" style={{ minHeight: 48 }} onClick={onRetry}>Lengkapi data</button> : undefined} />;
  return <>{children}</>;
}
