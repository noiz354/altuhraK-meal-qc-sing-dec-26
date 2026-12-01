// Ported & adapted from sumthedev/offline-react-queue (MIT) + abdussamadbello/dexie-sync-kit (MIT).
// Sumber: adopt/frontend-library-adopt/04-sumthedev-offline-react-queue/src/{core/Queue,core/SyncEngine,
//   core/RetryManager,core/Operation,storage/StorageAdapter,storage/IndexedDBStorage,react/useOfflineQueue}.ts
//   + adopt/frontend-library-adopt/05-abdussamadbello-dexie-sync-kit/src/{push/outbox-manager,
//   push/push-processor,utils/backoff,utils/rate-limiter,conflict/strategies}.ts.
// Adaptasi Meal QC: kirim via fetch ke FastAPI (/v1/...) dengan header X-Api-Key + Idempotency-Key wajib;
// backoff+jitter per-record, urutan per-record dipertahankan, DLQ via Dexie table `deadLetters`
// (IndexedDB penuh → pesan "antrian penuh, data diantre", bukan crash — AC-6).
// BUKAN copy verbatim: kontrak Meal QC (Idempotency-Key, tabel outbox/backlog) + API FastAPI.

export type OperationStatus = "pending" | "syncing" | "failed";

export interface OutboxItem {
  id?: number;
  endpoint: string; // e.g. "/v1/batches/{id}/transitions"
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  idempotencyKey?: string;
  attempt: number;
  createdAt: number;
  nextRetryAt?: number;
  lastError?: string;
  status?: OperationStatus;
}

export interface DeadLetterItem {
  id?: number;
  endpoint: string;
  method: string;
  body?: unknown;
  idempotencyKey?: string;
  error: string;
  failedAt: number;
  originalAttempts: number;
}

export interface StorageAdapter {
  add(item: OutboxItem): Promise<number>;
  getAll(): Promise<OutboxItem[]>;
  getPending(): Promise<OutboxItem[]>;
  remove(id: number): Promise<void>;
  updateRetry(id: number, error: string, nextRetryAt: number, attempts: number): Promise<void>;
  moveToDLQ(item: OutboxItem, error: string): Promise<void>;
  getDeadLetters(): Promise<DeadLetterItem[]>;
  getDepth(): Promise<number>;
  clear(): Promise<void>;
}

export class MemoryStorage implements StorageAdapter {
  items: OutboxItem[] = [];
  deadLetters: DeadLetterItem[] = [];
  private seq = 0;
  async add(item: OutboxItem): Promise<number> {
    const id = ++this.seq;
    this.items.push({ ...item, id });
    return id;
  }
  async getAll(): Promise<OutboxItem[]> {
    return [...this.items];
  }
  async getPending(): Promise<OutboxItem[]> {
    const now = Date.now();
    return this.items.filter((i) => !i.nextRetryAt || i.nextRetryAt <= now);
  }
  async remove(id: number): Promise<void> {
    this.items = this.items.filter((i) => i.id !== id);
  }
  async updateRetry(id: number, error: string, nextRetryAt: number, attempts: number): Promise<void> {
    const it = this.items.find((i) => i.id === id);
    if (it) {
      it.attempt = attempts;
      it.lastError = error;
      it.nextRetryAt = nextRetryAt;
    }
  }
  async moveToDLQ(item: OutboxItem, error: string): Promise<void> {
    this.deadLetters.push({
      endpoint: item.endpoint,
      method: item.method,
      body: item.body,
      idempotencyKey: item.idempotencyKey,
      error,
      failedAt: Date.now(),
      originalAttempts: item.attempt,
    });
    if (item.id) await this.remove(item.id);
  }
  async getDeadLetters(): Promise<DeadLetterItem[]> {
    return [...this.deadLetters];
  }
  async getDepth(): Promise<number> {
    return this.items.length;
  }
  async clear(): Promise<void> {
    this.items = [];
    this.deadLetters = [];
  }
}

