// SafeHtmlRenderer — DOMPurify + container div. Token --card/--fg (00-MASTER.md).
// Sumber: frontend/shared/packages/sandbox/sanitize.ts (wrapper DOMPurify >= 3.3.2).
import { sanitize } from "./sanitize";

export function SafeHtmlRenderer({ html }: { html: string }) {
  if (!html) return null;
  const clean = sanitize(html);
  return (
    <div
      dangerouslySetInnerHTML={{ __html: clean }}
      style={{ background: "var(--card)", color: "var(--fg)", borderRadius: 8, padding: 12 }}
    />
  );
}
