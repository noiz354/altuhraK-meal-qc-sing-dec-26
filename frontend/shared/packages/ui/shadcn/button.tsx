import { forwardRef } from "react";
import type { ButtonHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[.98] disabled:pointer-events-none disabled:opacity-50 min-h-[48px] motion-reduce:transition-none motion-reduce:active:scale-100",
  {
    variants: {
      variant: {
        default: "bg-[var(--primary)] text-[var(--on-primary)] hover:opacity-90",
        secondary: "border border-[var(--border)] bg-[var(--card)] text-[var(--fg)]",
        ghost: "text-[var(--muted-fg)] hover:bg-[var(--muted)]",
        outline: "border border-[var(--border)] bg-transparent text-[var(--fg)]",
      },
      size: { default: "h-12 px-5", sm: "h-12 px-4", lg: "h-14 px-6" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, ...props },
  ref,
) {
  return <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
});

export { buttonVariants };
