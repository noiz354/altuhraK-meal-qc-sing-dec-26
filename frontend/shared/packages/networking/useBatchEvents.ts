// useBatchEvents — pola SSE Meal QC (mengganti polling notif).
// Menunggu tiket sekali-pakai dari /v1/sse/tickets lalu EventSource /v1/batches/{id}/events.
// Reconnect otomatis dengan backoff ringan (2s -> 10s).
import { useEffect, useRef, useState } from "react";

export function useBatchEvents(batchId: string, apiKey?: string, onStatus?: (status: string) => void) {
  const [connected, setConnected] = useState(false);
  const esRef = useRef<EventSource | null>(null);
  const retryRef = useRef<number>(0);
  // Callback disimpan di ref: pemanggil biasanya mengirim arrow baru tiap render,
  // dan memasukkannya ke deps membuat koneksi dibongkar-pasang terus (banyak tiket).
  const cbRef = useRef(onStatus);
  cbRef.current = onStatus;

  useEffect(() => {
    if (!batchId) return;
    let closed = false;
    async function connect() {
      // ambil tiket sekali-pakai
      const tr = await fetch("/v1/sse/tickets", { method: "POST", headers: { "X-Api-Key": apiKey || "" } }).catch(() => null);
      // 401/403 = kunci salah; retry tidak akan berhasil (dulu loop 401 tanpa akhir).
      if (tr && (tr.status === 401 || tr.status === 403)) { setConnected(false); return; }
      const ticket = tr?.ok ? ((await tr.json()) as { ticket?: string }).ticket : null;
      if (closed) return;
      const url = `/v1/batches/${encodeURIComponent(batchId)}/events${ticket ? `?ticket=${encodeURIComponent(ticket)}` : ""}`;
      const es = new EventSource(url);
      esRef.current = es;
      es.onopen = () => { setConnected(true); retryRef.current = 0; };
      es.onmessage = (ev) => {
        try {
          const d = JSON.parse(ev.data) as { status?: string };
          if (d.status) cbRef.current?.(d.status);
        } catch { /* heartbeat ping */ }
      };
      es.onerror = () => {
        setConnected(false);
        es.close();
        if (closed) return;
        const wait = Math.min(2000 + retryRef.current * 1000, 10000);
        retryRef.current += 1;
        setTimeout(() => { if (!closed) void connect(); }, wait);
      };
    }
    void connect();
    return () => { closed = true; esRef.current?.close(); };
  }, [batchId, apiKey]);

  return { connected };
}
