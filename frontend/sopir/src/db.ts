import Dexie, { Table } from "dexie";

export type QueueEntry = {
  id?: number;
  type?: string;
  batch_id?: string;
  to?: string;
  idem?: string;
  error?: string;
  created_at?: string;
  synced: boolean;
};

class MealQCLocal extends Dexie {
  queue!: Table<QueueEntry, number>;
  constructor() {
    super("mealqc-sopir");
    this.version(1).stores({ queue: "++id, created_at" });
  }
}

export const queueDb = new MealQCLocal();

export const listPending = (): Promise<QueueEntry[]> => queueDb.queue.filter((e) => !e.synced).toArray();
export const enqueue = (entry: Omit<QueueEntry, "id" | "created_at" | "synced">): Promise<number> => queueDb.queue.add({ ...entry, created_at: new Date().toISOString(), synced: false });
