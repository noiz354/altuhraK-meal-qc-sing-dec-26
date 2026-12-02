// Opsi C: riwayat append-only (kiri) + komposer + Sheet konfirmasi (kanan).
// Pakai komponen repo: Card/Badge (card.tsx), Button, Alert/Skeleton (feedback),
// Table/Sheet (data.tsx), Field/TextField (ui/index), guardedSubmit (flowGuard),
// ToastViewport+toast (ui/Toast). Tanpa Input/Select/AlertDialog/react-query/zod
// (tidak ada di repo — panel ini sengaja native <select> + Sheet yang sudah ada).
import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Badge } from "@shared/ui/shadcn/card";
import { Button } from "@shared/ui/shadcn/button";
import { Alert, AlertTitle, AlertDescription } from "@shared/ui/shadcn/feedback";
import { Skeleton } from "@shared/ui/shadcn/feedback";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@shared/ui/shadcn/data";
import { Sheet, SheetTitle, SheetDescription } from "@shared/ui/shadcn/data";
import { Field, TextField, ToastViewport, toast } from "@shared/ui";
import { guardedSubmit } from "@shared/flowGuard";
import {
  createWasteDecision, listWasteDecisions,
  type WasteDecision, type WasteDecisionBody,
} from "./api.ts";
import { JENIS, JENIS_LABEL, validateDecision, parseEvidenceInput, toUserMessage, formatWaktuWIB } from "./wasteDecisions";

interface Props {
  batchId: string | null;
  actorName?: string;
  waste: { Q1?: number; Q2?: number; Q3?: number; Q4?: number } | null;
  wasteLoading: boolean;
  wasteError: string | null;
}

