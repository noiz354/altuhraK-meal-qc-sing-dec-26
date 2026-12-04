// App admin: shell + routing hash + state batch global. Setiap tujuan punya URL
// sendiri (#/sidak) sehingga reload/deep-link kembali ke layar yang sama.
import { useEffect, useState } from "react";
import { BatchListSchema, type Batch } from "@shared/schemas";
import { ToastViewport } from "@shared/ui/index";
import { listBatches } from "./api";
import { Shell, routeFromHash, type RouteId } from "./components/Shell";
import { Ringkasan } from "./pages/Ringkasan";
import { Sidak } from "./pages/Sidak";
import { Ai } from "./pages/Ai";
import { Galeri } from "./pages/Galeri";
import { Operasional } from "./pages/Operasional";
import { Master } from "./pages/Master";

export default function App() {
  const [route, setRoute] = useState<RouteId>(() => routeFromHash(window.location.hash));
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchId, setBatchId] = useState("");

  useEffect(() => {
    const onHash = () => {
      setRoute(routeFromHash(window.location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    listBatches().then(({ result }) => {
      const parsed = BatchListSchema.safeParse(result ?? {});
      if (parsed.success) setBatches(parsed.data.items);
    }).catch(() => undefined);
  }, []);

  // Satu batch terbaru dipilih otomatis supaya A02/AI langsung bisa dipakai.
  useEffect(() => {
    if (!batchId && batches.length > 0) setBatchId(batches[0].batch_id);
  }, [batches, batchId]);

  return (
    <Shell route={route} batches={batches} batchId={batchId} onBatch={setBatchId}>
      <ToastViewport />
      {route === "ringkasan" && <Ringkasan batches={batches} />}
      {route === "sidak" && <Sidak batches={batches} batchId={batchId} />}
      {route === "ai" && <Ai batchId={batchId} />}
      {route === "galeri" && <Galeri />}
      {route === "operasional" && <Operasional />}
      {route === "master" && <Master />}
    </Shell>
  );
}
