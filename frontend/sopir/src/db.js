import Dexie from 'dexie'

// queue: aksi yang belum sampai ke server (sinyal jalan tidak stabil). Foto disimpan sebagai Blob.
// log:   riwayat perjalanan di perangkat ini (terkirim / menunggu sinkron / gagal per tugas).
export const db = new Dexie('mealqc-sopir')
db.version(1).stores({ queue: '++id, created_at' })
db.version(2).stores({ queue: '++id, created_at, batch_id', log: '++id, at, batch_id, idem' })

export async function enqueue(item) {
  return db.queue.add({ ...item, created_at: new Date().toISOString(), attempts: 0, synced: false })
}

export async function listPending() {
  return (await db.queue.orderBy('created_at').toArray()).filter((q) => !q.synced)
}

export async function markSynced(id) {
  return db.queue.update(id, { synced: true, synced_at: new Date().toISOString() })
}

export async function markAttempt(id, error) {
  const row = await db.queue.get(id)
  return db.queue.update(id, { attempts: (row?.attempts || 0) + 1, last_error: error })
}

export async function addLog(entry) {
  return db.log.add({ ...entry, at: new Date().toISOString() })
}

export async function updateLogByIdem(idem, patch) {
  return db.log.where('idem').equals(idem).modify(patch)
}

export async function listLog(limit = 50) {
  return db.log.orderBy('at').reverse().limit(limit).toArray()
}
