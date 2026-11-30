// Jalankan: npm test  (node --test, tanpa dependensi tambahan)
import test from 'node:test'
import assert from 'node:assert/strict'
import { TRANSITIONS, canTransition, taskFor, sortTasks, shortfall, validateCount, distanceM, progressOf, stopNumbers, planIndex } from './flow.js'

test('garis kemajuan: 0% saat antar/ditolak, 100% saat ompreng kembali', () => {
  assert.deepEqual(progressOf('dikirim'), { index: 0, pct: 0 })
  assert.deepEqual(progressOf('tidak_diterima'), { index: 0, pct: 0 })
  assert.deepEqual(progressOf('dihitung'), { index: 2, pct: 67 })
  assert.deepEqual(progressOf('dibalikkan'), { index: 3, pct: 100 })
  assert.deepEqual(progressOf('status-asing'), { index: 0, pct: 0 })
})

test('nomor stop hanya untuk tugas yang bisa dikerjakan, urut antar lalu jemput', () => {
  const m = stopNumbers([
    { batch_id: 'c', status: 'diterima' },
    { batch_id: 'b', status: 'dihitung' },
    { batch_id: 'a', status: 'dikirim' },
  ])
  assert.deepEqual([...m.entries()], [['a', 1], ['b', 2]])
})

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
    for (const arrived of [false, true]) {
      for (const a of taskFor({ status }, arrived).actions) {
        if (a.arrival) continue // "Tiba" = laporan (sinyal), bukan perubahan status
        assert.ok(canTransition(status, a.to), `${status} → ${a.to}`)
      }
    }
  }
})

test('custody: sopir tidak pernah menandai diterima; tiba lalu menunggu konfirmasi sekolah', () => {
  for (const status of Object.keys(TRANSITIONS)) {
    for (const arrived of [false, true]) {
      assert.ok(!taskFor({ status }, arrived).actions.some((a) => a.to === 'diterima'), status)
    }
  }
  const before = taskFor({ status: 'dikirim' })
  assert.equal(before.actions[0].arrival, true)
  assert.equal(before.actions[0].needsTemp, true)
  const after = taskFor({ status: 'dikirim' }, true)
  assert.equal(after.actionable, false)
  assert.deepEqual(after.actions.map((a) => a.to), ['tidak_diterima'])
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

test('rute usulan sistem: urutan stop mengikuti rencana, antar sebelum jemput, sisanya urut id', () => {
  const plans = [
    { mode: 'antar', routes: [
      { kendaraan: 1, trip: 1, stops: [{ urutan: 1, batch_id: 'b3', tiba: '06:20', batas: '11:30', terlambat: false },
                                      { urutan: 2, batch_id: 'b1', tiba: '06:45', batas: '11:30', terlambat: true }] },
    ] },
    { mode: 'jemput', routes: [{ kendaraan: 1, trip: 1, stops: [{ urutan: 1, batch_id: 'b9', tiba: '13:10' }] }] },
    null,
  ]
  const idx = planIndex(plans)
  assert.equal(idx.size, 3)
  assert.deepEqual(idx.get('b1'), { mode: 'antar', kendaraan: 1, trip: 1, urutan: 2, tiba: '06:45', batas: '11:30', terlambat: true })
  assert.equal(idx.get('b9').batas, null)
  const batches = [
    { batch_id: 'b1', status: 'dikirim' }, { batch_id: 'b2', status: 'dikirim' },
    { batch_id: 'b3', status: 'dikirim' }, { batch_id: 'b9', status: 'dihitung' },
  ]
  assert.deepEqual(sortTasks(batches, idx).map((b) => b.batch_id), ['b3', 'b1', 'b2', 'b9'])
  const m = stopNumbers(batches, idx)
  assert.equal(m.get('b3'), 1)
  assert.equal(m.get('b1'), 2)
  // tanpa rencana: kembali ke urutan prioritas + id
  assert.deepEqual(sortTasks(batches).map((b) => b.batch_id), ['b1', 'b2', 'b3', 'b9'])
})
