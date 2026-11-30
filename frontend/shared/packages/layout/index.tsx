// Ported & adapted from firxworx/vite-shadcn-workspace (MIT).
// Sumber: adopt/frontend-library-adopt/07-firxworx-vite-shadcn-workspace/packages/{react-layout/src/{app.layout,page.layout,index}.tsx,
//   tw-preset-workspace/src/{index,preset,constants}.ts}.
// Adaptasi Meal QC: AppLayout shell header/main/footer tanpa react-router (7 SPA single-page, no outlet);
// PageLayout section/div/aside; token 00-MASTER.md; TANPA Tailwind tw-preset (CSS polos).
// Flag: tidak ada (shell inti, selalu ON).
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef, type ReactNode, type HTMLAttributes } from "react";

export type AppLayoutProps = { header?: ReactNode; footer?: ReactNode; mainClassName?: string; children: ReactNode };
export function AppLayout({ header, footer, children, mainClassName }: AppLayoutProps) {
  const isHomeLocation = typeof window !== "undefined" ? window.location.pathname === "/" : true;
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      {header ? <header style={{ padding: "0.75rem 1rem", borderBottom: "1px solid var(--border, oklch(0.36 0.055 172 / 0.45))", alignSelf: "start", width: "100%", boxSizing: "border-box" }}>{header}</header> : null}
      <main className={mainClassName} style={{ flex: 1, width: isHomeLocation ? "100%" : "1100px", maxWidth: "1100px", margin: "0 auto", padding: "1rem", boxSizing: "border-box" }}>
        {children}
      </main>
      {footer ? <footer style={{ padding: "0.75rem 1rem", borderTop: "1px solid var(--border, oklch(0.36 0.055 172 / 0.45))" }}>{footer}</footer> : null}
    </div>
  );
}

export type PageLayoutProps = HTMLAttributes<HTMLElement> & { as?: "section" | "div" | "aside" };
export const PageLayout = forwardRef<ElementRef<"section">, PageLayoutProps>(function PageLayout({ as = "section", children, ...rest }, ref) {
  const Tag = as as "section";
  return (
    <Tag ref={ref} {...(rest as ComponentPropsWithoutRef<"section">)}>
      {children}
    </Tag>
  );
});
