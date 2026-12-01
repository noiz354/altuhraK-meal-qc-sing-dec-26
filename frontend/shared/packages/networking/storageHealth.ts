// Adaptasi BARANGAY storage-health.ts: probe IndexedDB + navigator.storage (quota/persisted).
// Dipakai banner offline di sekolah/dapur: "antrian penuh, data diantre" (AC-6).

export interface StorageHealth {
  available: boolean;
  persisted: boolean;
  usage?: number;
  quota?: number;
  percentUsed?: number;
  quotaExceeded: boolean;
}

export async function checkOfflineStorage(): Promise<StorageHealth> {
  const failed: StorageHealth = { available: false, persisted: false, quotaExceeded: false };
  if (typeof indexedDB === "undefined") return failed;
  try {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("mealqc-storage-probe", 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("probe")) req.result.createObjectStore("probe");
      };
      req.onsuccess = () => {
        const tx = req.result.transaction("probe", "readwrite");
        tx.objectStore("probe").put(Date.now(), "t");
        tx.oncomplete = () => { req.result.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return failed;
  }
  let usage: number | undefined;
  let quota: number | undefined;
  let persisted = false;
  try {
    if (navigator.storage) {
      const est = await navigator.storage.estimate();
      usage = est.usage;
      quota = est.quota;
      persisted = await navigator.storage.persisted().catch(() => false);
    }
  } catch { /* abaikan */ }
  const percentUsed = usage != null && quota ? Math.min(100, (usage / quota) * 100) : undefined;
  return {
    available: true,
    persisted,
    usage,
    quota,
    percentUsed,
    quotaExceeded: percentUsed != null && percentUsed > 90,
  };
}

/** Probe koneksi nyata (bukan navigator.onLine — bisa captive portal). Adaptasi OfflineSyncRunner. */
export async function isOnlineProbe(): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
  try {
    // Ganti dengan URL endpoint nyata consumer bila ada (mis. /v1/health).
    await fetch("/", { method: "HEAD", cache: "no-store" });
    return true;
  } catch {
    return false;
  }
}
