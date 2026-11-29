// Jalankan: npm test  (node --test, tanpa dependensi tambahan)
import test from 'node:test'
import assert from 'node:assert/strict'
import { TRANSITIONS, canTransition, taskFor, sortTasks, shortfall, validateCount, distanceM } from './flow.js'

test('peta transisi sama dengan state machine backend', () => {
  assert.deepEqual(TRANSITIONS, {
    dikirim: ['diterima', 'tidak_diterima'],
    diterima: ['dihitung'],
    dihitung: ['dibalikkan'],
    tidak_diterima: ['dikirim'],
    dibalikkan: [],
  })
})

test('tombol jemput mengirim "dibalikkan", bukan "dibalikin"', () => {
  const t = taskFor({ status: 'dihitung' })
  assert.equal(t.phase, 'jemput')
  assert.deepEqual(t.actions.map((a) => a.to), ['dibalikkan'])
})

test('setiap tombol hanya memakai transisi yang sah', () => {
  for (const status of Object.keys(TRANSITIONS)) {
    for (const a of taskFor({ status }).actions) assert.ok(canTransition(status, a.to), `${status} → ${a.to}`)
  }
})

test('fase dari status, bukan urutan', () => {
  assert.equal(taskFor({ status: 'dikirim' }).phase, 'antar')
  assert.equal(taskFor({ status: 'diterima' }).actionable, false)
  assert.equal(taskFor({ status: 'dibalikkan' }).phase, 'selesai')
})

test('urutan prioritas: antar dulu, lalu jemput, lalu menunggu', () => {
  const out = sortTasks([
    { batch_id: 'c', status: 'diterima' },
    { batch_id: 'b', status: 'dihitung' },
    { batch_id: 'a', status: 'dikirim' },
  ])
  assert.deepEqual(out.map((b) => b.status), ['dikirim', 'dihitung', 'diterima'])
})

test('selisih ompreng dan validasi jumlah', () => {
  assert.equal(shortfall(120, 117), 3)
  assert.equal(shortfall(120, 120), 0)
  assert.equal(validateCount('', 10), 'Isi jumlah ompreng.')
  assert.match(validateCount('11', 10), /manifest/)
  assert.equal(validateCount('10', 10), '')
  assert.match(validateCount('-1', 10), /bilangan bulat/)
})

test('jarak geofence', () => {
  const d = distanceM({ lat: -6.2, lon: 106.8 }, { lat: -6.2009, lon: 106.8 })
  assert.ok(d > 90 && d < 110, String(d))
})
