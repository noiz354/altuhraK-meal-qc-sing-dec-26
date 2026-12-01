# packages/sandbox — Track J
Sumber verbatim Apache/MPL (GREEN): `adopt/frontend-library-adopt/J01-dompurify/` (DOMPurify, standar industri XSS sanitizer),
`J02-isomorphic-dompurify/` (wrapper isomorphic, prioritas rendah — 7 SPA client-only cukup DOMPurify langsung).
Peta ke `frontend/shared/packages/sandbox/`:
- `sanitize.ts` — wrapper `DOMPurify.sanitize()` dengan `FORBID_TAGS: ['iframe','style']`, `FORBID_ATTR: ['onerror']`
- `SafeHtmlRenderer.tsx` — renderer HTML laporan/menus dari lapangan di public/owner (DOMPurify + container div)
- `isomorphic.ts` — `purifyFactory(root)` / `sanitizeWith(purify, dirty)` (J02; isomorphic wrapper, 7 SPA client-only browser path)
- `vendor/purify.es.mjs` — DOMPurify 3.5.0 vendor
Keamanan: **wajib DOMPurify ≥ 3.3.2** (CVE-2026-0540 diperbaiki di 3.3.2). iframe dilarang via DOMPurify
(src=javascript: secara historis + sandbox attrs mudah salah konfigurasi).
