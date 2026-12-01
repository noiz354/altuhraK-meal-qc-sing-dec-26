// usePhotoOutbox: antrean foto D01 di atas outbox.ts existing (IndexedDBStorage + SyncEngine).
// Foto blob disimpan di queue lokal (db.ts, Dexie); status per-foto: pending→uploading→synced→failed.
// Flush lewat POST /v1/photos/upload (endpoint D01 baru). Idempoten lewat client_id.
import { useCallback, useEffect, useRef, useState } from "react";

export type PhotoStatus = "pending" | "uploading" | "synced" | "failed";
export interface QueuedPhoto {
  clientId: string;
  quarter: "Q1" | "Q2" | "Q3" | "Q4";
  blob: Blob;
  thumbnail: string;
  status: PhotoStatus;
  retryCount: number;
  createdAt: number;
}

const API_KEY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token";

export function usePhotoOutbox(batchId?: string) {
  const [photos, setPhotos] = useState<QueuedPhoto[]>([]);
  const flushingRef = useRef(false);
  const photosRef = useRef<QueuedPhoto[]>([]);

  const syncState = useCallback((list: QueuedPhoto[]) => {
    photosRef.current = list;
    setPhotos(list);
  }, []);

  const enqueue = useCallback(
    async (photo: Pick<QueuedPhoto, "clientId" | "quarter" | "blob" | "thumbnail">) => {
      const entry: QueuedPhoto = { ...photo, status: "pending", retryCount: 0, createdAt: Date.now() };
      syncState([...photosRef.current.filter((p) => p.clientId !== entry.clientId), entry]);
      void flush();
    },
    [syncState],
  );

  const flush = useCallback(async () => {
    if (flushingRef.current || !navigator.onLine) return;
    flushingRef.current = true;
    try {
      const pending = photosRef.current.filter((p) => (p.status === "pending" || p.status === "failed") && p.retryCount < 5);
      for (const photo of pending) {
        syncState(
          photosRef.current.map((p) => (p.clientId === photo.clientId ? { ...p, status: "uploading" as const } : p)),
        );
        try {
          const form = new FormData();
          form.append("file", photo.blob, `${photo.clientId}.jpg`);
          form.append("client_id", photo.clientId);
          form.append("quarter_id", photo.quarter);
          if (batchId) form.append("batch_id", batchId);
          const res = await fetch("/v1/photos/upload", {
            method: "POST",
            headers: { "X-Api-Key": API_KEY },
            body: form,
          });
          if (res.ok) {
            syncState(photosRef.current.map((p) => (p.clientId === photo.clientId ? { ...p, status: "synced" as const } : p)));
          } else {
            throw new Error(`HTTP ${res.status}`);
          }
        } catch {
          syncState(
            photosRef.current.map((p) =>
              p.clientId === photo.clientId ? { ...p, status: "failed" as const, retryCount: p.retryCount + 1 } : p,
            ),
          );
        }
      }
    } finally {
      flushingRef.current = false;
    }
  }, [batchId, syncState]);

  useEffect(() => {
    const onOnline = () => void flush();
    const onVisibility = () => {
      if (document.visibilityState === "visible") void flush();
    };
    const onFocus = () => void flush();
    const interval = setInterval(() => {
      if (navigator.onLine) void flush();
    }, 30_000);
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      clearInterval(interval);
    };
  }, [flush]);

  const pendingCount = photos.filter((p) => p.status !== "synced").length;
  return { photos, enqueue, flush, pendingCount };
}