export class IndexedDBStorage implements StorageAdapter {
  constructor(
    private dbName = "mealqc-outbox",
    private storeName = "outbox",
    private dlqName = "deadLetters",
  ) {}

  private open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(this.dbName, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(this.storeName)) db.createObjectStore(this.storeName, { keyPath: "id", autoIncrement: true });
        if (!db.objectStoreNames.contains(this.dlqName)) db.createObjectStore(this.dlqName, { keyPath: "id", autoIncrement: true });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  private tx(mode: IDBTransactionMode, store: string) {
    return this.open().then((db) => db.transaction(store, mode).objectStore(store));
  }

  async add(item: OutboxItem): Promise<number> {
    const store = await this.tx("readwrite", this.storeName);
    return new Promise<number>((resolve, reject) => {
      const req = store.add(item);
      req.onsuccess = () => resolve(req.result as number);
      req.onerror = () => reject(req.error);
    });
  }
  async getAll(): Promise<OutboxItem[]> {
    const store = await this.tx("readonly", this.storeName);
    return new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result as OutboxItem[]);
      req.onerror = () => reject(req.error);
    });
  }
  async getPending(): Promise<OutboxItem[]> {
    const now = Date.now();
    return (await this.getAll()).filter((i) => !i.nextRetryAt || i.nextRetryAt <= now);
  }
  async remove(id: number): Promise<void> {
    const store = await this.tx("readwrite", this.storeName);
    return new Promise((resolve, reject) => {
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }
  async updateRetry(id: number, error: string, nextRetryAt: number, attempts: number): Promise<void> {
    const store = await this.tx("readwrite", this.storeName);
    const get = store.get(id);
    return new Promise((resolve, reject) => {
      get.onsuccess = () => {
        const item = get.result as OutboxItem | undefined;
        if (!item) return resolve();
        store.put({ ...item, attempt: attempts, lastError: error, nextRetryAt }).onsuccess = () => resolve();
      };
      get.onerror = () => reject(get.error);
    });
  }
  async moveToDLQ(item: OutboxItem, error: string): Promise<void> {
    const dlq = await this.tx("readwrite", this.dlqName);
    await new Promise<number>((resolve, reject) => {
      const req = dlq.add({
        endpoint: item.endpoint,
        method: item.method,
        body: item.body,
        idempotencyKey: item.idempotencyKey,
        error,
        failedAt: Date.now(),
        originalAttempts: item.attempt,
      } as DeadLetterItem);
      req.onsuccess = () => resolve(req.result as number);
      req.onerror = () => reject(req.error);
    });
    if (item.id) await this.remove(item.id);
  }
  async getDeadLetters(): Promise<DeadLetterItem[]> {
    const store = await this.tx("readonly", this.dlqName);
    return new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result as DeadLetterItem[]);
      req.onerror = () => reject(req.error);
    });
  }
  async getDepth(): Promise<number> {
    return (await this.getAll()).length;
  }
  async clear(): Promise<void> {
    const store = await this.tx("readwrite", this.storeName);
    return new Promise((resolve, reject) => {
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }
}

export function calculateBackoff(attempt: number, maxDelay = 60000, baseMs = 1000): number {
  const delay = Math.min(baseMs * Math.pow(2, attempt), maxDelay);
  const jitter = delay * 0.2 * (Math.random() - 0.5);
  return Math.floor(delay + jitter);
}

export interface SyncHandlerResult {
  status: number;
  ok: boolean;
  body?: unknown;
}

/**
 * Klasifikasi permanen-vs-retryable (adaptasi pola BARANGAY document-outbox).
 * Permanen → langsung DLQ, bukan retry. Retryable (5xx/408/429) → backoff.
 */
export function classifySyncError(status: number): "permanent" | "retryable" {
  if (status >= 400 && status < 500 && status !== 408 && status !== 429) return "permanent";
  return "retryable";
}

export class SyncEngine {
  constructor(
    private storage: StorageAdapter,
    private handler: (item: OutboxItem) => Promise<SyncHandlerResult>,
    private maxRetries = 3,
    private onQuota?: (err: unknown) => void,
  ) {}

  async sync(): Promise<{ pushed: number; failed: number; deadLettered: number; needsAttention: number }> {
    const pending = await this.storage.getPending();
    let pushed = 0;
    let failed = 0;
    let deadLettered = 0;
    let needsAttention = 0;
    for (const item of pending) {
      try {
        const res = await this.handler(item);
        if (res.ok) {
          if (item.id) await this.storage.remove(item.id);
          pushed++;
        } else if (classifySyncError(res.status) === "permanent") {
          // Permanen: label "perlu ditinjau" (needs_attention) — jangan retry buta.
          await this.storage.moveToDLQ(item, `HTTP ${res.status} — perlu ditinjau (needs_attention)`);
          deadLettered++;
          needsAttention++;
        } else {
          const next = item.attempt + 1;
          if (next >= this.maxRetries) {
            await this.storage.moveToDLQ(item, `HTTP ${res.status} setelah ${next} upaya — perlu ditinjau (needs_attention)`);
            deadLettered++;
            needsAttention++;
          } else {
            await this.storage.updateRetry(item.id!, `HTTP ${res.status}`, Date.now() + calculateBackoff(next), next);
            failed++;
          }
        }
      } catch (e) {
        const err = e as Error & { name?: string };
        if (err.name === "QuotaExceededError") {
          this.onQuota?.(e);
          try {
            await this.storage.moveToDLQ(item, "antrian penuh, data diantre");
          } catch { /* quota */}
          deadLettered++;
          failed++;
          continue;
        }
        const next = item.attempt + 1;
        if (next >= this.maxRetries) {
          await this.storage.moveToDLQ(item, (err.message || String(e)) + " — perlu ditinjau (needs_attention)");
          deadLettered++;
          needsAttention++;
        } else {
          await this.storage.updateRetry(item.id!, err.message || String(e), Date.now() + calculateBackoff(next), next);
          failed++;
        }
      }
    }
    return { pushed, failed, deadLettered, needsAttention };
  }
}

export function groupByRecord(items: OutboxItem[]): OutboxItem[][] {
  const map = new Map<string, OutboxItem[]>();
  for (const item of items) {
    const key = `${item.method}:${item.endpoint}`;
    const q = map.get(key);
    if (q) q.push(item);
    else map.set(key, [item]);
  }
  return Array.from(map.values());
}

export class RateLimiter {
  private windows = new Map<string, number[]>();
  constructor(private max = 30, private windowMs = 60000) {}
  async throttle(key: string): Promise<void> {
    const now = Date.now();
    const arr = (this.windows.get(key) ?? []).filter((t) => t > now - this.windowMs);
    if (arr.length >= this.max) {
      const wait = this.windowMs - (now - (arr[0] ?? now));
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      return this.throttle(key);
    }
    arr.push(now);
    this.windows.set(key, arr);
  }
}

export function lastWriteWins(local: unknown, remote: unknown, localTs: number, remoteTs: number): unknown {
  return localTs > remoteTs ? local : remote;
}
export function serverWins(local: unknown, remote: unknown): unknown {
  void local;
  return remote;
}
export function clientWins(local: unknown, remote: unknown): unknown {
  void remote;
  return local;
}
export type ConflictPolicy = "server-wins" | "client-wins" | "lww";
export function resolveConflict(policy: ConflictPolicy, local: unknown, remote: unknown, localTs = 0, remoteTs = 0): unknown {
  if (policy === "server-wins") return serverWins(local, remote);
  if (policy === "client-wins") return clientWins(local, remote);
  return lastWriteWins(local, remote, localTs, remoteTs);
}
