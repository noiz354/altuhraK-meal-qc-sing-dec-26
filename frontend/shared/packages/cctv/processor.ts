// VisionTrack processor — konversi TS dari adopt/yolo/VisionTrack/processor.py.
// Sumber Python: create_analytics/update_analytics (seen/total/visible per class).
// Hasil TS: agregat digest untuk klip dapur + gallery CCTV (murni, tanpa I/O).

import type { Detection } from "./detector";

export interface Analytics {
  seen_objects: Record<number, string>;
  total_by_class: Record<string, number>;
  visible_by_class: Record<string, number>;
}

export function createAnalytics(): Analytics {
  return { seen_objects: {}, total_by_class: {}, visible_by_class: {} };
}

export function updateAnalytics(detections: Detection[], analytics: Analytics): Analytics {
  const visible_by_class: Record<string, number> = {};
  for (const item of detections) {
    visible_by_class[item.object] = (visible_by_class[item.object] ?? 0) + 1;
    if (item.track_id !== null && !(item.track_id in analytics.seen_objects)) {
      analytics.seen_objects[item.track_id] = item.object;
      analytics.total_by_class[item.object] = (analytics.total_by_class[item.object] ?? 0) + 1;
    }
  }
  analytics.visible_by_class = visible_by_class;
  return analytics;
}

/** Digest 1 baris untuk klip dapur: "3 person, 1 backpack (12 unik)". */
export function digestLine(a: Analytics): string {
  const vis = Object.entries(a.visible_by_class)
    .map(([k, v]) => `${v} ${k}`)
    .join(", ");
  const unik = Object.keys(a.seen_objects).length;
  return `${vis || "tidak ada objek"} (${unik} unik)`;
}
