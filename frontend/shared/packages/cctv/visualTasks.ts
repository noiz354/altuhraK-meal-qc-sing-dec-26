// kitchen-monitoring visual_tasks — konversi TS dari
// adopt/yolo/kitchen-monitoring/src/kitchen/visual_tasks.py.
// Sumber Python: bbox_xyxy_to_yolo_format + crop_image (PIL).
// Hasil TS: tipe bbox + konversi xyxy<->yolo + crop via Canvas (browser),
// tanpa PIL/numpy. Pola ditulis ulang.

export interface BBoxXyxy { xmin: number; ymin: number; xmax: number; ymax: number }
export interface BBoxYolo { class_id: number; x_center: number; y_center: number; width: number; height: number }

/** xyxy piksel -> string YOLO "{id} {xc} {yc} {w} {h}" (normalisasi 0-1). */
export function bboxXyxyToYolo(bbox: BBoxXyxy, imgWidth: number, imgHeight: number, classId = 0): string {
  const xc = (bbox.xmin + bbox.xmax) / 2 / imgWidth;
  const yc = (bbox.ymin + bbox.ymax) / 2 / imgHeight;
  const w = (bbox.xmax - bbox.xmin) / imgWidth;
  const h = (bbox.ymax - bbox.ymin) / imgHeight;
  return `${classId} ${xc} ${yc} ${w} ${h}`;
}

/** YOLO normalisasi -> xyxy piksel (kebalikan, untuk gambar overlay). */
export function bboxYoloToXyxy(b: BBoxYolo, imgWidth: number, imgHeight: number): BBoxXyxy {
  const w = b.width * imgWidth;
  const h = b.height * imgHeight;
  const xc = b.x_center * imgWidth;
  const yc = b.y_center * imgHeight;
  return { xmin: xc - w / 2, ymin: yc - h / 2, xmax: xc + w / 2, ymax: yc + h / 2 };
}

/** Klasifikasi piring Q1-Q4 ala kitchen-monitoring: empty/not_empty/kakigori. */
export type PlateClass = "empty" | "not_empty" | "kakigori";
export function plateClassOf(visibleFood: number, leftoverPct: number): PlateClass {
  if (visibleFood <= 0) return "empty";
  if (leftoverPct >= 30) return "kakigori";
  return "not_empty";
}

/** Crop region bbox dari <canvas>/<video> ke dataURL (pengganti PIL crop). */
export function cropToDataUrl(
  source: HTMLCanvasElement | HTMLVideoElement,
  bbox: BBoxXyxy,
): string {
  const c = document.createElement("canvas");
  const w = Math.max(1, Math.round(bbox.xmax - bbox.xmin));
  const h = Math.max(1, Math.round(bbox.ymax - bbox.ymin));
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  const sw = (source as HTMLVideoElement).videoWidth || (source as HTMLCanvasElement).width;
  const sh = (source as HTMLVideoElement).videoHeight || (source as HTMLCanvasElement).height;
  void sw; void sh;
  ctx.drawImage(source, bbox.xmin, bbox.ymin, w, h, 0, 0, w, h);
  return c.toDataURL("image/jpeg", 0.85);
}
