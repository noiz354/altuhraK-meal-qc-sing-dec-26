// Ported from gumlet/react-hls-player (MIT) — ReactHlsPlayer, HlsPlayerProps, forwardRef/useEffect/useRef.
// Sumber: adopt/frontend-library-adopt/H01-react-hls-player/src/index.tsx
//   (forwardRef, useEffect, useRef; setRef pattern; timeEvent; DEFAULT_MAX_FATAL_RETRIES=3;
//   GumletInsights, loadShaka, applyDrm, parsePlaybackUrl dari H01 src).
// Adaptasi Meal QC: dibungkus flag `live_monitor` (OFF = 0 byte, dynamic import "hls.js" di consumer);
// snapshot bukan WebRTC (ADR-0005); overlay skor kru adalah komponen Meal QC terpisah —
// tiles TIDAK menilai orang (P4). Token --card/--fg untuk label tile.

import { forwardRef, useEffect, useRef } from "react";
import type { ReactNode } from "react";

export type HlsPlayerProps = {
  playerSrc: string;
  className?: string;
  controls?: boolean;
  muted?: boolean;
  playsInline?: boolean;
  hlsConfig?: Record<string, unknown>;
  onError?: (e: unknown) => void;
};

const DEFAULT_MAX_FATAL_RETRIES = 3;

function setRef<T>(ref: React.Ref<T> | undefined, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref != null) (ref as React.MutableRefObject<T | null>).current = value;
}

export const HlsPlayer = forwardRef<HTMLVideoElement, HlsPlayerProps & { children?: ReactNode }>(function HlsPlayer(
  { playerSrc, className, controls = true, muted = true, playsInline = true, hlsConfig, onError, children },
  ref,
) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<{ destroy(): void } | null>(null);

  // srcObject = stream lokal; src hanya untuk HLS (MediaMTX). Opsi: ulang-play
  // bila mediaLoadedMetadata tanpa autoplay (Safari memblokir autoplay muted).
  function requestPlay(video: HTMLVideoElement | null) {
    if (!video) return;
    const tryPlay = () => { void video.play().catch(() => undefined); };
    if (video.readyState >= 2 && !video.paused) return;
    tryPlay();
  }

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let cancelled = false;
    const attach = async () => {
      try {
        const mod = await import("hls.js");
        if (cancelled) return;
        const HlsCtor = (mod as unknown as { default?: new (c: Record<string, unknown>) => { loadSource(u: string): void; attachMedia(el: HTMLVideoElement): void; destroy(): void } }).default;
        if (HlsCtor) {
          const hls = new HlsCtor({ enableWorker: true, maxMaxBufferLength: 60, ...(hlsConfig ?? {}) });
          hlsRef.current = hls;
          hls.loadSource(playerSrc);
          hls.attachMedia(video);
          let retries = 0;
          (hls as unknown as { on(e: string, cb: (ev: unknown, d: { type: string }) => void): void }).on("hlsError", (_ev, data) => {
            const fatal = data?.type === "MEDIA_ERROR" || data?.type === "NETWORK_ERROR";
            if (fatal && retries < DEFAULT_MAX_FATAL_RETRIES) {
              retries += 1;
              (hls as unknown as { startLoad(): void }).startLoad();
              return;
            }
            onError?.(data);
          });
          requestPlay(video);
        } else {
          video.src = playerSrc;
          requestPlay(video);
        }
      } catch (e) {
        if (!cancelled) {
          video.src = playerSrc;
          requestPlay(video);
          onError?.(e);
        }
      }
    };
    void attach();
    return () => {
      cancelled = true;
      hlsRef.current?.destroy();
      hlsRef.current = null;
    };
  }, [playerSrc]);

  return (
    <div className={className} style={{ background: "var(--card)", color: "var(--fg)", borderRadius: 8, overflow: "hidden" }}>
      <video
        ref={(el) => setRef(ref, el)}
        controls={controls}
        muted={muted}
        playsInline={playsInline}
        style={{ width: "100%", display: "block", background: "var(--card)" }}
      />
      {children}
    </div>
  );
});
