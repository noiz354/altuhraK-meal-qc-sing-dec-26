// Adaptasi BARANGAY AdminTable (MIT, 12 baris): bungkus tabel + frame sticky-header.
// Dibawa ke Meal QC 2026-12-01 karena mobile-first: frame h-scroll + header lengket.
import type { ComponentProps } from "react";

export function AdminTable(props: ComponentProps<"table">) {
  return (
    <div
      style={{
        overflowX: "auto",
        border: "1px solid var(--border)",
        borderRadius: 12,
        background: "var(--card)",
      }}
    >
      <table
        {...props}
        style={{
          width: "100%",
          minWidth: 560,
          borderCollapse: "collapse",
          fontSize: 14,
          ...props.style,
        }}
      />
    </div>
  );
}
