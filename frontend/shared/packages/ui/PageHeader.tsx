// Adaptasi BARANGAY PageHeader: blok judul halaman konsisten (ukuran sentuh 48px).
// Komposisi elemen: Badge shadcn untuk badge, util Tailwind untuk layout.
import type { ReactNode } from "react";
import { Badge } from "./shadcn/card";

export type BadgeColor = "blue" | "amber" | "emerald" | "purple" | "red";

const BADGE_VARIANT: Record<BadgeColor, "default" | "secondary" | "destructive" | "outline"> = {
  blue: "outline",
  amber: "destructive",
  emerald: "secondary",
  purple: "default",
  red: "destructive",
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
    <div className="flex flex-wrap items-start gap-3">
      <div className="flex items-start gap-2.5">
        {icon && (
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--primary)] text-white">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-xl font-semibold leading-snug text-[var(--fg)]">{title}</h1>
          {subtitle && <p className="hint mt-1 text-[13px]">{subtitle}</p>}
        </div>
      </div>
      {badge && (
        <Badge variant={BADGE_VARIANT[badge.color]} className="shrink-0">
          {badge.label}
        </Badge>
      )}
      {actions && <div className="ml-auto flex gap-2">{actions}</div>}
    </div>
  );
}
