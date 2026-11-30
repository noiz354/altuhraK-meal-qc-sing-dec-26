import Dexie, { Table } from "dexie";

export type QueueEntry = {
  id?: number;
  type?: string;
  batchId?: string;
  to?: string;
  idem?: string;
  verdict?: string;
  kuartal?: string;
  note?: string;
  suhu?: string;
  basis?: string;
  payload?: Record<string, number>;
  siswaRef?: string;
  kategori?: string;
  error?: string;
  created_at?: string;
  synced: boolean;
};

class MealQCLocal extends Dexie {
  queue!: Table<QueueEntry, number>;
  constructor() {
    super("mealqc-dapur");
    this.version(1).stores({ queue: "++id, created_at" });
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
