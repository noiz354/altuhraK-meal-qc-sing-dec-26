// OfflinePill (D01): pill status sinkronis floating (pola #7 inspirasi). Non-blocking.
// Konsumsi useConnectivity existing (@shared/networking/useConnectivity).
import { Loader2, WifiOff } from "lucide-react";
import { useConnectivity } from "@shared/networking/useConnectivity";
import { cn } from "../lib/utils";

export function OfflinePill({ pendingCount }: { pendingCount: number }) {
  const { online } = useConnectivity("/v1/health");
  if (online && pendingCount === 0) return null;
  return (
    <div role="status" aria-live="polite"
      className={cn("fixed bottom-4 left-1/2 z-50 -translate-x-1/2 flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium shadow-lg",
        !online ? "bg-status-error text-white" : "bg-status-warn text-black")}>
      {!online ? (<><WifiOff size={16} /><span>Offline · {pendingCount} foto menunggu</span></>) :
        (<><Loader2 size={16} className="animate-spin" /><span>Mengirim {pendingCount} foto…</span></>)}
    </div>
  );
}
