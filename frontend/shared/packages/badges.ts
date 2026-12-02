// Tulis ulang bersih (clean-room) Meal QC — BUKAN salinan repo mana pun.
// Pola yang dipelajari: badge hitung tugas aktif + seen-state pengumuman per pengguna
// di localStorage (pola umum PWA offline).
// badge hitung tugas aktif + seen-state pengumuman per pengguna di localStorage.
// Implementasi sendiri: key Meal QC sendiri, daftar terminal status Meal QC,
// tanpa Supabase, tanpa next/*, tanpa window saat SSR (guard aman).

export const MEAL_BADGES_CHANGED = "mealqc:nav-badges-changed";
const MAX_SEEN_IDS = 300;

const TERMINAL = /^(selesai|dibalikkan|tidak_diterima|ditolak|batal|released|completed|complete|rejected|cancelled|canceled|closed|withdrawn)$/i;

/** Hitung status aktif: ada isi dan bukan status terminal. */
export function countActiveStatuses(statuses: ReadonlyArray<string | null | undefined>): number {
  return statuses.filter(
    (s) => typeof s === "string" && s.trim().length > 0 && !TERMINAL.test(s.trim()),
  ).length;
}

function seenKey(userId: string): string {
  return `mealqc:seen:${userId}`;
}

function safeWindow(): boolean {
  return typeof window !== "undefined" && !!window.localStorage;
}

/** ID pengumuman yang sudah dilihat pengguna ini (set UUID/string). */
export function readSeenIds(userId: string): Set<string> {
  if (!userId || !safeWindow()) return new Set();
  try {
    const raw = window.localStorage.getItem(seenKey(userId));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= 128) : []);
  } catch {
    return new Set();
  }
}

/** Jumlah id yang belum dilihat. */
export function countUnseen(ids: ReadonlyArray<string>, seen: ReadonlySet<string>): number {
  return ids.filter((id) => !seen.has(id)).length;
}

/** Tandai id sudah dilihat (maks 300, buang tertua). */
export function markIdsSeen(userId: string, ids: ReadonlyArray<string>): void {
  if (!userId || !safeWindow() || ids.length === 0) return;
  try {
    const merged = new Set([...readSeenIds(userId), ...ids.filter((x) => typeof x === "string" && x.length > 0)]);
    window.localStorage.setItem(seenKey(userId), JSON.stringify([...merged].slice(-MAX_SEEN_IDS)));
    window.dispatchEvent(new Event(MEAL_BADGES_CHANGED));
  } catch {
    // localStorage mati/diblokir: UI tetap jalan tanpa badge seen-state.
  }
}
