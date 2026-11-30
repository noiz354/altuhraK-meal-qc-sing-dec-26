// Ported from cure53/DOMPurify (Apache-2.0 / MPL-2.0 dual — GREEN).
// Sumber: adopt/shared-frontend-repos/J01-dompurify/src/purify.ts (DOMPurify.sanitize, version 3.5.0)
//   + adopt/frontend-library-adopt/J01-dompurify/src/ (purify.ts, config.ts, types.ts).
// WAJIB >= 3.3.2 (CVE-2026-0540 diperbaiki di 3.3.2; di sini 3.5.0 dari clone).
// Adaptasi Meal QC: render HTML laporan/menus dari lapangan di public/owner (XSS sanitizer).
// @ts-ignore vendor purify.es.mjs has no types
import DOMPurify from "./vendor/purify.es.mjs";

export const DOMPURIFY_VERSION = "3.5.0";

export function sanitize(dirty: string): string {
  return (DOMPurify as unknown as { sanitize: (d: string, c: Record<string, unknown>) => string }).sanitize(dirty, {
    FORBID_TAGS: ["iframe", "style", "script"],
    FORBID_ATTR: ["onerror", "onload", "onclick"],
    ALLOW_DATA_ATTR: false,
    USE_PROFILES: { html: true },
  });
}
