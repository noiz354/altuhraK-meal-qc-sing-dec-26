import type { HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../utils";

// shadcn alert — komposisi Alert/Action/Title/Description (bukan custom styled div).
const alertVariants = cva(
  "flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] p-3",
  {
    variants: {
      variant: {
        default: "",
        destructive: "border-[var(--fail-fg)] bg-[var(--fail-bg)] text-[var(--fail-fg)]",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface AlertProps extends VariantProps<typeof alertVariants> {
  children?: React.ReactNode;
  className?: string;
  role?: string;
}

export function Alert({ className, variant, ...props }: AlertProps) {
  return <div data-slot="alert" role="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}

export function AlertTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <strong data-slot="alert-title" className={cn("text-sm font-semibold", className)} {...props} />;
}

export function AlertDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p data-slot="alert-description" className={cn("hint", className)} {...props} />;
}

export function AlertAction({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="alert-action" className={cn("ml-auto shrink-0", className)} {...props} />;
}

// shadcn skeleton — pengganti spinner (bukan custom animate-pulse div).
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="skeleton"
      aria-busy="true"
      className={cn("animate-pulse rounded-md bg-[var(--muted)]", className)}
      {...props}
    />
  );
}
