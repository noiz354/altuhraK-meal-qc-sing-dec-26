// Ported & adapted from kkomelin/isomorphic-dompurify (MIT).
// Sumber: adopt/frontend-library-adopt/J02-isomorphic-dompurify/src/{index,browser}.ts.
// Adaptasi Meal QC: 7 SPA client-only cukup DOMPurify langsung dari vendor (tanpa jsdom);
// factory `purifyFactory(root)` dipakai saat root document tersedia (unit test / SSR-like),
// `sanitizeWith(purify, dirty)` adalah pemakaian utama (browser path).
// Isomorphic wrapper prioritas rendah — disimpan agar lengkap untuk render server bila perlu.

import DOMPurify from "./vendor/purify.es.mjs";

export type PurifyFn = (dirty: string, config?: Record<string, unknown>) => string;

export function purifyFactory(root?: unknown): PurifyFn {
  if (root) {
    const factory = DOMPurify as unknown as (r: unknown) => { sanitize: PurifyFn };
    return factory(root).sanitize.bind(factory(root));
  }
  return (DOMPurify as unknown as { sanitize: PurifyFn }).sanitize.bind(DOMPurify);
}

export function sanitizeWith(purify: PurifyFn, dirty: string, config?: Record<string, unknown>): string {
  return purify(dirty, config);
}

export function isDomPurifySupported(): boolean {
  return Boolean(DOMPurify);
}

export const DOMPURIFY_VERSION = "3.5.0";

export function clearWindow(): void {
  // No-op in browser — no jsdom window to manage
}
