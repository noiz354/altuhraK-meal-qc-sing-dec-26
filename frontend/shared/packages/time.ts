// Tulis ulang bersih (clean-room) Meal QC — BUKAN salinan repo mana pun.
// Pola yang dipelajari: penggabung observasi CCTV ber-jendela (pola umum) + Intl.RelativeTimeFormat.
// Implementasi sendiri untuk Meal QC: lokal id/en, zona WIB default, fungsi murni.
// Tanpa dependensi, tanpa next/*, tanpa Supabase.

export type MealLocale = "id" | "en";

const STR: Record<MealLocale, {
  justNow: string; secondsAgo: (s: number) => string; minutesAgo: (m: number) => string;
  hoursAgo: (h: number) => string; daysAgo: (d: number) => string; monthsAgo: (m: number) => string;
  todayAt: (t: string) => string; yesterdayAt: (t: string) => string;
}> = {
  id: {
    justNow: "baru saja",
    secondsAgo: (s) => `${s} dtk lalu`,
    minutesAgo: (m) => `${m} mnt lalu`,
    hoursAgo: (h) => `${h} jam lalu`,
    daysAgo: (d) => `${d} hari lalu`,
    monthsAgo: (m) => `${m} bln lalu`,
    todayAt: (t) => `hari ini ${t}`,
    yesterdayAt: (t) => `kemarin ${t}`,
  },
  en: {
    justNow: "just now",
    secondsAgo: (s) => `${s}s ago`,
    minutesAgo: (m) => `${m}m ago`,
    hoursAgo: (h) => `${h}h ago`,
    daysAgo: (d) => `${d}d ago`,
    monthsAgo: (m) => `${m}mo ago`,
    todayAt: (t) => `today ${t}`,
    yesterdayAt: (t) => `yesterday ${t}`,
  },
};

function pickLocale(locale?: string): MealLocale {
  return String(locale || "").toLowerCase().startsWith("en") ? "en" : "id";
}

/** Waktu relatif id/en: "baru saja", "5 mnt lalu", "3 jam lalu". Input kosong/invalid -> fallback. */
export function timeAgo(iso: string | null | undefined, opts?: { locale?: string; fallback?: string }): string {
  const fallback = opts?.fallback ?? "";
  if (!iso) return fallback;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return fallback;
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  const L = STR[pickLocale(opts?.locale)];
  if (s < 60) return s < 10 ? L.justNow : L.secondsAgo(s);
  const m = Math.floor(s / 60);
  if (m < 60) return L.minutesAgo(m);
  const h = Math.floor(m / 60);
  if (h < 24) return L.hoursAgo(h);
  const d = Math.floor(h / 24);
  if (d < 30) return L.daysAgo(d);
  return L.monthsAgo(Math.floor(d / 30));
}

/** Format tanggal-jam absolut memakai zona instalasi (default Asia/Jakarta), bukan zona penonton. */
export function formatMealDateTime(
  iso: string | Date | null | undefined,
  opts?: { locale?: string; timeZone?: string; fallback?: string },
): string {
  if (!iso) return opts?.fallback ?? "";
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return opts?.fallback ?? "";
  const locale = pickLocale(opts?.locale) === "en" ? "en-GB" : "id-ID";
  const tz = opts?.timeZone || "Asia/Jakarta";
  return d.toLocaleString(locale, {
    timeZone: tz,
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  });
}

/** "hari ini 14:20" / "kemarin 09:05" bila dalam 48 jam terakhir, selebihnya tanggal absolut. */
export function mealDayLabel(
  iso: string | null | undefined,
  opts?: { locale?: string; timeZone?: string; fallback?: string; now?: number },
): string {
  const fallback = opts?.fallback ?? "";
  if (!iso) return fallback;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return fallback;
  const now = opts?.now ?? Date.now();
  const dayMs = 24 * 3600_000;
  const startOf = (x: number) => { const d = new Date(x); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const L = STR[pickLocale(opts?.locale)];
  const locale = pickLocale(opts?.locale) === "en" ? "en-GB" : "id-ID";
  const tz = opts?.timeZone || "Asia/Jakarta";
  const clock = new Date(t).toLocaleTimeString(locale, { timeZone: tz, hour: "2-digit", minute: "2-digit" });
  const diffDays = Math.floor((startOf(now) - startOf(t)) / dayMs);
  if (diffDays <= 0) return L.todayAt(clock);
  if (diffDays === 1) return L.yesterdayAt(clock);
  return formatMealDateTime(iso, opts);
}
