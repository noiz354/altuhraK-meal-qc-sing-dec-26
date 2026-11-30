// i18n.js: pemilih bahasa EN (bawaan) / ID untuk PWA Meal QC.
// SALINAN IDENTIK di frontend/{owner,dapur,sekolah,sopir}/src/i18n.js (tiap aplikasi di-build sendiri);
// test: kitchen-qc/tests/test_prototype_contracts.py::test_pwa_i18n_engine_copies_identical.
// Kamus khusus aplikasi ada di src/lang.js. Sumber teks tetap bahasa Indonesia; saat EN aktif,
// teks + atribut di DOM diterjemahkan (termasuk yang dirender ulang React) lewat MutationObserver.
// Ganti bahasa = simpan pilihan + muat ulang (antrean offline di IndexedDB tidak terpengaruh).
import { createElement as h } from 'react'

const KEY = 'mealqc.lang'
export const lang = (() => { try { return localStorage.getItem(KEY) === 'id' ? 'id' : 'en' } catch { return 'en' } })()
// Format tanggal/angka mengikuti bahasa aktif.
export const locale = lang === 'en' ? 'en-GB' : 'id-ID'

// Kamus bersama semua aplikasi.
const COMMON = {
  'Bahasa': 'Language',
  'Mengirim…': 'Sending…',
  'Memuat…': 'Loading…',
  'Simpan': 'Save',
  'Batal': 'Cancel',
  'Konfirmasi': 'Confirm',
  'Kiriman': 'Delivery',
  'Pilih kiriman': 'Choose delivery',
  'Pilih kiriman dulu.': 'Choose a delivery first.',
  'Status': 'Status',
  'Sekolah': 'School',
  'Antrean': 'Queue',
  'Tersambung': 'Connected',
  'Tanpa sinyal': 'No signal',
  'Sinyal lemah ·': 'Weak signal ·',
  'menunggu dikirim': 'waiting to be sent',
  'Gagal mengirim. Disimpan di HP dan dikirim saat sinyal kembali.': 'Failed to send. Kept on the phone and sent when the signal returns.',
  'Bukti masuk antrean; aman saat sinyal buruk.': 'Evidence is queued; safe with a poor signal.',
  'Ambil foto ompreng': 'Take a tray photo',
  'Cahaya cukup · fokus ke sisa makanan': 'Good light · focus on the leftovers',
  'Kuartal dengan sisa terbanyak': 'Quadrant with the most leftovers',
  'Hasil AI hanya saran. Setiap angka punya bukti; keputusan tetap di tangan petugas.': 'AI results are suggestions only. Every number has evidence; decisions stay with staff.',
  'Aman': 'Safe', 'Perlu perhatian': 'Needs attention', 'Tidak lolos': 'Failed', 'Perlu ditinjau': 'Needs review',
  'dikirim': 'sent', 'diterima': 'received', 'dihitung': 'counted', 'dibalikkan': 'trays returned', 'tidak_diterima': 'rejected',
  'Dikirim': 'Sent', 'Diterima': 'Received', 'Dihitung': 'Counted', 'Ditolak sekolah': 'Rejected by school',
  'Keputusan pagi ini': "This morning's decisions",
  'Terima ompreng': 'Receive trays',
  'Pantangan siswa': 'Student dietary restrictions',
  'Kategori': 'Category',
  'non-halal': 'non-halal', 'halal + vegan': 'halal + vegan', 'alergi': 'allergy',
  'Verifikasi sekolah baru': 'New school verification',
  'Bangunan': 'Building', 'Depan sekolah': 'School front', 'Kantin': 'Canteen', 'Operator MBG': 'MBG operator',
  'Catat sinyal baru': 'Record new signal',
  'Catat sinyal baru:': 'Record a new signal:',
  'Antrean kirim': 'Send queue',
  'Kirim sekarang': 'Send now',
  'Dapur 02': 'Kitchen 02',
  'Meal QC · QC makanan & ketertelusuran bahan MBG': 'Meal QC · School meal QC & ingredient traceability',
  'Dibangun dengan ekosistem Google Cloud': 'Built on the Google Cloud ecosystem',
}

