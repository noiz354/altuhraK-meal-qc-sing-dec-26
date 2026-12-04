// CameraCapture (D01): live viewfinder + ghost overlay wadah + coaching pill (pola #1/#3 inspirasi).
// Template statis lokal (garis wadah di layar, bukan foto referensi) — OQ-3 diputuskan statis.
// Staf non-teknis mengikuti visual alignment; coaching pill berbahasa sederhana.
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, FlipHorizontal2, RefreshCw } from "lucide-react";
import { cn } from "../lib/utils";

export function CameraCapture({
  quarter,
  onBlob,
  templateSrc,
  className,
  onPickGallery,
}: {
  quarter?: string;
  onBlob: (blob: Blob) => void;
  templateSrc?: string;
  className?: string;
  /** Buka pemilih file galeri (input terpisah tanpa `capture`). */
  onPickGallery?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [active, setActive] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("environment");
  const [error, setError] = useState("");
  const [level, setLevel] = useState<"level" | "tilt">("level");
  const [starting, setStarting] = useState(false);

  // Video element selalu terpasang; stream ditempelkan langsung ke video
  // di start() supaya React tidak me-reset srcObject saat re-render.

  const start = useCallback(async () => {
    setError("");
    setStarting(true);
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = s;
      setActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = s;
        void videoRef.current.play().catch(() => {});
      }
    } catch {
      setError("Kamera tidak tersedia. Ambil dari galeri.");
    } finally {
      setStarting(false);
    }
  }, [facing]);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setActive(false);
  }, []);

  useEffect(() => () => stop(), [stop]);

  // Heuristik "level": ambil 1 frame kecil, ukur kontras vertikal sederhana —
  // cukup untuk coaching sederhana, bukan kalibrasi sensor.
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      const v = videoRef.current;
      if (!v || !v.videoWidth) return;
      const c = document.createElement("canvas");
      c.width = 32; c.height = 32;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(v, 0, 0, 32, 32);
      const data = ctx.getImageData(0, 0, 32, 32).data;
      let top = 0, bottom = 0;
      for (let x = 0; x < 32; x++) {
        top += (data[(x * 4)]! + data[(x * 4) + 1]! + data[(x * 4) + 2]!) / 3;
        const by = 31 * 32 + x;
        bottom += (data[(by * 4)]! + data[(by * 4) + 1]! + data[(by * 4) + 2]!) / 3;
      }
      const diff = Math.abs(top - bottom) / 32;
      setLevel(diff < 45 ? "level" : "tilt");
    }, 600);
    return () => window.clearInterval(id);
  }, [active]);

  async function capture() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    const max = 1920;
    const scale = Math.min(1, max / Math.max(v.videoWidth, v.videoHeight));
    c.width = Math.round(v.videoWidth * scale);
    c.height = Math.round(v.videoHeight * scale);
    c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.8));
    if (blob) onBlob(blob);
    stop();
  }

  return (
    <section aria-label="Kamera sisa makanan" className={cn("mt-3 rounded-xl border border-outline-variant bg-surface p-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="whitespace-nowrap text-base font-semibold">Foto {quarter ?? ""}</h2>
        <div className="flex gap-2">
          <button type="button" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
            className="min-h-[48px] min-w-[48px] rounded-lg border border-outline-variant px-3 text-sm flex items-center gap-2">
            <FlipHorizontal2 size={16} /> Ganti
          </button>
          {active && (
            <button type="button" onClick={() => void capture()}
              className="min-h-[48px] rounded-lg bg-status-ok text-black font-semibold px-4 flex items-center gap-2">
              <Camera size={18} /> Ambil foto
            </button>
          )}
        </div>
      </div>

      <div className="relative mt-3 aspect-[4/3] overflow-hidden rounded-lg bg-black">
        {/* Video selalu dipasang (ref stabil); stream ditempelkan via effect di atas */}
        <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
        {active ? (
          <>
            {templateSrc && (
              <img data-testid="ghost-template" src={templateSrc} alt=""
                className="pointer-events-none absolute inset-0 h-full w-full object-contain opacity-40" />
            )}
            <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
              {!templateSrc && (
                <div className="h-[62%] w-[78%] rounded-[28%] border-2 border-dashed border-status-warn/80" />
              )}
              {/* Crosshair level */}
              <div className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2">
                <span className="absolute left-1/2 top-0 h-full w-px bg-status-ok" />
                <span className="absolute left-0 top-1/2 h-px w-full bg-status-ok" />
              </div>
            </div>
            {/* Coaching pill */}
            <div className={cn("absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full px-4 py-2 text-sm font-medium",
              level === "level" ? "bg-status-ok text-black" : "bg-status-warn text-black")}>
              {level === "level" ? "Rata — bagus, pertahankan." : "Miring — ratakan kamera dari atas wadah."}
            </div>
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/60 px-4 text-center text-sm text-on-surface-variant">
            <Camera size={28} aria-hidden="true" />
            <span>Kamera belum dibuka.</span>
            {error && <span className="text-status-error" role="alert">{error}</span>}
            <div className="flex w-full max-w-[260px] flex-col gap-2">
              {error ? (
                <>
                  {onPickGallery && (
                    <button type="button" onClick={onPickGallery}
                      className="min-h-[48px] rounded-lg border border-primary px-4 font-semibold text-on-surface">
                      Ambil dari galeri
                    </button>
                  )}
                  <button type="button" onClick={() => void start()} disabled={starting}
                    className="min-h-[44px] text-sm underline">
                    {starting ? "Menyiapkan kamera…" : "Coba kamera lagi"}
                  </button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => void start()} disabled={starting}
                    className="min-h-[48px] rounded-lg border border-primary px-4 font-semibold text-on-surface">
                    {starting ? "Menyiapkan kamera…" : "Buka kamera"}
                  </button>
                  {onPickGallery && (
                    <button type="button" onClick={onPickGallery} className="min-h-[44px] text-sm underline">
                      Ambil dari galeri
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {error && active && <p className="mt-2 text-sm text-status-error" role="alert">{error}</p>}
      <p className="mt-2 flex items-center gap-2 text-xs text-on-surface-variant">
        <RefreshCw size={12} /> Arahkan tegak lurus ke wadah. Kompres otomatis (1920px, JPEG 0.8) sebelum antre.
      </p>
    </section>
  );
}
