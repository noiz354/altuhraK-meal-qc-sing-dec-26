// NlAskPanel — kartu "Tanya data sisa" (F07).
// RAKITAN PUSTAKA (tanpa gaya tulisan tangan):
//   - Kerangka: Card/CardHeader/CardTitle/CardDescription/CardContent/CardFooter (@shared/ui/shadcn/card)
//   - Aksi: Button (@shared/ui/shadcn/button) — varian default/secondary/ghost
//   - Status: Badge (@shared/ui/shadcn/card), Alert/AlertTitle/AlertDescription (@shared/ui/shadcn/feedback)
//   - Loading: Skeleton (@shared/ui/shadcn/feedback)
//   - Form: Field + TextField (@shared/ui) — label/hint/error + min-h 48px
//   - Submit: guardedSubmit (@shared/flowGuard) — anti double-tap
//   - Kontrak data: askNl + NlAnswer/NlJenis (api.ts) — agregat baca-saja (test_nl_ui)
import { useState } from "react";
import { MessageCircleQuestion, Send, CalendarDays } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Badge, CardFooter } from "@shared/ui/shadcn/card";
import { Button } from "@shared/ui/shadcn/button";
import { Alert, AlertTitle, AlertDescription, Skeleton } from "@shared/ui/shadcn/feedback";
import { Field, TextField } from "@shared/ui";
import { guardedSubmit } from "@shared/flowGuard";
import { askNl, type NlAnswer, type NlBatchCtx, type NlJenis } from "./api.ts";

// Penyingkat ID kiriman: head…tail — 6 char terakhir tidak pernah hilang.
// (Duplikat kecil dari App.tsx::short; tidak diimpor lintas-file agar panel mandiri.)
const short = (id?: string | null) => (id ? `#${String(id).slice(-6)}` : "-");

const QUICK: Array<{ label: string; q: string }> = [
  { label: "Sisa Q4 kiriman ini", q: "berapa % sisa Q4 untuk kiriman ini?" },
  { label: "Rata-rata Q4 7 hari", q: "berapa rata-rata sisa Q4 7 hari terakhir?" },
  { label: "Sisa Q1 kiriman ini", q: "berapa % sisa Q1 untuk kiriman ini?" },
];

// jenis -> Badge variant + judul + langkah lanjut (consistent error semantics).
const JENIS_META: Record<NlJenis, { variant: "secondary" | "outline" | "destructive" | "default"; title: string; next: string }> = {
  jawaban: { variant: "secondary", title: "Jawaban", next: "" },
  klarifikasi: { variant: "outline", title: "Perlu kuadran", next: "Sebutkan Q1, Q2, Q3, atau Q4 — mis. “berapa % sisa Q4 …?”." },
  ditolak: { variant: "outline", title: "Di luar jangkauan", next: "Tanya hanya menjawab rata-rata sisa Q1–Q4 (batches/waste/sppg/schools). Suhu, nota, dan SOP tidak termasuk." },
  tidak_ada_data: { variant: "destructive", title: "Belum ada data", next: "Isi Q1–Q4 di aplikasi Sekolah (Terima → Hitung sisa), lalu tanya lagi." },
};

