const API_KEY = import.meta.env.VITE_API_KEY || 'dev-admin-token'

// Hasil: { result } | { error, status } | { offline: true } — sama seperti api.js.
async function req(method, path, body, extraHeaders = {}) {
  const headers = { 'X-Api-Key': API_KEY, ...extraHeaders }
  let payload = undefined
  if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body) }
  let res
  try {
    res = await fetch(path, { method, headers, body: payload })
  } catch {
    return { offline: true }
  }
  const json = await res.json().catch(() => ({}))
  if (res.status >= 500 && json && !json.detail) return { offline: true }
  if (!res.ok) return { error: json.detail || `HTTP ${res.status}`, status: res.status }
  return { result: json }
}

// Pendaftaran siswa per sekolah (pola Students & Enrollment face-attend-repos).
export const registerSiswa = (siswaRef, schoolId, extra = {}) =>
  req('POST', '/v1/siswa', { siswa_ref: siswaRef, school_id: schoolId, ...extra })

export const listSiswa = (schoolId, limit = 200, offset = 0) =>
  req('GET', `/v1/siswa?school_id=${encodeURIComponent(schoolId)}&limit=${limit}&offset=${offset}`)

export const getSiswa = (siswaRef) =>
  req('GET', `/v1/siswa/${encodeURIComponent(siswaRef)}`)

// Enroll wajah: foto TIDAK dikirim — hanya status + evidence sha256 (P4/ADR-0008).
// Tanpa consent_ortu=true server menolak (422).
export const enrollSiswaFace = (siswaRef, { faceEnrolled = true, status = 'terdaftar', consentOrtu = false, evidence = '' } = {}) =>
  req('POST', `/v1/siswa/${encodeURIComponent(siswaRef)}/enroll-face`,
    { face_enrolled: faceEnrolled, enroll_status: status, consent_ortu: consentOrtu, evidence })
