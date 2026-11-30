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

// Tandai terkirim setelah server menerima (atau menolak permanen, 4xx) supaya antrean tidak menumpuk.
export async function markSynced(id) {
  return db.queue.update(id, { synced: true, synced_at: new Date().toISOString() })
}

export async function markAttempt(id, error) {
  const e = await db.queue.get(id)
  return db.queue.update(id, { attempts: (e?.attempts || 0) + 1, last_error: error || null })
}
