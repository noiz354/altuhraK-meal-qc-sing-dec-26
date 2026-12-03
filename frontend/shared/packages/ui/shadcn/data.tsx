import type { HTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "../utils";

// shadcn table — struktur Table/Header/Body/Row/Head/Cell (bukan <table> mentah).
export function Table({ className, ...props }: HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="table-scroll">
      <table data-slot="table" className={cn("w-full border-collapse text-xs", className)} {...props} />
    </div>
  );
}

export function TableHeader(props: HTMLAttributes<HTMLTableSectionElement>) {
  return <thead data-slot="table-header" {...props} />;
}

export function TableBody(props: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody data-slot="table-body" {...props} />;
}

export function TableRow({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return <tr data-slot="table-row" className={cn("border-t border-[var(--border)]", className)} {...props} />;
}

export function TableHead({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      data-slot="table-head"
      className={cn("tnum px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-[var(--muted-fg)]", className)}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td data-slot="table-cell" className={cn("tnum px-2 py-2 align-top", className)} {...props} />;
}

export function TableCaption({ className, ...props }: HTMLAttributes<HTMLTableCaptionElement>) {
  return <caption data-slot="table-caption" className={cn("hint py-2 text-left", className)} {...props} />;
}

// shadcn sheet — bottom sheet mobile untuk Tinjau keputusan (bukan custom div).
// Aturan skill: Dialog/Sheet selalu punya Title (aksesibilitas).
// Pola 1 (drawer geser) + 3 (bottom sheet): transisi Tailwind murni —
// overlay fade + panel slide-up; hormat prefers-reduced-motion (motion-reduce:).
// Tanpa CSS primitif baru: kelas .sheet/.sheet-backdrop tetap sumber bentuk (index.css).
// Pola 3 snap: `snap` mengontrol tinggi awal panel — "half" (50dvh, default) atau
// "full" (90dvh). Panel tetap bottom-sheet di HP; di layar lebar jadi drawer kanan
// via CSS .sheet yang sudah ada (index.css @media min-width:900px).
export function Sheet({
  open,
  onClose,
  label,
  children,
  snap = "half",
  onSnap,
  side,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: React.ReactNode;
  snap?: "half" | "full";
  onSnap?: (s: "half" | "full") => void;
  side?: "bottom" | "right";
}) {
  if (!open) return null;
  return (
    <div
      className="sheet-backdrop motion-safe:animate-[sheet-fade_.18s_ease-out]"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="sheet motion-safe:animate-[sheet-up_.22s_cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none motion-reduce:transition-none"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        data-snap={snap}
        data-side={side ?? "bottom"}
      >
        {/* Pola 3 — drag handle: ketuk untuk tukar half/full (visual affordance tarik-tutup) */}
        <button
          type="button"
          aria-label={snap === "full" ? "Ciutkan panel" : "Bentangkan panel"}
          onClick={() => onSnap?.(snap === "full" ? "half" : "full")}
          className="mx-auto flex min-h-12 w-full items-center justify-center"
        >
          <span aria-hidden="true" className="block h-1 w-10 rounded-full bg-[var(--border)]" />
        </button>
        {children}
      </div>
    </div>
  );
}

export function SheetTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 data-slot="sheet-title" className={cn("text-base font-semibold", className)} {...props} />;
}

export function SheetDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p data-slot="sheet-description" className={cn("hint", className)} {...props} />;
}

// Pola 9 — Dialog tengah untuk konfirmasi destruktif/ireversibel
// (hapus batch, hapus kiriman). Bottom-sheet tetap untuk alur biasa;
// Dialog dipakai hanya bila aksi tidak bisa dibatalkan.
// Komposisi: DialogTitle + DialogDescription + aksi; Esc menutup, fokus ke aksi aman.
export function Dialog({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="sheet-backdrop motion-safe:animate-[sheet-fade_.18s_ease-out]"
      role="presentation"
      onClick={onClose}
      onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}
    >
      <div
        className="sheet motion-safe:animate-[sheet-up_.22s_cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none motion-reduce:transition-none sm:m-auto sm:max-w-md"
        role="alertdialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

export function DialogTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 data-slot="dialog-title" className={cn("text-base font-semibold", className)} {...props} />;
}

export function DialogDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p data-slot="dialog-description" className={cn("hint", className)} {...props} />;
}

export function DialogActions({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="dialog-actions" className={cn("flex flex-wrap justify-end gap-2 pt-2", className)} {...props} />;
}

// Pola 8 — Collapsible animasi tanpa <details> (tinggi animatable).
// Transisi grid-rows Tailwind murni: grid-rows-[0fr] ↔ grid-rows-[1fr];
// hormat prefers-reduced-motion via motion-reduce:transition-none.
// Trigger wajib aria-expanded + aria-controls; konten aria-hidden saat tutup.
export function Collapsible({
  open,
  title,
  onToggle,
  id,
  children,
}: {
  open: boolean;
  title: React.ReactNode;
  onToggle: () => void;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <div data-slot="collapsible" className="rounded-xl border border-[var(--border)] bg-[var(--card)]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-body`}
        onClick={onToggle}
        className="flex min-h-12 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-semibold"
      >
        <span className="min-w-0 flex-1">{title}</span>
        <span
          aria-hidden="true"
          className={`shrink-0 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
        >
          ▾
        </span>
      </button>
      <div
        id={`${id}-body`}
        aria-hidden={!open}
        className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="px-3 pb-3">{children}</div>
        </div>
      </div>
    </div>
  );
}
