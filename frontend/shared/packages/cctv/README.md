# packages/cctv — Dashboard CCTV Meal QC (CCTV-05/06/08)

Frontend shared untuk tile grid CCTV (owner = semua dapur, dapur = per batch).

| File | Asal (pola saja — repo tanpa LICENSE) | Modifikasi Meal QC |
|---|---|---|
| `types.ts` | vanshit `types.ts` | + `dapurId`, `hlsUrl`, zona dapur; alert dari `worker` + `worker-snap` |
| `CameraTile.tsx` | vanshit `CameraTile.tsx` | Viewer pakai `HlsPlayer` existing (bukan WHEP langsung); state digabung ke 5 screen states `@shared/states`; tanpa lucide-react (teks saja) |
| `useCctvDashboard.ts` | vanshit `useDashboard.ts` | Fetch `/v1/cameras` + `/v1/cameras/alerts` FastAPI; auth `X-Api-Key`; polling 10 dtk (bukan WS Bun) |
| `whep.ts` | vanshit `lib/whep.ts` | Native RTCPeerConnection, sama; dipakai CCTV-08 (fallback HLS tetap) |

Flag: `live_monitor` (OFF = 0 byte, lazy `import("hls.js")` di `HlsPlayer` consumer).
Jangan `import` package ini tanpa flag guard di consumer (owner/dapur App.tsx).