export function NlAskPanel({ batch }: { batch: NlBatchCtx }) {
  const [q, setQ] = useState("");
  const [dari, setDari] = useState("");
  const [sampai, setSampai] = useState("");
  const [ans, setAns] = useState<NlAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const batchId = batch?.batch_id ?? null;
  const meta = ans ? JENIS_META[ans.jenis] ?? JENIS_META.ditolak : null;

  const onAsk = (question: string) =>
    guardedSubmit(busy, setBusy, async () => {
      const text = question.trim();
      if (!text) return;
      setErr(null); setAns(null);
      try {
        const r = await askNl(text, batchId, { dari: dari || undefined, sampai: sampai || undefined });
        setAns(r);
      } catch (e) {
        const code = (e as Error).message || "";
        // Error transport (bukan jawaban backend): petakan ke pesan operasional.
        if (code === "http_404") setErr("Fitur tanya sedang nonaktif di server (flag F07 mati). Hubungi admin.");
        else if (code === "403" || code === "forbidden") setErr("Peran ini tidak boleh memakai fitur tanya. Minta akses owner/admin.");
        else if (code === "http_429" || code.includes("rate_limit")) setErr("Terlalu sering bertanya. Tunggu sebentar lalu coba lagi.");
        else setErr("Layanan tanya tidak terjangkau. Coba lagi.");
      }
    });

  return (
    <Card aria-label="Tanya data sisa">
      <CardHeader>
        <MessageCircleQuestion aria-hidden="true" />
        <div>
          <CardTitle>Tanya data sisa</CardTitle>
          <CardDescription>Menjawab rata-rata sisa Q1–Q4 dari data tercatat. Hasil AI hanya saran; petugas tetap yang memutuskan.</CardDescription>
        </div>
        {batchId && <Badge variant="outline" title={batchId}>{short(batchId)}</Badge>}
      </CardHeader>

      <CardContent>
        <p className="hint" role="status" aria-live="polite">
          {batchId
            ? `Kiriman: ${batch?.school_id || "-"} · ${batch?.tanggal || "-"} · status ${batch?.status || "-"}`
            : "Belum ada kiriman terpilih. Pilih kiriman di bagian “Pilih kiriman” dulu."}
        </p>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Contoh pertanyaan">
          {QUICK.map((c) => (
            <Button key={c.label} variant="secondary" size="sm" disabled={busy}
              onClick={() => { setQ(c.q); void onAsk(c.q); }}>
              {c.label}
            </Button>
          ))}
        </div>

        <TextField
          id="nl-q" label="Pertanyaan (wajib sebut Q1/Q2/Q3/Q4)"
          placeholder="mis. berapa % sisa Q4 untuk kiriman ini?"
          hint="Tekan Enter untuk bertanya. Contoh lolos guard: “berapa % sisa Q4 …?”"
          value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void onAsk(q); }}
        />

        <div className="grid gap-2 sm:grid-cols-2">
          <Field label="Dari (opsional)" hint="Kosong = hari ini (default backend)." htmlFor="nl-dari">
            <input id="nl-dari" type="date" max={today} value={dari} onChange={(e) => setDari(e.target.value)}
              className="min-h-12" aria-describedby="nl-range-hint" />
          </Field>
          <Field label="Sampai (opsional)" htmlFor="nl-sampai">
            <input id="nl-sampai" type="date" max={today} value={sampai} onChange={(e) => setSampai(e.target.value)}
              className="min-h-12" aria-describedby="nl-range-hint" />
          </Field>
        </div>
        <p id="nl-range-hint" className="hint"><CalendarDays size={12} aria-hidden="true" /> Rentang mengikuti tanggal kirim batch, bukan tanggal tanya.</p>

        {busy && <Skeleton className="h-16 w-full" aria-label="Menjawab…" />}

        {err && (
          <Alert variant="destructive">
            <AlertTitle>Gagal bertanya</AlertTitle>
            <AlertDescription>{err} <Button variant="ghost" size="sm" onClick={() => void onAsk(q)}>Coba lagi</Button></AlertDescription>
          </Alert>
        )}

        {ans && meta && (
          <Alert role="status">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={meta.variant}>{meta.title}</Badge>
            </div>
            <AlertTitle>{ans.jawaban}</AlertTitle>
            {/* Evidence: kontrak F07 mewajibkan angka + evidence — BUKAN sql. */}
            <AlertDescription>
              {`Bukti: kiriman ${ans.evidence.batch_id ? short(ans.evidence.batch_id) : "semua"} · ${ans.evidence.dari}..${ans.evidence.sampai} · ${ans.evidence.baris_dipakai} baris dipakai`}
              {meta.next ? ` · ${meta.next}` : ""}
              {ans.jenis === "tidak_ada_data" && batch && batch.status !== "dihitung" && batch.status !== "diterima"
                ? ` Status kiriman “${batch.status || "?"}” — sisa baru bisa diisi setelah sekolah menekan Terima di aplikasi Sekolah.`
                : ""}
            </AlertDescription>
          </Alert>
        )}
      </CardContent>

      <CardFooter>
        <Button disabled={!q.trim() || busy} onClick={() => void onAsk(q)}>
          <Send data-icon="inline-start" aria-hidden="true" />
          {busy ? "Menjawab…" : "Tanya"}
        </Button>
      </CardFooter>
    </Card>
  );
}
