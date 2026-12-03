// HumanEstimateInput (D01): estimasi sisa manusia SEBELUM verdict AI (pola #8 inspirasi; anti automation bias).
// Estimasi terkirim ke POST /v1/inspections/{id}/estimate.
import { useState } from "react";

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
}

export function HumanEstimateInput({ inspectionId, quarter, batchId, onSaved }: Props) {
  const [band, setBand] = useState<HumanBand>("sedang");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  async function save() {
    setSaving(true);
    setMsg("");
    try {
      const res = await fetch(`/v1/inspections/${encodeURIComponent(inspectionId)}/estimate`, {
        method: "POST",
        headers: { "X-Api-Key": API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ human_band: band, quarter_id: quarter, batch_id: batchId ?? "", human_note: note }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setMsg("Estimasi tersimpan. Sekarang foto dinilai AI.");
      onSaved?.();
    } catch (e) {
      setMsg(`Gagal simpan: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <fieldset className="mt-3 rounded-xl border border-outline-variant p-3">
      <legend className="text-sm font-semibold">Perkiraan sisa</legend>
      <div className="flex gap-2 mt-1">
        {BANDS.map((b) => (
          <label key={b.value} className="flex-1">
            <input type="radio" name={`estimasi-${quarter}`} value={b.value} checked={band === b.value} onChange={() => setBand(b.value)} className="sr-only" />
            <span className={`flex items-center justify-center text-center rounded-lg border px-1 py-3 min-h-[48px] text-xs leading-tight whitespace-nowrap cursor-pointer ${band === b.value ? "bg-primary text-on-primary border-primary" : "border-outline-variant text-on-surface"}`}>{b.label}</span>
          </label>
        ))}
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan opsional" className="mt-3 min-h-[48px] w-full rounded-lg border border-outline-variant bg-transparent px-3 text-sm" />
      <button type="button" disabled={saving} onClick={() => void save()} className="mt-3 w-full min-h-[48px] rounded-lg border border-outline-variant font-semibold">
        {saving ? "Menyimpan…" : "Simpan estimasi"}
      </button>
      {msg && <p className="mt-2 text-sm text-on-surface-variant" role="status">{msg}</p>}
    </fieldset>
  );
}
