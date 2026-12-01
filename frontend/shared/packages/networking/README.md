# packages/networking — Track I + C (04/05)
Sumber MIT: `adopt/frontend-library-adopt/I01-offline-ts/` (zero-dependency connectivity checker),
`I02-connectivity-js/packages/{core,react}/` (`<Connectivity>`, `useAction` retry/backoff),
`04-sumthedev-offline-react-queue/` (`Queue`, `SyncEngine`, `RetryManager`, `useOfflineQueue`, IndexedDB storage),
`05-abdussamadbello-dexie-sync-kit/` (`OutboxManager`, `PushProcessor`, DLQ, backoff+jitter, conflict strategies).
Peta ke `frontend/shared/packages/networking/`:
- `outbox.ts` — Outbox IndexedDB + DLQ + SyncEngine + backoff + rate-limiter + conflict LWW/server-wins/client-wins (04+05)
- `useConnectivity.ts` — probe HTTP + backoff + React hook (dari I01) — untuk banner "Menunggu sinkron" (APP_STATES) sekolah/sopir
- `useOfflineQueue` — hook antrean offline + sync engine (04)
- `ConnectivityBanner.tsx` — `<Connectivity>` declarative (dari I02) — delayMs 2000 cegah flicker, wrapper fetch di `api.js`
Larangan: tidak menambah queue selain ARQ; mutasi retry hanya dengan Idempotency-Key (F23).
