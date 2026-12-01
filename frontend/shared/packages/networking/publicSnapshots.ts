// Adaptasi BARANGAY public-snapshots.ts: cache publik TTL di IndexedDB.
// Aturan keras: hanya key publik allowlist. TIDAK cache data pribadi (status batch sekolah,
// rekening, wajah, dsb.). Meal QC: hanya untuk menu/status publik + /~offline fallback.

export interface Snapshot<T> {
  key: string;
  data: T;
  cachedAt: number;
  expiresAt: number;
}

export const PUBLIC_KEYS = new Set([
  "menu", "menu-plan", "status-batch", "announcements", "programs",
]);

const DB = "mealqc-public-snapshots-v1";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains("snapshots")) {
        req.result.createObjectStore("snapshots", { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function savePublicSnapshot<T>(key: string, data: T, ttlMs: number): Promise<void> {
  if (!PUBLIC_KEYS.has(key)) throw new Error(`Key tidak publik: ${key}`);
  if (!Number.isFinite(ttlMs) || ttlMs <= 0 || ttlMs > 24 * 3600_000) throw new Error("TTL tidak valid");
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("snapshots", "readwrite");
    tx.objectStore("snapshots").put({ key, data, cachedAt: Date.now(), expiresAt: Date.now() + ttlMs });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadPublicSnapshot<T>(key: string): Promise<{ data: T; cachedAt: number; stale: boolean } | null> {
  if (!PUBLIC_KEYS.has(key)) return null;
  try {
    const db = await open();
    const snap = await new Promise<Snapshot<T> | undefined>((resolve, reject) => {
      const req = db.transaction("snapshots", "readonly").objectStore("snapshots").get(key);
      req.onsuccess = () => resolve(req.result as Snapshot<T> | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!snap) return null;
    return { data: snap.data, cachedAt: snap.cachedAt, stale: Date.now() > snap.expiresAt };
  } catch {
    return null;
  }
}
