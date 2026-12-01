import Dexie, { Table } from "dexie";

export type QueueEntry = {
  id?: number;
  type?: string;
  batchId?: string;
  to?: string;
  idem?: string;
  payload?: Record<string, number>;
  siswaRef?: string;
  kategori?: string;
  error?: string;
  created_at?: string;
  synced: boolean;
};

class MealQCLocal extends Dexie {
  queue!: Table<QueueEntry, number>;
  pending!: Table<QueueEntry, number>;
  drafts!: Table<{ id: string; payload: Record<string, unknown>; updated_at: string }, string>;
  supportOutbox!: Table<{ id?: number; created_at?: string; synced: boolean } & Record<string, unknown>, number>;
  notifOutbox!: Table<{ id?: number; notif_id: string; created_at?: string; synced: boolean }, number>;
  constructor() {
    super("mealqc-sekolah");
    this.version(2).stores({
      queue: "++id, created_at, type",
      pending: "++id, created_at",
      drafts: "id",
      supportOutbox: "++id, created_at",
      notifOutbox: "++id, created_at",
    });
  }
}

const db = new MealQCLocal();
export const queueDb = db;
export const TYPES = ["transition", "waste", "pantangan", "signal"] as const;
export type QueueType = (typeof TYPES)[number];

export async function enqueue(entry: Omit<QueueEntry, "id" | "created_at" | "synced">): Promise<number> {
  return db.queue.add({ ...entry, type: entry.type || "transition", created_at: new Date().toISOString(), synced: false });
}

export async function listPending(type?: QueueType | string): Promise<QueueEntry[]> {
  const c = db.queue.filter((e) => !e.synced);
  return type ? c.and((e) => e.type === type).toArray() : c.toArray();
}

export async function listPendingByType(type: QueueType | string): Promise<QueueEntry[]> {
  return db.queue.filter((e) => !e.synced && e.type === type).toArray();
}

// Tandai terkirim setelah server menerima (atau menolak permanen, 4xx) supaya antrean tidak menumpuk.
export async function markSynced(id: number): Promise<number> {
  return db.queue.update(id, { synced: true } as Partial<QueueEntry>);
}

export async function markAttempt(id: number, error?: string): Promise<number> {
  return db.queue.update(id, { error: error || undefined } as Partial<QueueEntry>);
}

// document-drafts: draft per batchId (disimpan offline, dihapus setelah terkirim)
export async function saveDraftDb(batchId: string, payload: Record<string, unknown>) {
  return db.drafts.put({ id: batchId, payload, updated_at: new Date().toISOString() });
}
export async function loadDraftDb(batchId: string) {
  const r = await db.drafts.get(batchId);
  return r?.payload;
}
export async function clearDraftDb(batchId: string) {
  return db.drafts.delete(batchId);
}

// support-outbox: tiket bantuan terpisah (tidak tercampur antrean batch)
export async function enqueueSupport(ticket: Record<string, unknown>) {
  return db.supportOutbox.add({ ...ticket, created_at: new Date().toISOString(), synced: false });
}
export async function listPendingSupports() {
  return db.supportOutbox.filter((e) => !e.synced).toArray();
}

// notification-outbox: ack baca notifikasi tertunda saat offline
export async function enqueueNotifRead(notifId: string) {
  return db.notifOutbox.add({ notif_id: notifId, created_at: new Date().toISOString(), synced: false });
}
export async function listPendingNotifReads() {
  return db.notifOutbox.filter((e) => !e.synced).toArray();
}
