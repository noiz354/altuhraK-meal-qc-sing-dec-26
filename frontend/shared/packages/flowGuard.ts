// Shared helpers: debounce click, abort timeout, draft persistence, session TTL.
// P0: double-click guard + foto hilang saat tutup app + draft hilang saat back.
// Dipakai 7 SPA: dapur/sekolah/sopir (upload/transition/waste), admin/medis/owner/public (submit forms).

/** Debounce wrapper: mengembalikan fungsi yang hanya memanggil fn sekali per 300ms. */
export function debounce<TArgs extends unknown[]>(fn: (...args: TArgs) => void, waitMs = 300): (...args: TArgs) => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return (...args: TArgs) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), waitMs);
  };
}

/** Guarded submit: jika sudah sending, klik kedua diabaikan + pesan aria-live. */
export async function guardedSubmit<T>(
  sending: boolean,
  setSending: (v: boolean) => void,
  fn: () => Promise<T>,
  onIgnored?: () => void,
): Promise<T | undefined> {
  if (sending) {
    onIgnored?.();
    return undefined;
  }
  setSending(true);
  try {
    return await fn();
  } finally {
    setSending(false);
  }
}

/** AbortController dengan timeout — F01 p95 <20 dtk, 429 tidak boleh jadi spinner abadi. */
export function abortAfterMs(ms: number): { signal: AbortSignal; abort: () => void; timeoutId: ReturnType<typeof setTimeout> } {
  const ctrl = new AbortController();
  const timeoutId = setTimeout(() => ctrl.abort(new Error("Timeout — request menggantung lebih dari " + ms + "ms, antrean lokal aktif")), ms);
  return { signal: ctrl.signal, abort: () => ctrl.abort(), timeoutId };
}

/** Draft persistence: simpan form ke localStorage per field (progres live). */
export function saveDraft(key: string, data: Record<string, unknown>) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Gagal simpan draft = diam; UI tetap harus bisa submit dari state memori.
  }
}

export function loadDraft<T = Record<string, unknown>>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function clearDraft(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // abaikan
  }
}

/** Session TTL 10 menit (P4): setelah TTL, locked=true + toast. Sesi dapur/sekolah. */
export const SESSION_TTL_MS = 10 * 60 * 1000;
export const SESSION_KEY = "mealqc.session.started";

export function sessionStarted(): number {
  const raw = localStorage.getItem(SESSION_KEY);
  return raw ? Number(raw) : Date.now();
}

export function touchSession() {
  localStorage.setItem(SESSION_KEY, String(Date.now()));
}

export function isSessionExpired(): boolean {
  return Date.now() - sessionStarted() > SESSION_TTL_MS;
}

/** Idempotency key stabil per intent (useRef): dibuat ulang hanya setelah sukses/gagal jelas. */
export function stableIdem(ref: { current: string | null }): string {
  if (!ref.current) {
    ref.current = (typeof crypto !== "undefined" && crypto.randomUUID) ? crypto.randomUUID() : `idem-${Date.now()}`;
  }
  return ref.current;
}

export function resetIdem(ref: { current: string | null }) {
  ref.current = null;
}

/** Rate limit client (public spam): 30 dtk per submit per device. */
export const PUB_RATE_LIMIT_MS = 30 * 1000;
export const PUB_RATE_KEY = "mealqc.public.lastSubmit";

export function checkRateLimit(): { ok: boolean; waitMs: number } {
  const last = Number(localStorage.getItem(PUB_RATE_KEY) || "0");
  const waitMs = PUB_RATE_LIMIT_MS - (Date.now() - last);
  return waitMs <= 0 ? { ok: true, waitMs: 0 } : { ok: false, waitMs };
}

export function markRateLimit() {
  localStorage.setItem(PUB_RATE_KEY, String(Date.now()));
}
