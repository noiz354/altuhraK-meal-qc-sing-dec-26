// Tab Sisa & prediksi: pilih kiriman -> perkiraan sisa (rentang, bukan angka
// pasti) dalam bahasa awam. Detail/keputusan sisa dirender App di bawahnya.
import { useEffect, useState } from "react";
import { Badge } from "@shared/ui/shadcn/card";
import { Select } from "@shared/ui/shadcn/input";
import { getWastePredictionAlias, type WastePredictionAlias } from "../api.ts";
import { errText, LoadState, Stat, StepCard, tanggalPanjang } from "./ui.tsx";

type BatchLite = { batch_id: string; school_id?: string; tanggal?: string; porsi?: number; status?: string };

const ALASAN: Record<string, string> = {
  model_belum_terdaftar: "Model prediksi belum dipasang di server, jadi belum ada perkiraan untuk kiriman ini.",
  output_model_tidak_valid: "Model memberi angka yang tidak wajar, jadi perkiraan disembunyikan supaya tidak menyesatkan.",
};
const TINGKAT: Record<string, { label: string; tone: "secondary" | "outline" | "destructive" }> = {
  Q1: { label: "Rendah", tone: "secondary" },
  Q2: { label: "Sedang", tone: "outline" },
  Q3: { label: "Tinggi", tone: "destructive" },
  Q4: { label: "Sangat tinggi", tone: "destructive" },
};

function RangeBar({ p10, p50, p90 }: { p10: number; p50: number; p90: number }) {
  return (
    <div className="kl-range" aria-label={`Perkiraan sisa ${p50}%, rentang ${p10} sampai ${p90}%`}>
      <div className="kl-range-track">
        {/* PRIMITIVE-ALLOW: posisi rentang dinamis runtime, tidak bisa di Tailwind statis */}
        <span className="kl-range-band" style={{ left: `${p10}%`, width: `${Math.max(1, p90 - p10)}%` }} />
        {/* PRIMITIVE-ALLOW: posisi penanda dinamis runtime */}
        <span className="kl-range-mark" style={{ left: `${p50}%` }} />
      </div>
      <div className="kl-range-scale" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div>
    </div>
  );
}

export function PrediksiTab({ items, selectedId, onSelect, schoolName }: {
  items: BatchLite[]; selectedId: string | null; onSelect: (id: string) => void; schoolName: (id?: string | null) => string;
}) {
  const [pred, setPred] = useState<WastePredictionAlias | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!selectedId) { setPred(null); return; }
    let alive = true;
    setLoading(true); setError(null);
    getWastePredictionAlias(selectedId)
      .then((r) => { if (alive) setPred(r); })
      .catch((e) => { if (alive) setError(errText(e, "Perkiraan belum bisa dimuat.")); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [selectedId, nonce]);

  const p = pred?.prediksi;
  const pt = p?.prediksi_sisa_pct;
  const sel = items.find((b) => b.batch_id === selectedId);
  const tingkat = p ? TINGKAT[p.kuartil] : undefined;

  return (
    <div className="kl-stack">
      <StepCard n={1} title="Pilih kiriman" desc="Perkiraan dihitung per kiriman ke satu sekolah.">
        {items.length === 0 ? (
          <p className="kl-empty">Belum ada kiriman. Buat kiriman di tab Kiriman & QR.</p>
        ) : (
          <label className="field" htmlFor="pr-batch"><span>Kiriman</span>
            <Select id="pr-batch" value={selectedId ?? ""} onChange={(e) => onSelect(e.target.value)}>
              {items.map((b) => (
                <option key={b.batch_id} value={b.batch_id}>
                  {schoolName(b.school_id)} · {tanggalPanjang(b.tanggal)}{b.porsi ? ` · ${b.porsi} porsi` : ""}
                </option>
              ))}
            </Select>
          </label>
        )}
      </StepCard>

      {selectedId && (
        <StepCard n={2} title="Perkiraan sisa makanan" desc={sel ? `${schoolName(sel.school_id)}, ${tanggalPanjang(sel.tanggal)}` : undefined}>
          <LoadState loading={loading} error={error} onRetry={() => setNonce((n) => n + 1)}>
            {!p || !pt ? (
              <p className="kl-empty">{ALASAN[pred?.alasan ?? ""] ?? "Belum ada perkiraan untuk kiriman ini."}</p>
            ) : (
              <>
                <div className="kl-summary">
                  <Stat label="Perkiraan sisa" value={`± ${Math.round(pt.p50)}%`} tone={pt.p50 >= 50 ? "bad" : pt.p50 >= 25 ? "warn" : "ok"} />
                  <Stat label="Rentang wajar" value={`${Math.round(pt.p10)}% sampai ${Math.round(pt.p90)}%`} />
                  <Stat label="Tingkat" value={tingkat ? <Badge variant={tingkat.tone}>{tingkat.label}</Badge> : "-"} />
                  {typeof p.confidence === "number" && <Stat label="Keyakinan" value={`${Math.round(p.confidence * 100)}%`} />}
                </div>
                <RangeBar p10={pt.p10} p50={pt.p50} p90={pt.p90} />
                <p className="hint">Perkiraan, bukan hasil hitung. Sisa tinggi bukan bukti siswa tidak suka; cek porsi, lauk, dan jam makan dulu.</p>
              </>
            )}
          </LoadState>
        </StepCard>
      )}
    </div>
  );
}
