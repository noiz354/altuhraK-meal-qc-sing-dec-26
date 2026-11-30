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
  constructor() {
    super("mealqc-sekolah");
    this.version(1).stores({ queue: "++id, created_at", pending: "++id, created_at" });
  }
}

const db = new MealQCLocal();
export const queueDb = db;

export async function enqueue(entry: Omit<QueueEntry, "id" | "created_at" | "synced">): Promise<number> {
  return db.queue.add({ ...entry, created_at: new Date().toISOString(), synced: false });
}

export async function listPending(): Promise<QueueEntry[]> {
  return db.queue.filter((e) => !e.synced).toArray();
}

// Tandai terkirim setelah server menerima (atau menolak permanen, 4xx) supaya antrean tidak menumpuk.
export async function markSynced(id: number): Promise<number> {
  return db.queue.update(id, { synced: true } as Partial<QueueEntry>);
}

export async function markAttempt(id: number, error?: string): Promise<number> {
  return db.queue.update(id, { error: error || undefined } as Partial<QueueEntry>);
}
