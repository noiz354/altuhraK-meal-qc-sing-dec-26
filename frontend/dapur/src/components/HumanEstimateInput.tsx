// HumanEstimateInput (D01): estimasi sisa manusia SEBELUM verdict AI (pola #8 inspirasi; anti automation bias).
// Estimasi terkirim ke POST /v1/inspections/{id}/estimate. Batch wajib (ADR-0006).
import { useState } from "react";
import { Button } from "@shared/ui/shadcn/button";
import { Input } from "@shared/ui/shadcn/input";

export type HumanBand = "sedikit" | "sedang" | "banyak";

const BANDS: Array<{ value: HumanBand; label: string }> = [
  { value: "sedikit", label: "Sedikit <20%" },
  { value: "sedang", label: "Sedang 20–40%" },
  { value: "banyak", label: "Banyak >40%" },
];

const API_KEY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token";

interface Props {
  inspectionId: string;
  quarter: string;
  batchId?: string;
  onSaved?: () => void;
  saved?: boolean;
}

export function HumanEstimateInput({ inspectionId, quarter, batchId, onSaved, saved }: Props) {
  const [band, setBand] = useState<HumanBand>("sedang");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);

  async function save() {
    if (!batchId?.trim()) {
      setMsg("Pilih kiriman dulu agar bukti masuk hitungan.");
      return;
    }
    setSaving(true);
    setMsg("");
    try {
      const res = await fetch(`/v1/inspections/${encodeURIComponent(inspectionId)}/estimate`, {
        method: "POST",
        headers: { "X-Api-Key": API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ human_band: band, quarter_id: quarter, batch_id: batchId ?? "", human_note: note }),
      });
      if (res.status === 422) {
        const j = await res.json().catch(() => ({}));
        if (j.detail === "batch_required") {
          setMsg("Pilih kiriman dulu agar bukti masuk hitungan.");
          return;
        }
        throw new Error(`HTTP 422`);
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setDone(true);
      setMsg("✓ Tersimpan. Lanjut ke foto.");
      onSaved?.();
    } catch (e) {
      setMsg(`Gagal simpan: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  if (saved || done) {
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-[var(--border)] p-3">
        <p className="text-sm font-semibold" role="status">✓ Perkiraan tersimpan ({band})</p>
        <p className="hint">Lanjut ke foto — perkiraan tidak bisa diubah lagi untuk kuartal ini.</p>
      </div>
    );
  }

  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-[var(--border)] p-3">
      <legend className="text-sm font-semibold">Perkiraan sisa</legend>
      <p className="hint">Tebak dulu sisa makanan menurut Anda, sebelum AI menilai. Ini jadi pembanding apakah AI meleset.</p>
      <div className="flex gap-2" role="radiogroup" aria-label="Perkiraan sisa">
        {BANDS.map((b) => (
          <Button
            key={b.value}
            type="button"
            variant={band === b.value ? "default" : "outline"}
            className="min-h-12 flex-1 px-1 text-xs leading-tight"
            aria-pressed={band === b.value}
            onClick={() => setBand(b.value)}
          >
            {b.label}
          </Button>
        ))}
      </div>
      <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan opsional" aria-label="Catatan opsional" className="min-h-12 w-full" />
      <Button type="button" variant="outline" disabled={saving || !batchId?.trim()} onClick={() => void save()} className="min-h-12 w-full">
        {saving ? "Menyimpan…" : "Simpan estimasi"}
      </Button>
      {!batchId?.trim() && <p className="hint">Pilih kiriman dulu untuk mengaktifkan tombol ini.</p>}
      {msg && <p className="hint" role="status">{msg}</p>}
    </fieldset>
  );
}
