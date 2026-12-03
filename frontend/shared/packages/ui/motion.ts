// Pola gerak UI (12 pola) — hook + komponen kecil, murni shadcn + Tailwind.
// Tanpa library animasi (framer-motion dilarang: lazy-load + PWA lapangan).
// Semua gerak hormat prefers-reduced-motion (MATI total bila diminta user).
import { useEffect, useRef, useState } from "react";

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true,
  );
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);
  return reduced;
}

/** Pola 11 — count-up KPI. Animasi murni presentasi; nilai akhir = data backend (P4 aman). */
export function useCountUp(target: number | null | undefined, durationMs = 900): number | null {
  const reduced = usePrefersReducedMotion();
  const [value, setValue] = useState<number | null>(target ?? null);
  const fromRef = useRef(0);
  useEffect(() => {
    if (target === null || target === undefined) { setValue(null); return; }
    if (reduced || durationMs <= 0) { setValue(target); return; }
    let raf = 0;
    const t0 = performance.now();
    const from = 0;
    fromRef.current = from;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(from + (target - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs, reduced]);
  return value;
}

/** Pola 4 — bayangan topbar saat scroll. */
export function useScrolled(threshold = 8): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);
  return scrolled;
}

/** Pola 7 — swipe antar tab (fallback tombol tetap ada). */
export function useSwipeTabs(opts: { onLeft?: () => void; onRight?: () => void; minDx?: number }) {
  const x0 = useRef<number | null>(null);
  const y0 = useRef<number | null>(null);
  const minDx = opts.minDx ?? 56;
  return {
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0];
      x0.current = t.clientX;
      y0.current = t.clientY;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      if (x0.current === null || y0.current === null) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - x0.current;
      const dy = t.clientY - y0.current;
      x0.current = y0.current = null;
      if (Math.abs(dx) < minDx || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (dx < 0) opts.onLeft?.();
      else opts.onRight?.();
    },
  };
}
