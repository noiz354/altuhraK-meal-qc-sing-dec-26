# packages/networking — Track I
Sumber verbatim MIT: `adopt/frontend-library-adopt/I01-offline-ts/` (zero-dependency connectivity checker),
`I02-connectivity-js/packages/{core,react}/` (`<Connectivity>`, `useAction` retry/backoff).
Peta ke `frontend/shared/packages/networking/`:
- `useConnectivity.ts` — probe HTTP + backoff + React hook (dari I01) — untuk banner "Menunggu sinkron" (APP_STATES) sekolah/sopir
- `ConnectivityBanner.tsx` — `<Connectivity>` declarative (dari I02) — delayMs 2000 cegah flicker, wrapper fetch di `api.js`
Larangan: tidak menambah queue selain ARQ; mutasi retry hanya dengan Idempotency-Key (F23).
