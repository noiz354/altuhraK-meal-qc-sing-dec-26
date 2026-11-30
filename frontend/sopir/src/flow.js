// Alur tugas sopir diturunkan dari status batch (state machine kitchen-qc/app/api_layar/batch.py).
// Jangan menebak fase dari urutan daftar: fase dan tombol selalu dari status.
//
//   dikirim ──► diterima ──► dihitung ──► dibalikkan
//      │  ▲
//      ▼  │
//   tidak_diterima
//
// Sopir memegang dua langkah: antar (dikirim → diterima / tidak_diterima) dan
// jemput ompreng (dihitung → dibalikkan). "diterima → dihitung" milik sekolah.

export const TRANSITIONS = {
  dikirim: ['diterima', 'tidak_diterima'],
  diterima: ['dihitung'],
  dihitung: ['dibalikkan'],
  tidak_diterima: ['dikirim'],
  dibalikkan: [],
}

export function canTransition(from, to) {
  return (TRANSITIONS[from] || []).includes(to)
}

// tone: pass | warn | fail | info, selalu dipasangkan dengan teks (status tidak hanya warna).
export const STATUS = {
  dikirim: { label: 'Dalam perjalanan', tone: 'info' },
  tidak_diterima: { label: 'Ditolak sekolah', tone: 'fail' },
  diterima: { label: 'Diterima sekolah', tone: 'pass' },
  dihitung: { label: 'Siap dijemput', tone: 'warn' },
  dibalikkan: { label: 'Ompreng kembali', tone: 'pass' },
}

export function statusInfo(status) {
  return STATUS[status] || { label: status || 'Tidak dikenal', tone: 'info' }
}

// Urutan prioritas daftar tugas: yang bisa dikerjakan sopir sekarang di atas.
const PRIORITY = { dikirim: 0, tidak_diterima: 1, dihitung: 2, diterima: 3, dibalikkan: 9 }

// Aksi tolak dipakai sebelum dan sesudah tiba (sekolah bisa menolak saat serah terima).
const REJECT = { to: 'tidak_diterima', label: 'Ditolak sekolah', kind: 'danger', needsReason: true }

// arrived = sopir sudah melapor "Tiba" (dicatat di perangkat + sinyal ke owner).
// Custody (PR #11): sopir TIDAK menandai "diterima"; sekolah yang mengonfirmasi jumlah di aplikasi Sekolah.
export function taskFor(batch, arrived = false) {
  const s = batch.status
  if (s === 'dikirim' && arrived) {
    return {
      phase: 'antar', title: 'Menunggu konfirmasi sekolah', actionable: false, arrived: true,
      actions: [REJECT],
      note: 'Sekolah mengonfirmasi jumlah ompreng yang diterima di aplikasi Sekolah.',
    }
  }
  if (s === 'dikirim') {
    return {
      phase: 'antar', title: 'Antar makanan', actionable: true,
      actions: [
        { to: 'tiba', label: 'Tiba di sekolah', kind: 'primary', arrival: true, needsProof: true, needsTemp: true },
        REJECT,
      ],
    }
  }
  if (s === 'tidak_diterima') {
    return {
      phase: 'antar', title: 'Antar ulang', actionable: true,
      actions: [{ to: 'dikirim', label: 'Berangkat antar ulang', kind: 'primary' }],
    }
  }
  if (s === 'dihitung') {
    return {
      phase: 'jemput', title: 'Jemput ompreng', actionable: true,
      actions: [{ to: 'dibalikkan', label: 'Ompreng sudah dijemput', kind: 'primary', needsCount: true, countLabel: 'Ompreng kembali ke dapur', needsProof: true }],
    }
  }
  if (s === 'diterima') {
    return { phase: 'jemput', title: 'Menunggu sekolah menghitung', actionable: false, actions: [], note: 'Jemput ompreng terbuka setelah sekolah selesai menghitung sisa.' }
  }
  return { phase: 'selesai', title: 'Selesai', actionable: false, actions: [] }
}

