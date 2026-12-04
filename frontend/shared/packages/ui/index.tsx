// Ported & adapted from PasinduUmayanga/feature-react-vite-monorepo-sample (MIT)
// Sumber: adopt/frontend-library-adopt/02-pasinduumayanga-monorepo-sample/packages/ui/src/{Button,TextField,Checkbox,RadioButton}.tsx
// Adaptasi Meal QC: warna/style dari token 00-MASTER.md (--primary/--card/--fg), button min-h-12 (48px),
// field label/hint pola TextField, TANPA hardcode warna #8ef0cf dari sumber.
// Flag: tidak ada (UI inti 7 SPA, selalu ON).
import type { ButtonHTMLAttributes, CSSProperties, InputHTMLAttributes } from "react";

export { AdminTable } from "./AdminTable";
export { PageHeader } from "./PageHeader";
export { NotificationPanel } from "./NotificationPanel";
export { BatchTimeline } from "./BatchTimeline";
export { BatchConfirm } from "./BatchConfirm";
export { TriageBulk, useBulkAction } from "./TriageBulk";
export { BroadcastCompose, useBroadcast, useBroadcastStream } from "./BroadcastCompose";
export { AiTriageCard } from "./AiTriageCard";
export { ToastViewport, toast } from "./Toast";
export type { ToastKind } from "./Toast";
export { useCountUp, useScrolled, useSwipeTabs, usePrefersReducedMotion } from "./motion";
export { Skeleton, SkeletonState } from "./Skeleton";
export { SoraChat, useCopilot } from "./SoraChat";
export { LabsKitchenCup } from "./LabsKitchenCup";
export { LabsMedicalPanel } from "./LabsMedicalPanel";
export { LabsCctvTile } from "./LabsCctvTile";
export { LabsClip, useIncidentsClip } from "./LabsClip";
export { downloadBlob, parseCsv, validateImportRows, csvTemplate } from "./residentCsv";
export type { CsvRow, ImportValidation } from "./residentCsv";
export { buildReferenceGuidePdf, downloadPdf } from "./referencePdf";
export type { PdfSection } from "./referencePdf";

export const Button = (props: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) => {
  const { primary, style, ...rest } = props;
  const base: CSSProperties = {
    minHeight: 48,
    padding: "0.85rem 1.3rem",
    borderRadius: 9999,
    border: "1px solid var(--border, oklch(0.36 0.055 172 / 0.45))",
    background: primary ? "var(--primary, #2563EB)" : "var(--card, #fff)",
    color: primary ? "var(--card, #fff)" : "var(--fg, #0A221D)",
    fontWeight: 750,
    cursor: "pointer",
  };
  return <button style={{ ...base, ...style }} {...rest} />;
};

export const TextField = (props: { label: string; hint?: string; error?: string; inputClassName?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) => {
  const { label, hint, error, id, inputClassName = "", className = "", ...rest } = props;
  const hintId = hint && id ? `${id}-hint` : undefined;
  const errId = error && id ? `${id}-error` : undefined;
  const describedBy = [errId, hintId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className} style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 12 }}>
      <label style={{ fontWeight: 600, fontSize: 12 }} htmlFor={id}>{label}</label>
      <input {...rest} id={id} type="text" aria-invalid={error ? true : undefined} aria-describedby={describedBy}
        className={inputClassName}
        style={{ width: "100%", boxSizing: "border-box", minHeight: 48, padding: "0.5rem 0.75rem", borderRadius: 8, border: `1px solid ${error ? "var(--status-alert)" : "var(--border)"}`, background: "var(--card, #fff)", color: "var(--fg, #0A221D)" }} />
      {error ? (
        <span id={errId} role="alert" style={{ color: "var(--status-alert)", fontSize: 12 }}>{error}</span>
      ) : hint ? (
        <span id={hintId} style={{ color: "var(--muted-fg, #6E948A)", fontSize: 12 }}>{hint}</span>
      ) : null}
    </div>
  );
};

// Field: bungkus label+kontrol+hint+error untuk select/textarea/file (sama gaya TextField).
export const Field = ({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: React.ReactNode; htmlFor?: string }) => {
  const errId = error && htmlFor ? `${htmlFor}-error` : undefined;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 12 }}>
      <label style={{ fontWeight: 600, fontSize: 12 }} htmlFor={htmlFor}>{label}</label>
      {children}
      {error ? (
        <span id={errId} role="alert" style={{ color: "var(--status-alert)", fontSize: 12 }}>{error}</span>
      ) : hint ? (
        <span style={{ color: "var(--muted-fg, #6E948A)", fontSize: 12 }}>{hint}</span>
      ) : null}
    </div>
  );
};

export const Checkbox = (props: { label: string } & InputHTMLAttributes<HTMLInputElement>) => {
  const { label, ...rest } = props;
  return (
    <label style={{ display: "flex", gap: 8, minHeight: 48, alignItems: "center" }}>
      <input {...rest} type="checkbox" style={{ width: 20, height: 20 }} /> {label}
    </label>
  );
};

export const RadioButton = (props: { label: string; name: string; value: string } & InputHTMLAttributes<HTMLInputElement>) => {
  const { label, ...rest } = props;
  return (
    <label style={{ display: "flex", gap: 8, minHeight: 48, alignItems: "center" }}>
      <input {...rest} type="radio" style={{ width: 20, height: 20 }} /> {label}
    </label>
  );
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean };
export type TextFieldProps = { label: string; hint?: string; inputClassName?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "type">;
