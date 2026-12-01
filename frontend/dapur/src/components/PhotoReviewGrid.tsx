// PhotoReviewGrid (D01): grid thumbnail + status sync per foto (pola #6 inspirasi).
import { Check, Clock, RefreshCw, XCircle } from "lucide-react";
import type { QueuedPhoto } from "../hooks/usePhotoOutbox";

const STATUS_META: Record<QueuedPhoto["status"], { label: string; icon: React.ReactNode }> = {
  synced: { label: "✓ tersinkron", icon: <Check size={14} /> },
  uploading: { label: "↑ mengunggah", icon: <RefreshCw size={14} className="animate-spin" /> },
  pending: { label: "● menunggu", icon: <Clock size={14} /> },
  failed: { label: "✗ gagal", icon: <XCircle size={14} /> },
};

export function PhotoReviewGrid({ photos }: { photos: QueuedPhoto[] }) {
  if (!photos.length) return null;
  return (
    <section aria-label="Foto tersimpan">
      <h2 className="text-base font-semibold">Foto tersimpan</h2>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {photos.map((p) => {
          const meta = STATUS_META[p.status];
          return (
            <div key={p.clientId} className="rounded-lg border border-outline-variant bg-surface p-2">
              <img src={p.thumbnail} alt={`Foto ${p.quarter}`} className="w-full rounded h-24 object-cover" />
              <div className="mt-1 flex items-center justify-between text-xs text-on-surface-variant">
                <span>{p.quarter}</span><span className="flex items-center gap-1">{meta.icon}{meta.label}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
