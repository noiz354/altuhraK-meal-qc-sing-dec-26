import Dexie from 'dexie'

const db = new Dexie('mealqc-sekolah')
db.version(1).stores({
  queue: '++id, created_at',
  pending: '++id, created_at',
})

export const queueDb = db

export async function enqueue(entry) {
  return db.queue.add({ ...entry, created_at: new Date().toISOString(), synced: false })
}

export async function listPending() {
  return db.queue.filter((e) => !e.synced).toArray()
}
