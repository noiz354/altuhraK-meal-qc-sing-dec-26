// Adaptasi BARANGAY NotificationOnboarding + useNotifications + request-receipt.
// Meal QC: notifikasi in-app (polling /v1/notifications) + Web Push (VAPID) bila tersedia.
// Tidak ada tabel push_subscriptions baru — notifikasi adalah entri dari /v1/notifications.

import { useCallback, useEffect, useRef, useState } from "react";

export interface NotifItem {
  id: string;
  title: string;
  body: string;
  url?: string;
  read?: boolean;
  created_at?: string;
}

const API_KEY = () =>
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY ?? "dev-admin-token";

function headers() {
  return { "X-Api-Key": API_KEY() };
}

export function useInAppNotifications(pollMs = 30_000) {
  const [items, setItems] = useState<NotifItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [realtime, setRealtime] = useState(false);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/v1/notifications", { headers: headers() });
      if (!r.ok) return;
      const j = (await r.json()) as { items?: NotifItem[] } | NotifItem[];
      const list = Array.isArray(j) ? j : j.items ?? [];
      if (!mounted.current) return;
      setItems(list);
      setUnread(list.filter((n) => !n.read).length);
    } catch { /* offline: pertahankan data terakhir */ }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    // SSE realtime: pakai /v1/siswa/alerts/events (ticket -> stream alert baru).
    // Fallback polling bila SSE gagal (EventSource tanpa header X-Api-Key perlu tiket).
    let es: EventSource | null = null;
    let pollId: ReturnType<typeof setInterval> | null = null;
    let closed = false;
    (async () => {
      try {
        const tr = await fetch("/v1/sse/tickets", { method: "POST", headers: headers() });
        const ticket = tr.ok ? ((await tr.json()) as { ticket?: string }).ticket : null;
        if (closed || !ticket) throw new Error("no ticket");
        es = new EventSource(`/v1/siswa/alerts/events?ticket=${encodeURIComponent(ticket)}`);
        es.onmessage = () => { void refresh(); };
        es.onerror = () => {
          setRealtime(false);
          es?.close();
          if (!pollId) pollId = setInterval(() => void refresh(), pollMs);
        };
        setRealtime(true);
      } catch {
        pollId = setInterval(() => void refresh(), pollMs);
      }
    })();
    const onOnline = () => void refresh();
    window.addEventListener("online", onOnline);
    return () => {
      mounted.current = false;
      closed = true;
      es?.close();
      if (pollId) clearInterval(pollId);
      window.removeEventListener("online", onOnline);
    };
  }, [refresh, pollMs]);

  const markAsRead = useCallback(async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try {
      await fetch(`/v1/notifications/${id}/read`, { method: "POST", headers: headers() });
    } catch { /* abaikan */ }
  }, []);

  return { items, unread, refresh, markAsRead, realtime };
}

function b64(s: string) {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

export function NotificationPanel() {
  const { items, unread, markAsRead } = useInAppNotifications();
  const [choice, setChoice] = useState<string | null>(() =>
    typeof localStorage !== "undefined" ? localStorage.getItem("mealqc-notif-choice") : null);
  const [busy, setBusy] = useState(false);
  const [pushNote, setPushNote] = useState<string | null>(null);

  async function subscribePush() {
    setBusy(true);
    try {
      if (!("Notification" in window) || !("serviceWorker" in window) || !("PushManager" in window)) {
        setPushNote("Browser tidak mendukung push.");
        return;
      }
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setPushNote("Izin notifikasi ditolak.");
        localStorage.setItem("mealqc-notif-choice", "later");
        setChoice("later");
        return;
      }
      const vapid = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_VAPID_PUBLIC_KEY;
      if (!vapid) {
        setPushNote("Push memerlukan VAPID key (VITE_VAPID_PUBLIC_KEY). Notifikasi in-app tetap berjalan.");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: b64(vapid) as BufferSource,
      });
      await fetch("/v1/push/subscribe", {
        method: "POST",
        headers: { ...headers(), "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      localStorage.setItem("mealqc-notif-choice", "enabled");
      setChoice("enabled");
      setPushNote("Notifikasi push aktif.");
    } catch {
      setPushNote("Gagal mendaftar push. Notifikasi in-app tetap berjalan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Notifikasi" style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 12, background: "var(--card)" }}>
      <h2 style={{ marginTop: 0, fontSize: 16, color: "var(--fg)" }}>
        Notifikasi {unread > 0 && <span aria-label={`${unread} belum dibaca`} style={{ background: "var(--fail-bg)", color: "var(--fail-fg)", borderRadius: 999, padding: "2px 8px", fontSize: 12 }}>{unread}</span>}
      </h2>
      {!choice || choice === "later" ? (
        <p style={{ color: "var(--muted-fg)", fontSize: 13 }}>
          Aktifkan notifikasi push untuk eskalasi insiden? Opsional — notifikasi in-app tetap berjalan.
          <button disabled={busy} onClick={() => void subscribePush()} style={{ minHeight: 44, marginLeft: 8, background: "var(--primary)", color: "var(--on-primary, #041411)", border: 0, borderRadius: 8, padding: "8px 16px" }}>
            {busy ? "…" : "Aktifkan"}
          </button>
          <button onClick={() => { localStorage.setItem("mealqc-notif-choice", "later"); setChoice("later"); }} style={{ minHeight: 44, marginLeft: 8, background: "transparent", color: "var(--fg)", border: "1px solid var(--border)", borderRadius: 8, padding: "8px 16px" }}>
            Nanti
          </button>
        </p>
      ) : null}
      {pushNote && <p role="status" style={{ fontSize: 13, color: "var(--muted-fg)" }}>{pushNote}</p>}
      {items.length === 0 ? (
        <p style={{ color: "var(--muted-fg)", fontSize: 13 }}>Tidak ada notifikasi baru.</p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
          {items.map((n) => (
            <li key={n.id} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ flex: 1, fontSize: 14, color: n.read ? "var(--muted-fg)" : "var(--fg)" }}>
                <strong>{n.title}</strong> — {n.body}
              </span>
              {!n.read && (
                <button onClick={() => void markAsRead(n.id)} style={{ minHeight: 44, minWidth: 44, background: "transparent", color: "var(--primary)", border: "1px solid var(--border)", borderRadius: 8, padding: "8px 12px" }}>
                  Baca
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