export function WasteDecisionPanel({ batchId, actorName = "owner", waste, wasteLoading, wasteError }: Props) {
  const [items, setItems] = useState<WasteDecision[]>([]);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [jenis, setJenis] = useState("");
  const [evidenceText, setEvidenceText] = useState(batchId ?? "");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => { setEvidenceText(batchId ?? ""); }, [batchId]);

  const load = () => {
    if (!batchId) return;
    setLoading(true);
    setListError(null);
    listWasteDecisions(batchId)
      .then((j) => { setItems(j.items ?? []); setLoading(false); })
      .catch((e) => { setItems([]); setListError(toUserMessage(e)); setLoading(false); });
  };
  useEffect(load, [batchId]);

  if (!batchId) return <p className="hint">Pilih batch untuk mencatat keputusan.</p>;

  const taken = new Set(items.map((i) => i.jenis));
  const jenisTaken = !!jenis && taken.has(jenis);
  // Kunci sampi waste siap: hindari 422 waste_belum_dicatat sebelum POST.
  const wasteSiap = !wasteLoading && !wasteError && !!waste;
  const formLocked = !wasteSiap || sending;

  const review = () => {
    const v = validateDecision(batchId, jenis, evidenceText);
    setFieldErrors(v.fieldErrors);
    if (!v.ok) return;
    setFormError(null);
    setOkMsg(null);
    setConfirmOpen(true);
  };

  const confirm = () =>
    guardedSubmit(sending, setSending, async () => {
      try {
        const body: WasteDecisionBody = {
          jenis: jenis as WasteDecisionBody["jenis"],
          evidence_ref: parseEvidenceInput(evidenceText),
          dicatat_oleh: actorName,
        };
        await createWasteDecision(batchId, body);
        setConfirmOpen(false);
        setJenis("");
        setEvidenceText(batchId);
        load();
        setOkMsg("Keputusan tercatat permanen.");
        toast("ok", "Keputusan tercatat.");
      } catch (e) {
        setConfirmOpen(false);
        // 409 = jenis sudah ada -> refetch (bukan error); state sinkron server.
        if ((e as { code?: string }).code === "keputusan_sudah_ada") load();
        setFormError(toUserMessage(e));
      }
    });

  return (
    <Card>
      <ToastViewport />
      <CardHeader className="flex-wrap items-start">
        <div className="min-w-0 flex-1">
          <CardTitle className="break-all">Keputusan waste · {batchId}</CardTitle>
          <CardDescription>
            Keputusan bersifat permanen (PUT ditolak 405). Riwayat append-only di kiri, komposer di kanan.
          </CardDescription>
          {wasteSiap ? (
            <Badge variant="secondary" className="mt-2 rounded-md">waste tercatat</Badge>
          ) : (
            <Badge variant="destructive" className="mt-2 rounded-md">waste belum dicatat</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-2">
        <section aria-label="Riwayat keputusan">
          <h3 className="mb-2 font-medium">Riwayat</h3>
          {loading ? (
            <Skeleton className="h-32 w-full" />
          ) : listError ? (
            <Alert variant="destructive">
              <AlertTitle>Gagal memuat riwayat</AlertTitle>
              <AlertDescription>
                {listError}{" "}
                <Button variant="ghost" onClick={load}>
                  Coba lagi
                </Button>
              </AlertDescription>
            </Alert>
          ) : items.length === 0 ? (
            <p className="hint">Belum ada keputusan untuk batch ini.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Jenis</TableHead>
                  <TableHead>Snapshot Q1–Q4</TableHead>
                  <TableHead>Oleh</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((d) => (
                  <TableRow key={d.keputusan_id}>
                    <TableCell className="whitespace-nowrap">{formatWaktuWIB(d.waktu)}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {JENIS_LABEL[d.jenis as keyof typeof JENIS_LABEL] ?? d.jenis}
                      </Badge>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {d.snapshot.Q1} · {d.snapshot.Q2} · {d.snapshot.Q3} · {d.snapshot.Q4}
                      <Badge variant="outline" className="ml-2">
                        {d.snapshot.sumber_data ?? "nyata"}
                      </Badge>
                    </TableCell>
                    <TableCell>{d.dicatat_oleh}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </section>

        <section aria-label="Catat keputusan" className="flex flex-col gap-3">
          <h3 className="font-medium">Catat keputusan</h3>
          {!wasteSiap && (
            <Alert>
              <AlertDescription>
                {wasteLoading
                  ? "Memeriksa data waste…"
                  : wasteError
                    ? `Data waste gagal dimuat (${wasteError}). Perbaiki dulu sebelum mencatat.`
                    : "Data waste batch ini belum dicatat — form dikunci sampai waste tersedia (menghindari 422 waste_belum_dicatat)."}
              </AlertDescription>
            </Alert>
          )}
          {taken.size > 0 && (
            <p className="hint">Sudah tercatat: {[...taken].join(", ")}. Satu jenis hanya sekali per batch.</p>
          )}

          <Field label="Jenis *" error={fieldErrors.jenis} htmlFor="wd-jenis">
            <select
              id="wd-jenis"
              value={jenis}
              disabled={formLocked}
              onChange={(e) => setJenis(e.target.value)}
              aria-invalid={fieldErrors.jenis ? true : undefined}
              style={{ minHeight: 48 }}
            >
              <option value="">Pilih jenis</option>
              {JENIS.map((j) => (
                <option key={j} value={j} disabled={taken.has(j)}>
                  {JENIS_LABEL[j]}
                  {taken.has(j) ? " (sudah tercatat)" : ""}
                </option>
              ))}
            </select>
          </Field>

          <TextField
            id="wd-oleh"
            label="Dicatat oleh"
            value={actorName}
            readOnly
            hint="Diambil dari akun login (backend tetap wajib validasi — P0)."
          />

          <Field
            label="Evidence"
            hint={`Pisahkan koma. Format: ${batchId} atau waste:*`}
            error={fieldErrors.evidence}
            htmlFor="wd-ev"
          >
            <input
              id="wd-ev"
              value={evidenceText}
              disabled={formLocked}
              onChange={(e) => setEvidenceText(e.target.value)}
              aria-invalid={fieldErrors.evidence ? true : undefined}
              style={{ width: "100%", minHeight: 48 }}
            />
          </Field>

          {jenisTaken && (
            <Alert variant="destructive">
              <AlertDescription>Jenis ini sudah tercatat — pilih jenis lain.</AlertDescription>
            </Alert>
          )}
          {formError && (
            <Alert variant="destructive">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}
          {okMsg && (
            <Alert>
              <AlertDescription>{okMsg}</AlertDescription>
            </Alert>
          )}

          <Button onClick={review} disabled={formLocked || !jenis || jenisTaken}>
            Tinjau &amp; catat
          </Button>
        </section>
      </CardContent>

      <Sheet open={confirmOpen} onClose={() => setConfirmOpen(false)} label="Konfirmasi keputusan permanen">
        <SheetTitle>Catat keputusan permanen?</SheetTitle>
        <SheetDescription>
          Jenis <strong>{jenis && JENIS_LABEL[jenis as keyof typeof JENIS_LABEL]}</strong> untuk batch{" "}
          {batchId} tidak dapat diubah setelah dicatat.
        </SheetDescription>
        <div className="flex gap-2">
          <Button onClick={confirm} disabled={sending}>
            {sending ? "Menyimpan…" : "Catat permanen"}
          </Button>
          <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
            Batal
          </Button>
        </div>
      </Sheet>
    </Card>
  );
}
