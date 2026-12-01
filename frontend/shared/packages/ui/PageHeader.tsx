// Adaptasi BARANGAY PageHeader: blok judul halaman konsisten (ukuran sentuh 48px).
import type { ReactNode } from "react";

export type BadgeColor = "blue" | "amber" | "emerald" | "purple" | "red";

const BADGE_BG: Record<BadgeColor, string> = {
  blue: "var(--info-bg)",
  amber: "var(--warn-bg)",
  emerald: "var(--pass-bg)",
  purple: "var(--muted)",
  red: "var(--fail-bg)",
};

const BADGE_FG: Record<BadgeColor, string> = {
  blue: "var(--info-fg)",
  amber: "var(--warn-fg)",
  emerald: "var(--pass-fg)",
  purple: "var(--fg)",
  red: "var(--fail-fg)",
};

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  badge?: { label: string; color: BadgeColor };
  icon?: ReactNode;
}

export function PageHeader({ title, subtitle, actions, badge, icon }: PageHeaderProps) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
        {icon && (
          <span
            style={{
              display: "grid",
              placeItems: "center",
              width: 36,
              height: 36,
              borderRadius: 9,
              background: "var(--primary)",
              color: "#fff",
            }}
          >
            {icon}
          </span>
        )}
        <div>
          <h1 style={{ fontSize: 20, margin: 0, color: "var(--fg)" }}>{title}</h1>
          {subtitle && <p style={{ margin: "4px 0 0", color: "var(--muted-fg)", fontSize: 13 }}>{subtitle}</p>}
        </div>
      </div>
      {badge && (
        <span
          style={{
            background: BADGE_BG[badge.color],
            color: BADGE_FG[badge.color],
            padding: "4px 10px",
            borderRadius: 999,
            fontSize: 12,
          }}
        >
          {badge.label}
        </span>
      )}
      {actions && <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>{actions}</div>}
    </div>
  );
}
