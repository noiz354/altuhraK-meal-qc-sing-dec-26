// Ported & adapted from dansreis/react-canvas-annotator (MIT).
// Sumber: adopt/frontend-library-adopt/11-dansreis-react-canvas-annotator/src/{components/Board, fabric/{actions,types}}.ts.
// Adaptasi Meal QC: polygon/zoom/drag viewport untuk tablet medis (annotator zona dapur),
// TANPA FabricJS (canvas 2D native, tanpa dependensi baru), token 00-MASTER.md, min-h-12.
// Flag: reuse live_monitor (OFF = 0 byte di consumer). Lihat README vision.
import { useCallback, useEffect, useRef } from "react";

export type Pt = { x: number; y: number };
export type AnnotatorProps = {
  image: string;
  width?: number;
  height?: number;
  polygons?: Pt[][];
  onChange?: (polys: Pt[][]) => void;
};

export function AnnotatorBoard({ image, width = 640, height = 360, polygons = [], onChange }: AnnotatorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<{ scale: number; offset: Pt; drawing: Pt[] }>({ scale: 1, offset: { x: 0, y: 0 }, drawing: [] });
  const imgRef = useRef<HTMLImageElement | null>(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { scale, offset, drawing } = stateRef.current;
    ctx.setTransform(scale, 0, 0, scale, offset.x, offset.y);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    ctx.strokeStyle = "var(--status-ok, #34D399)";
    ctx.fillStyle = "oklch(0.79 0.155 162 / 0.18)";
    ctx.lineWidth = 2;
    for (const poly of [...polygons, drawing]) {
      if (poly.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(poly[0]!.x, poly[0]!.y);
      for (const p of poly.slice(1)) ctx.lineTo(p.x, p.y);
      if (poly.length > 2) ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }, [polygons]);

  useEffect(() => {
    if (!image) return;
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      draw();
    };
    img.src = image;
  }, [image, draw]);

  useEffect(() => {
    draw();
  }, [draw]);

  const toCanvas = (e: React.MouseEvent): Pt => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const s = stateRef.current;
    return { x: (e.clientX - rect.left - s.offset.x) / s.scale, y: (e.clientY - rect.top - s.offset.y) / s.scale };
  };

  const onClick = (e: React.MouseEvent) => {
    const p = toCanvas(e);
    stateRef.current.drawing.push(p);
    if (e.detail === 2 || stateRef.current.drawing.length >= 3) {
      const done = [...stateRef.current.drawing];
      stateRef.current.drawing = [];
      onChange?.([...polygons, done]);
    }
    draw();
  };

  const onWheel = (e: React.WheelEvent) => {
    const s = stateRef.current;
    s.scale = Math.min(4, Math.max(0.5, s.scale + (e.deltaY < 0 ? 0.1 : -0.1)));
    draw();
  };

  return (
    <canvas ref={canvasRef} width={width} height={height} onClick={onClick} onWheel={onWheel}
      style={{ maxWidth: "100%", borderRadius: 8, background: "var(--card, #fff)", cursor: "crosshair", touchAction: "none" }} />
  );
}
