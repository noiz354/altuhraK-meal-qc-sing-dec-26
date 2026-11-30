// shell.js: jam realtime + footer bersama untuk 4 PWA (owner, dapur, sekolah, sopir).
// SUMBER: frontend/sopir/src/shell.js. Salin ke aplikasi lain dengan `python scripts/sync_pwa_shared.py`
// (test: kitchen-qc/tests/test_ui_i18n_contracts.py::test_pwa_shared_modules_in_sync).
// Isi footer sama dengan mockup/index.html (<footer class="app-footer">).
import { createElement as h, useEffect, useState } from 'react'
import { locale } from './i18n.js'

const ZONES = { 'Asia/Jakarta': 'WIB', 'Asia/Pontianak': 'WIB', 'Asia/Makassar': 'WITA', 'Asia/Jayapura': 'WIT' }
let tz = ''
try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '' } catch { tz = '' }

export function zoneLabel(d = new Date(), zone = tz) {
  if (ZONES[zone]) return ZONES[zone]
  const off = -d.getTimezoneOffset()
  const hh = Math.floor(Math.abs(off) / 60)
  const mm = Math.abs(off) % 60
  return `UTC${off >= 0 ? '+' : '-'}${hh}${mm ? ':' + String(mm).padStart(2, '0') : ''}`
}

function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let iv
    const t = setTimeout(() => { setNow(new Date()); iv = setInterval(() => setNow(new Date()), 1000) }, 1000 - (Date.now() % 1000))
    return () => { clearTimeout(t); clearInterval(iv) }
  }, [])
  return now
}

// Jam realtime sesuai zona waktu perangkat. compact: hanya jam:menit + zona (untuk status bar HP).
export function Clock({ compact = false, showDate = true, className = '' }) {
  const now = useNow()
  const time = new Intl.DateTimeFormat(locale, compact
    ? { hour: '2-digit', minute: '2-digit', hour12: false }
    : { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now)
  const date = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now)
  const zone = zoneLabel(now)
  return h('span', { className: `mq-clock${compact ? ' compact' : ''} ${className}`.trim(), title: `${date} · ${time} ${zone}${tz ? ` (${tz})` : ''}` },
    h('time', { className: 'mq-clock-time', dateTime: now.toISOString() }, time),
    !compact && showDate ? h('span', { className: 'mq-clock-date' }, date) : null,
    h('span', { className: 'mq-clock-tz' }, zone))
}

const FLAG = h('svg', { className: 'mq-flag', viewBox: '0 0 3 2', width: 21, height: 14, 'aria-hidden': 'true' },
  h('rect', { width: 3, height: 1, fill: '#CE1126' }), h('rect', { y: 1, width: 3, height: 1, fill: '#FFFFFF' }))

export function AppFooter() {
  return h('footer', { className: 'mq-footer' },
    h('div', { className: 'mq-footer-brand' },
      h('img', { src: '/logo-mark.png', alt: '', width: 28, height: 28 }),
      h('span', null, h('strong', null, 'Team altuhraK'), h('small', null, 'Meal QC · QC makanan & ketertelusuran bahan MBG'))),
    h('div', { className: 'mq-footer-event' },
      h('strong', null, 'Google Cloud AI Builder Cup 2026'), h('small', null, 'Dibangun dengan ekosistem Google Cloud')),
    h('div', { className: 'mq-footer-country' }, FLAG, h('span', null, 'Indonesia')))
}

// Gaya bersama; disuntikkan sekali supaya keempat aplikasi identik tanpa menyalin CSS.
const CSS = `
.mq-clock{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;font-variant-numeric:tabular-nums}
.mq-clock-time{font-family:var(--font-mono,ui-monospace,monospace);font-weight:700}
.mq-clock-date{font-size:.85em;opacity:.85}
.mq-clock-tz{font-size:10.5px;font-weight:700;letter-spacing:.04em;padding:2px 7px;border-radius:999px;background:var(--brand-800,#07362A);color:var(--accent,#4ADE80)}
.mq-footer{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) auto;gap:12px 20px;align-items:center;margin-top:24px;padding:16px 18px calc(16px + env(safe-area-inset-bottom));
  background:linear-gradient(180deg,var(--brand-800,#07362A),var(--brand-900,#031E18));color:#F6FAF8;border-top:1px solid var(--brand-line,#397C5B);font-size:13px}
.mq-footer strong{display:block;font-size:13px}
.mq-footer small{display:block;margin-top:2px;font-size:11.5px;color:#A7C4B8}
.mq-footer-brand{display:flex;align-items:center;gap:10px;min-width:0}
.mq-footer-brand img{border-radius:50%;flex:none;box-shadow:0 0 0 2px rgba(74,222,128,.22)}
.mq-footer-country{display:inline-flex;align-items:center;gap:8px;justify-self:end;padding:6px 12px;border:1px solid var(--brand-line,#397C5B);border-radius:999px;font-weight:700}
.mq-flag{flex:none;border-radius:2px;box-shadow:0 0 0 1px rgba(255,255,255,.3)}
@media (max-width:640px){.mq-footer{grid-template-columns:1fr}.mq-footer-country{justify-self:start}}
`
if (typeof document !== 'undefined' && !document.getElementById('mq-shell-css')) {
  const el = document.createElement('style')
  el.id = 'mq-shell-css'
  el.textContent = CSS
  document.head.appendChild(el)
}
