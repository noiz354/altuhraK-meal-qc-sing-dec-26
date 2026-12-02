// Galeri segmen VLM — modul berat tetap dimuat lazy (aturan AGENTS.md §3A:
// tidak ada <script>/import statis untuk three.js, muxer, atau media-capture).
import { Suspense, lazy } from "react";
import { Skeleton } from "@shared/ui/index";

const SegmentGallery = lazy(() => import("@shared/cctv/SegmentGallery").then((m) => ({ default: m.SegmentGallery })));

export function Galeri() {
  return (
    <Suspense fallback={<Skeleton rows={3} label="Memuat galeri segmen…" />}>
      <SegmentGallery />
    </Suspense>
  );
}
