import Dexie from 'dexie'
export const queueDb = new Dexie('mealqc-sopir')
queueDb.version(1).stores({ queue: '++id, created_at' })
export const listPending = () => queueDb.queue.filter((e) => !e.synced).toArray()
export const enqueue = (entry) => queueDb.queue.add({ ...entry, created_at: new Date().toISOString(), synced: false })
