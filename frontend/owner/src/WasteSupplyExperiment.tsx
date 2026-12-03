// Eksperimen pasokan: <details> terpisah, sembunyi saat 404 (flag mati).
// POST /v1/predictors/waste body {history}; input teks di-parse + error inline
// (bukan "Gagal prediksi." generik seperti sebelumnya).
import { useState } from "react";
import { Alert, AlertTitle, AlertDescription } from "@shared/ui/shadcn/feedback";
import { Skeleton } from "@shared/ui/shadcn/feedback";
import { Badge } from "@shared/ui/shadcn/card";
import { Button } from "@shared/ui/shadcn/button";
import { Collapsible } from "@shared/ui/shadcn/data";
import { guardedSubmit } from "@shared/flowGuard";
import { predictWaste, type WasteSupplyPrediction } from "./api.ts";
import { toUserMessage } from "./wasteDecisions";

export function WasteSupplyExperiment() {
  const [hist, setHist] = useState("");
  const [out, setOut] = useState<WasteSupplyPrediction | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false); // 404 = flag mati -> sembunyikan seksi
  const [sending, setSending] = useState(false);
  const [open, setOpen] = useState(false); // Pola 8 — collapsible animasi (ganti <details>)

  if (hidden) return null;

  const run = () =>
    guardedSubmit(sending, setSending, async () => {
      setErr(null);
      setOut(null);
      let history: unknown[];
      try {
        history = hist ? (JSON.parse(hist) as unknown[]) : [];
        if (!Array.isArray(history)) throw new Error("bukan array");
      } catch {
        setErr('History bukan JSON array valid. Contoh: [{"q4":30}]');
        return;
      }
      try {
        setOut(await predictWaste(history));
      } catch (e) {
        if ((e as { code?: string; status?: number }).code === "not_found" ||
            (e as { status?: number }).status === 404) {
          setHidden(true); // F22_WASTE_PREDICTOR_ENABLED mati
          return;
        }
        setErr(toUserMessage(e));
      }
    });

  return (
    <Collapsible
      id="prediksi-pasokan"
      open={open}
      onToggle={() => setOpen((v) => !v)}
      title={<span>Prediksi pasokan <Badge variant="outline">Eksperimen</Badge> <span className="hint">bukan rekomendasi operasional</span></span>}
    >
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">History (JSON)</span>
          <textarea
            value={hist}
            onChange={(e) => setHist(e.target.value)}
            placeholder='[{"q4":30}]'
            rows={3}
            aria-invalid={err ? true : undefined}
            className="min-h-[72px] w-full"
          />
        </label>
        {err && (
          <Alert variant="destructive">
            <AlertDescription>{err}</AlertDescription>
          </Alert>
        )}
        <div>
          <Button onClick={run} disabled={sending}>
            {sending ? "Menghitung…" : "Prediksi"}
          </Button>
        </div>
        {sending && <Skeleton className="h-16 w-full" />}
        {out && (
          <Alert>
            <AlertTitle>
              Rekomendasi {out.recommended_servings} porsi{" "}
              <Badge variant="outline">{out.sumber_data}</Badge>
            </AlertTitle>
            <AlertDescription>
              Prediksi {out.predicted_porsi} + buffer {out.safety_buffer} · keyakinan{" "}
              {out.confidence ?? "-"}
            </AlertDescription>
          </Alert>
        )}
      </div>
    </Collapsible>
  );
}
