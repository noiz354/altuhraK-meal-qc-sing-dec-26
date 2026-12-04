// OfflinePill (D01): status sinkronis non-blocking.
// `online` dioper dari App — jangan panggil useConnectivity lagi di sini: probe ganda
// membuat 2 request /v1/health tiap 2 detik (audit 2026-12-02).
// Dulu `fixed bottom-4`: pill menutupi teks konten. Sekarang sticky di atas, tidak menimpa.
import { Loader2, WifiOff } from "lucide-react";
import { cn } from "../lib/utils";

export function OfflinePill({ online, pendingCount, onRetry }: { online: boolean; pendingCount: number; onRetry?: () => void }) {
  if (online && pendingCount === 0) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "sticky bottom-2 z-40 mx-auto mb-2 flex w-fit items-center gap-2 rounded-full px-4 py-2 text-sm font-medium",
        !online ? "bg-status-error text-white" : "bg-status-warn text-black",
      )}
    >
      {!online ? (
        <><WifiOff size={16} aria-hidden="true" /><span>{`Tanpa sinyal · ${pendingCount} bukti menunggu dikirim`}</span></>
      ) : onRetry ? (
        <button type="button" onClick={onRetry} className="flex min-h-11 items-center gap-2" aria-label={`Coba kirim ${pendingCount} bukti antrean sekarang`}>
          <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /><span>{`Mengirim ${pendingCount} bukti… ketuk untuk coba lagi`}</span>
        </button>
      ) : (
        <><Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /><span>{`Mengirim ${pendingCount} bukti…`}</span></>
      )}
    </div>
  );
}
