// Adaptasi dari BARANGAY_AI apps/resident-pwa/lib/capture-quality.cjs (MIT, tidak dipakai
// verbatim) + Meal QC AGENTS.md §3A.4: backend m1.precheck otoritas (DARK_LUMA=40, FOCUS_MIN=1.545
// — lihat kitchen-qc/app/ml/m1_vision_qc.py). Klien ADVISORY SAJA (keputusan Q-adopt-02 2026-12-01):
// heuristik ini mengecek gelap/terang/blur kasar agar kru tahu foto perlu ulang; ia TIDAK
// memutuskan RETAKE. Jangan jadikan identitas QC.
// Mobile-friendly (iPhone/Android): stride sampling agar memori adaptor aman.

export const CAPTURE_ADVISORY = true as const; // keputusan Q-adopt-02: advisory, bukan validator resmi

export interface CaptureQualityMetrics {
  darkRatio: number;
  brightRatio: number;
  edgeContrast: number;
  width: number;
  height: number;
}

export interface CaptureQualityResult {
  level: "ok" | "warn";
  warnings: string[];
  metrics: CaptureQualityMetrics;
}

/** Ambil piksel dari ImageData yang sudah di-resize (tanpa decode ulang). */
export function assessCapture(
  width: number,
  height: number,
  pixels: Uint8ClampedArray,
): CaptureQualityResult {
  const total = width * height;
  if (!pixels || pixels.length < total * 4) throw new Error("Invalid capture pixels");
  const stride = Math.max(1, Math.floor(total / 20000));
  let dark = 0;
  let bright = 0;
  let edge = 0;
  let edgeCount = 0;
  let samples = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const l = (pixels[i]! + pixels[i + 1]! + pixels[i + 2]!) / 3;
      if (samples % stride === 0) {
        if (l < 35) dark++;
        if (l > 245) bright++;
        const rx = x + 1 < width ? (y * width + x + 1) * 4 : i;
        const by = y + 1 < height ? ((y + 1) * width + x) * 4 : i;
        const rL = (pixels[rx]! + pixels[rx + 1]! + pixels[rx + 2]!) / 3;
        const bL = (pixels[by]! + pixels[by + 1]! + pixels[by + 2]!) / 3;
        edge += Math.abs(l - rL) + Math.abs(l - bL);
        edgeCount += 2;
        samples++;
      }
    }
  }
  const darkRatio = dark / Math.max(1, samples);
  const brightRatio = bright / Math.max(1, samples);
  const edgeContrast = edgeCount ? edge / edgeCount : 0;
  const metrics: CaptureQualityMetrics = { darkRatio, brightRatio, edgeContrast, width, height };
  const warnings: string[] = [];
  if (width < 640 || height < 400) warnings.push("Resolusi rendah (< 640×400).");
  if (darkRatio > 0.65) warnings.push("Foto terlalu gelap.");
  if (brightRatio > 0.5) warnings.push("Foto terlalu terang / glare.");
  if (edgeContrast < 5) warnings.push("Foto tampak blur — pastikan fokus.");
  // Komentar etik (P4): heuristik ini TIDAK membuktikan autentisitas/kejernihan.
  return { level: warnings.length ? "warn" : "ok", warnings, metrics };
}

export interface ImageBlobInspection {
  width: number;
  height: number;
  type: "png" | "jpeg" | "webp";
}

/** Sniff header PNG/JPEG/WebP tanpa library gambar (adaptasi BARANGAY id-image-validation.cjs). */
export function inspectImage(
  bytes: Uint8Array,
  declaredType?: string,
): ImageBlobInspection {
  if (!bytes || bytes.length < 32) throw new Error("File terlalu kecil.");
  if (bytes.length > 5_000_000) throw new Error("File melebihi 5 MB.");
  const u8 = bytes;
  let type: "png" | "jpeg" | "webp" | null = null;
  if (u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e && u8[3] === 0x47) type = "png";
  else if (u8[0] === 0xff && u8[1] === 0xd8 && u8[2] === 0xff) type = "jpeg";
  else if (u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46 && u8[3] === 0x46 && u8[8] === 0x57 && u8[9] === 0x45 && u8[10] === 0x42 && u8[11] === 0x50) type = "webp";
  if (!type) throw new Error("Format tidak dikenal (PNG/JPEG/WebP saja).");
  if (declaredType && !declaredType.includes(type === "jpeg" ? "jpeg" : type)) {
    throw new Error("Tipe file tidak cocok dengan isi.");
  }
  let width = 0;
  let height = 0;
  if (type === "png") {
    width = (u8[16]! << 24) | (u8[17]! << 16) | (u8[18]! << 8) | u8[19]!;
    height = (u8[20]! << 24) | (u8[21]! << 16) | (u8[22]! << 8) | u8[23]!;
  } else if (type === "jpeg") {
    let i = 2;
    while (i < u8.length - 9) {
      if (u8[i] !== 0xff) { i++; continue; }
      const marker = u8[i + 1]!;
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        height = (u8[i + 5]! << 8) | u8[i + 6]!;
        width = (u8[i + 7]! << 8) | u8[i + 8]!;
        break;
      }
      const len = (u8[i + 2]! << 8) | u8[i + 3]!;
      i += 2 + len;
    }
  } else if (type === "webp") {
    const c = String.fromCharCode(...u8.slice(12, 20));
    if (c === "VP8X") {
      width = 1 + (u8[24]! | (u8[25]! << 8) | (u8[26]! << 16));
      height = 1 + (u8[27]! | (u8[28]! << 8) | (u8[29]! << 16));
    }
  }
  if (width < 640 || height < 400 || width > 10000 || height > 10000 || width * height > 40_000_000) {
    throw new Error("Dimensi tidak sesuai (min 640×400, maks 40 MP).");
  }
  return { width, height, type };
}
