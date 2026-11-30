// Ported & adapted from alx/react-bounding-box (MIT) + devjanar/react-typescript-2d-bounding-box (MIT).
// Sumber: adopt/frontend-library-adopt/03-alx-react-bounding-box/src/{hooks/useBoundingBox,hooks/useCanvas,
//   types/index,components/BoundingBox/index}.tsx + 12-devjanar.../components/common/{InterfaceTypes,Canvas}.tsx.
// Adaptasi Meal QC: overlay bbox CV medis (P4: tidak menilai orang), canvas 2D mapping koordinat,
// token 00-MASTER.md (--pass/--warn/--fail), button min-h-12. TANPA backend Mongo dari sumber 12.
// Flag: reuse live_monitor (OFF = 0 byte di consumer, lazy import).
import { useCallback, useEffect, useRef } from "react";

export type BoundingBoxCoord = { x: number; y: number; width: number; height: number };
export type BoundingBoxMinMax = { xmin: number; ymin: number; xmax: number; ymax: number };
export type BoundingBoxWithLabel = { coord: BoundingBoxCoord | number[]; label?: string };
export type BoundingBox = number[] | BoundingBoxCoord | BoundingBoxMinMax | BoundingBoxWithLabel;

export interface InterCanvasProps {
  height: number;
  _id: string;
  imgSrc: string;
  strokeRect: Array<{ lineWidth: number; strokeStyle: string; width: number; height: number; x: number; y: number; fillText?: string }>;
  width: number;
}

export function normalizeBox(b: BoundingBox, imageW: number, imageH: number): BoundingBoxCoord {
  if (Array.isArray(b)) return { x: b[0] ?? 0, y: b[1] ?? 0, width: b[2] ?? 0, height: b[3] ?? 0 };
  if ("xmin" in b) return { x: b.xmin, y: b.ymin, width: b.xmax - b.xmin, height: b.ymax - b.ymin };
  if ("coord" in b && Array.isArray(b.coord)) return { x: b.coord[0] ?? 0, y: b.coord[1] ?? 0, width: b.coord[2] ?? 0, height: b.coord[3] ?? 0 };
  void imageW; void imageH;
  return b as BoundingBoxCoord;
}

export function useBoundingBox(config: { image?: string; boxes: BoundingBox[]; onSelection?: (b: BoundingBox) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !config.image) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      ctx.lineWidth = 2;
      for (const b of config.boxes) {
        const c = normalizeBox(b, img.width, img.height);
        const label = "label" in b ? b.label : undefined;
        ctx.strokeStyle = "var(--status-ok, #34D399)";
        ctx.strokeRect(c.x, c.y, c.width, c.height);
        if (label) {
          ctx.fillStyle = "var(--status-ok, #34D399)";
          ctx.fillRect(c.x, c.y - 18, Math.max(40, label.length * 7), 18);
          ctx.fillStyle = "#041411";
          ctx.font = "12px sans-serif";
          ctx.fillText(label, c.x + 4, c.y - 5);
        }
      }
    };
    img.src = config.image;
  }, [config.image, config.boxes]);
  useEffect(() => { draw(); }, [draw]);
  return { canvasRef, draw };
}

export function BoundingBoxCanvas(props: InterCanvasProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 2;
      for (const r of props.strokeRect) {
        ctx.strokeStyle = r.strokeStyle || "#34D399";
        ctx.strokeRect(r.x, r.y, r.width, r.height);
        if (r.fillText) {
          ctx.fillStyle = "#34D399";
          ctx.font = "12px sans-serif";
          ctx.fillText(r.fillText, r.x, r.y - 4);
        }
      }
    };
    img.src = props.imgSrc;
  }, [props.imgSrc, props.strokeRect]);
  return (
    <canvas id={props._id} ref={ref} width={props.width} height={props.height}
      style={{ maxWidth: "100%", borderRadius: 8, background: "var(--card, #fff)" }} />
  );
}
