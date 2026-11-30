// Ported & adapted from sumthedev/offline-react-queue (MIT) + abdussamadbello/dexie-sync-kit (MIT).
// Sumber: adopt/frontend-library-adopt/04-sumthedev-offline-react-queue/src/storage/IndexedDBStorage.ts
//   + 05-abdussamadbello-dexie-sync-kit/src/push/{outbox-manager,change-tracker,push-processor}.ts
//   + utils/{backoff,rate-limiter}.ts + conflict/strategies.ts.
// Adaptasi Meal QC: Dexie db `outbox` (tabel `outbox` + `deadLetters`), kontrak FastAPI:
// endpoint POST/PUT/PATCH/DELETE dengan header `X-Api-Key` + `Idempotency-Key` wajib;
// backoff+jitter per-record, urutan per-record dipertahankan (groupByRecord), DLQ →
// "antrian penuh, data diantre" (AC-6). BUKAN copy verbatim: model lokal Meal QC
// (endpoint/method/body/idempotencyKey + tombstone delete).
import Dexie, { type Table } from "dexie";
import type { DeadLetterItem, OutboxItem, SyncHandlerResult } from "./outbox";

export class MealQCDexieDb extends Dexie {
  outbox!: Table<OutboxItem, number>;
  deadLetters!: Table<DeadLetterItem, number>;
  constructor(name = "mealqc-outbox-v1") {
    super(name);
    this.version(1).stores({ outbox: "++id, createdAt", deadLetters: "++id, failedAt" });
  }
}

export interface PushResult {
  success: boolean;
  pushed: number;
  failed: number;
  deadLettered: number;
  errors: string[];
}

export type ConflictPolicy = "server-wins" | "client-wins" | "lww";
export type ConflictResolverFn = (local: unknown, remote: unknown, localTs: number, remoteTs: number) => unknown;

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
const STRATEGIES: Record<ConflictPolicy, ConflictResolverFn> = {
  "server-wins": (l, r) => serverWins(l, r),
  "client-wins": (l, r) => clientWins(l, r),
  lww: (l, r, lt, rt) => lastWriteWins(l, r, lt, rt),
};

export interface Adapter {
  pushItem(item: OutboxItem, apiKey?: string): Promise<SyncHandlerResult>;
}

export class MealQCRestAdapter implements Adapter {
  constructor(private apiKey = "dev-admin-token") {}
  async pushItem(item: OutboxItem, apiKey?: string): Promise<SyncHandlerResult> {
    const key = apiKey ?? this.apiKey;
    if (!item.idempotencyKey) throw new Error("idempotency_key_required");
    const res = await fetch(item.endpoint, {
      method: item.method,
      headers: {
        "Content-Type": "application/json",
        "X-Api-Key": key,
        "Idempotency-Key": item.idempotencyKey,
      },
      body: item.body === undefined ? undefined : JSON.stringify(item.body),
    });
    const body = await res.json().catch(() => undefined) as unknown;
    return { status: res.status, ok: res.ok, body };
  }
}

export class OutboxManager {
  constructor(private db: MealQCDexieDb) {}

  async add(item: OutboxItem): Promise<number> {
    return this.db.outbox.add({ ...item, attempt: 0, createdAt: Date.now() });
  }

  async getAll(): Promise<OutboxItem[]> {
    return this.db.outbox.orderBy("createdAt").toArray();
  }

  async getPending(): Promise<OutboxItem[]> {
    const now = Date.now();
    return (await this.getAll()).filter((i) => !i.nextRetryAt || i.nextRetryAt <= now);
  }

  async remove(id: number): Promise<void> {
    await this.db.outbox.delete(id);
  }

  async updateRetry(id: number, error: string, nextRetryAt: number): Promise<void> {
    const item = await this.db.outbox.get(id);
    if (item) {
      await this.db.outbox.update(id, { attempt: item.attempt + 1, lastError: error, nextRetryAt });
    }
  }

  async getDepth(): Promise<number> {
    return this.db.outbox.count();
  }

  async clear(): Promise<void> {
    await this.db.outbox.clear();
  }
}

export function calculateBackoff(attempt: number, maxDelay = 60000, baseMs = 1000): number {
  const delay = Math.min(baseMs * Math.pow(2, attempt), maxDelay);
  const jitter = delay * 0.2 * (Math.random() - 0.5);
  return Math.floor(delay + jitter);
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

export class PushProcessor {
  private outboxManager: OutboxManager;
  private rateLimiter: RateLimiter;
  private maxRetries: number;

  constructor(
    private db: MealQCDexieDb,
    private adapter: Adapter,
    private apiKey = "dev-admin-token",
    config: { maxRetries?: number; policy?: ConflictPolicy; rateLimit?: { max: number; windowMs: number } } = {},
  ) {
    this.outboxManager = new OutboxManager(db);
    this.rateLimiter = new RateLimiter(config.rateLimit?.max ?? 30, config.rateLimit?.windowMs ?? 60000);
    this.maxRetries = config.maxRetries ?? 3;
  }

  async push(): Promise<PushResult> {
    const result: PushResult = { success: true, pushed: 0, failed: 0, deadLettered: 0, errors: [] };
    const items = await this.outboxManager.getPending();
    const queues = groupByRecord(items);
    for (const queue of queues) {
      for (const item of queue) {
        try {
          await this.rateLimiter.throttle("mealqc-push");
          const res = await this.adapter.pushItem(item, this.apiKey);
          if (!res.ok) {
            const retryable = res.status >= 500 || res.status === 408 || res.status === 429;
            if (!retryable) {
              await this.moveToDeadLetters(item, `HTTP ${res.status}`);
              result.deadLettered++;
            } else {
              const attempt = item.attempt + 1;
              if (attempt >= this.maxRetries) {
                await this.moveToDeadLetters(item, `HTTP ${res.status}`);
                result.deadLettered++;
              } else {
                await this.outboxManager.updateRetry(item.id!, `HTTP ${res.status}`, Date.now() + calculateBackoff(attempt));
                result.failed++;
              }
            }
            break;
          }
          await this.outboxManager.remove(item.id!);
          result.pushed++;
        } catch (e) {
          const err = e as Error & { name?: string };
          if (err.name === "QuotaExceededError") {
            await this.moveToDeadLetters(item, "antrian penuh, data diantre");
            result.deadLettered++;
          } else {
            const attempt = item.attempt + 1;
            if (attempt >= this.maxRetries) {
              await this.moveToDeadLetters(item, err.message || String(err));
              result.deadLettered++;
            } else {
              await this.outboxManager.updateRetry(item.id!, err.message || String(err), Date.now() + calculateBackoff(attempt));
              result.failed++;
            }
          }
          result.errors.push(err.message || String(err));
          break;
        }
      }
    }
    result.success = result.failed === 0 && result.deadLettered === 0;
    return result;
  }

  private async moveToDeadLetters(item: OutboxItem, error: string): Promise<void> {
    await this.db.deadLetters.add({
      endpoint: item.endpoint,
      method: item.method,
      body: item.body,
      idempotencyKey: item.idempotencyKey,
      error,
      failedAt: Date.now(),
      originalAttempts: item.attempt,
    });
    if (item.id) await this.outboxManager.remove(item.id);
  }

  async getDeadLetters(): Promise<DeadLetterItem[]> {
    return this.db.deadLetters.toArray();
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

export function resolveConflict(
  policy: ConflictPolicy,
  local: unknown,
  remote: unknown,
  localTs = 0,
  remoteTs = 0,
): unknown {
  return STRATEGIES[policy](local, remote, localTs, remoteTs);
}