const COMMON_RULES = [
  [/^Antrean (\d+)$/, 'Queue $1'],
  [/^(\d+) bukti$/, '$1 pieces of evidence'],
  [/^([\d.]+) ompreng$/, (m) => m[1].replace(/\./g, ',') + ' trays'],
  [/^(\d+) sekolah$/, '$1 schools'],
  [/^(\d+) hari$/, '$1 days'],
  [/^Terakhir dikirim (.+)$/, 'Last sent $1'],
  [/^(Rp ?)?(\d{1,3}(?:\.\d{3})+)$/, (m) => (m[1] || '') + m[2].replace(/\./g, ',')],
  [/^Aktifkan (.+)$/, (m, T) => 'Turn on ' + T(m[1])],
]

let D = { ...COMMON }
let R = [...COMMON_RULES]

export function t(s) {
  if (lang !== 'en' || typeof s !== 'string') return s
  const k = s.replace(/\s+/g, ' ').trim()
  if (!k) return s
  if (Object.prototype.hasOwnProperty.call(D, k)) return D[k]
  for (const [re, rep] of R) {
    const m = k.match(re)
    if (m) return typeof rep === 'function' ? rep(m, t) : k.replace(re, rep)
  }
  if (k.includes(' · ')) {
    let hit = false
    const out = k.split(' · ').map((p) => { const x = t(p); if (x !== p) hit = true; return x })
    if (hit) return out.join(' · ')
  }
  return s
}

const ATTRS = ['placeholder', 'aria-label', 'aria-valuetext', 'title', 'alt']
function trNode(n) {
  if (n.nodeType === 3) {
    const v = n.nodeValue
    if (!v || !/[A-Za-z]/.test(v)) return
    const p = n.parentNode
    if (p && (p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE' || p.nodeName === 'TEXTAREA')) return
    const core = v.trim()
    const tr = t(core)
    if (tr !== core) {
      // <option> tanpa value: nilainya = teks. Kunci nilai asli supaya logika aplikasi tidak berubah.
      if (p && p.nodeName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', core)
      const nv = v.match(/^\s*/)[0] + tr + v.match(/\s*$/)[0]
      if (nv !== v) n.nodeValue = nv
    }
    return
  }
  if (n.nodeType !== 1) return
  for (const a of ATTRS) {
    const val = n.getAttribute(a)
    if (val && /[A-Za-z]/.test(val)) { const x = t(val); if (x !== val) n.setAttribute(a, x) }
  }
  for (let c = n.firstChild; c; c = c.nextSibling) trNode(c)
}

export function startI18n(dict = {}, rules = []) {
  D = { ...COMMON, ...dict }
  R = [...rules, ...COMMON_RULES]
  document.documentElement.lang = lang
  if (lang !== 'en') return
  document.title = t(document.title)
  trNode(document.body)
  new MutationObserver((list) => {
    for (const r of list) {
      if (r.type === 'childList') r.addedNodes.forEach(trNode)
      else trNode(r.target)
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS })
}

function setLang(to) {
  if (to === lang) return
  try { localStorage.setItem(KEY, to) } catch { /* penyimpanan diblokir: tetap muat ulang */ }
  location.reload()
}

// Pemilih bahasa EN | ID. variant="dark" untuk header berlatar gelap.
export function LangSwitch({ variant }) {
  const btn = (code, title) => h('button', { type: 'button', key: code, lang: code, title, 'aria-pressed': String(lang === code), onClick: () => setLang(code) }, code.toUpperCase())
  return h('div', { className: `lang-switch${variant === 'dark' ? ' dark' : ''}`, role: 'group', 'aria-label': 'Bahasa' },
    btn('en', 'English'), btn('id', 'Bahasa Indonesia'))
}
