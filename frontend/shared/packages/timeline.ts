// Tulis ulang bersih (clean-room) Meal QC — BUKAN salinan repo mana pun.
// Pola yang dipelajari: gabungkan observasi CCTV berurutan yang berdekatan waktu
// dalam satu kartu rolling + hitungan (pola umum timeline CCTV).
// observasi CCTV berurutan yang berdekatan waktu dalam satu kartu rolling + hitungan.
// Implementasi sendiri: bentuk generik MealAlert, kunci grup kamera+label,
// window default 10 menit, fungsi murni tanpa IO.

export interface MealAlertLike {
  id: string;
  cameraId: string;
  label?: string | null;
  occurredAt: string;
}

export interface MealAlertGroup {
  group: true;
  id: string;
  cameraId: string;
  label: string;
  latest: MealAlertLike;
  items: MealAlertLike[];
  occurrences: number;
}

export type MealFeedEntry = MealAlertLike | MealAlertGroup;

export function isMealAlertGroup(e: MealFeedEntry): e is MealAlertGroup {
  return (e as MealAlertGroup).group === true;
}

/** Kunci grup: kamera + label teratas (person/PPE/object/motion). */
export function mealGroupKey(a: MealAlertLike): string {
  const label = String(a.label || "motion").toLowerCase().trim() || "motion";
  return `${a.cameraId}|${label}`;
}

/**
 * Gabungkan alert berurutan (terbaru dulu) bila selisih dengan anggota tertua
 * grup masih dalam windowMs. windowMs <= 0 menonaktifkan penggabungan.
 */
export function coalesceMealAlerts(items: MealAlertLike[], windowMs = 10 * 60_000): MealFeedEntry[] {
  if (windowMs <= 0 || items.length <= 1) return [...items];
  const sorted = [...items].sort(
    (a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
  );
  const open = new Map<string, { items: MealAlertLike[]; oldestTs: number }>();
  const out: MealFeedEntry[] = [];
  const flush = (key: string) => {
    const b = open.get(key);
    if (!b) return;
    open.delete(key);
    if (b.items.length === 1) out.push(b.items[0]!);
    else {
      const latest = b.items[0]!;
      out.push({
        group: true,
        id: `group-${latest.id}`,
        cameraId: latest.cameraId,
        label: String(latest.label || "motion"),
        latest,
        items: b.items,
        occurrences: b.items.length,
      });
    }
  };
  for (const cur of sorted) {
    const key = mealGroupKey(cur);
    const ts = new Date(cur.occurredAt).getTime();
    const b = open.get(key);
    if (b && Number.isFinite(ts) && b.oldestTs - ts <= windowMs) {
      b.items.push(cur);
      if (Number.isFinite(ts)) b.oldestTs = ts;
      continue;
    }
    if (b) flush(key);
    open.set(key, { items: [cur], oldestTs: ts });
  }
  for (const key of [...open.keys()]) flush(key);
  out.sort((a, b) => {
    const ta = new Date(isMealAlertGroup(a) ? a.latest.occurredAt : a.occurredAt).getTime();
    const tb = new Date(isMealAlertGroup(b) ? b.latest.occurredAt : b.occurredAt).getTime();
    return tb - ta;
  });
  return out;
}