// Rute usulan sistem (riset 13 §4, POST /v1/routes/{sppg}/optimize): batch_id -> posisi di rute.
// plans = rencana mode antar dan/atau jemput dari GET /v1/routes/{sppg}/plan.
export function planIndex(plans = []) {
  const idx = new Map()
  for (const p of plans) {
    if (!p || !Array.isArray(p.routes)) continue
    for (const r of p.routes) {
      for (const s of r.stops || []) {
        if (!s.batch_id) continue
        idx.set(s.batch_id, {
          mode: p.mode, kendaraan: r.kendaraan, trip: r.trip, urutan: s.urutan,
          tiba: s.tiba, batas: s.batas || null, terlambat: !!s.terlambat,
        })
      }
    }
  }
  return idx
}

function planKey(info) {
  return [info.mode === 'jemput' ? 1 : 0, info.kendaraan, info.trip, info.urutan]
}

// Urutan daftar: status yang bisa dikerjakan sopir dulu; di dalam status yang sama,
// tugas yang ada di rute mengikuti urutan rute, sisanya urut id.
export function sortTasks(batches, idx = new Map()) {
  return [...batches].sort((a, b) => {
    const pa = PRIORITY[a.status] ?? 5
    const pb = PRIORITY[b.status] ?? 5
    if (pa !== pb) return pa - pb
    const ia = idx.get(a.batch_id)
    const ib = idx.get(b.batch_id)
    if (ia && !ib) return -1
    if (ib && !ia) return 1
    if (ia && ib) {
      const ka = planKey(ia)
      const kb = planKey(ib)
      for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i]
    }
    return String(a.batch_id).localeCompare(String(b.batch_id))
  })
}

// Garis kemajuan "order tracking" (docs/research/REFERENSI-UI-UX-BANNER.md §3):
// 4 tahap antar → diterima → dihitung → ompreng kembali. tidak_diterima = tahap 0 (antar ulang).
export const TRACK = ['dikirim', 'diterima', 'dihitung', 'dibalikkan']

export function progressOf(status) {
  const index = status === 'tidak_diterima' ? 0 : Math.max(0, TRACK.indexOf(status))
  return { index, pct: Math.round((index / (TRACK.length - 1)) * 100) }
}

// Nomor stop = urutan tampil tugas yang bisa dikerjakan sopir (antar lalu jemput).
// Dengan rencana rute (idx) nomor mengikuti rute usulan sistem; tanpa rencana, urutan prioritas status.
export function stopNumbers(batches, idx = new Map()) {
  const out = new Map()
  let n = 0
  for (const b of sortTasks(batches, idx)) if (taskFor(b).actionable) out.set(b.batch_id, ++n)
  return out
}

export function isDone(batch) {
  return batch.status === 'dibalikkan'
}

// Selisih ompreng (S06): kurang dari porsi manifest = ompreng hilang/rusak, wajib terlihat.
export function shortfall(porsi, jumlah) {
  const p = Number(porsi) || 0
  const j = Number(jumlah)
  if (!Number.isFinite(j) || j >= p) return 0
  return p - j
}

// Validasi input jumlah sebelum dikirim ke API (TransitionBody.jumlah: int ≥ 0).
export function validateCount(value, porsi) {
  if (value === '' || value === null || value === undefined) return 'Isi jumlah ompreng.'
  const n = Number(value)
  if (!Number.isInteger(n) || n < 0) return 'Jumlah harus bilangan bulat 0 atau lebih.'
  if (porsi && n > porsi) return `Tidak boleh lebih dari manifest (${porsi}).`
  return ''
}

// Jarak haversine (meter) untuk geofence 100 m (config.GEOFENCE_M).
export function distanceM(a, b) {
  const R = 6371000
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export const GEOFENCE_M = 100
