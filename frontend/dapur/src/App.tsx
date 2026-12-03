import { useEffect, useRef, useState } from "react";
import { LangSwitch, t } from "./i18n.js";
import { AppFooter, Clock } from "./shell.js";
import { enqueue, listPending } from "./db.js";
import { uploadPhoto, uploadVoice, requestTtsConfirm, uploadInvoice, createBatch, uploadVideo, getVideoResult, getVideoDigest, classifyPlate, createCamera, listCameras, listCameraAlerts, ingestCameraAlert, listLiveAlerts, sendColdchain, listZones, listAkg, listLocations, type TtsConfirm } from "./api";
import { digestLine, createAnalytics, updateAnalytics } from "@shared/cctv/processor";
import { plateClassOf, bboxXyxyToYolo } from "@shared/cctv/visualTasks";
import { ringkasForecast, mockForecast } from "@shared/cctv/mealWaste";
import { VerdictSchema, type Batch, type Verdict } from "@shared/schemas";
import { PinSchema } from "@shared/forms";
import { useReactMediaRecorder } from "@shared/audio/useAudioRecorder";
import { VoiceWaveform } from "@shared/audio/VoiceWaveform";
import { useConnectivity } from "@shared/networking/useConnectivity";
import { Select, Input, Textarea } from "@shared/ui/shadcn/input";
import { Button } from "@shared/ui/shadcn/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter, Badge } from "@shared/ui/shadcn/card";
import { Alert, AlertTitle, AlertDescription } from "@shared/ui/shadcn/feedback";
import { Dialog, DialogTitle, DialogDescription, DialogActions } from "@shared/ui/shadcn/data";
import { EmptyState, ErrorState, SuccessState } from "@shared/states/index";
import { guardedSubmit, stableIdem, resetIdem, saveDraft, loadDraft, clearDraft, SESSION_TTL_MS, SESSION_KEY, isSessionExpired, touchSession } from "@shared/flowGuard";
import { assessCapture, inspectImage } from "@shared/vision/captureQuality.ts";
import { BatchTimeline } from "@shared/ui/BatchTimeline";
import { AiTriageCard } from "@shared/ui/AiTriageCard";
import { SoraChat } from "@shared/ui/SoraChat";
import { LabsKitchenCup } from "@shared/ui/LabsKitchenCup";
import { CctvTileReal } from "./labs/CctvTileReal";
import { mount as mountKitchen3d } from "./labs/kitchen3d";
import { BatchConfirm } from "@shared/ui/BatchConfirm";
import { DapurLiveCctv } from "./DapurLiveCctv";
import { useLiveBroadcast } from "./hooks/useLiveBroadcast";
import { LivePreviewDapur } from "./components/LivePreviewDapur";
import { QuarterStepper, type Quarter } from "./components/QuarterStepper";
import { VerdictCard as D01VerdictCard } from "./components/VerdictCard";
import { PhotoReviewGrid } from "./components/PhotoReviewGrid";
import { HumanEstimateInput } from "./components/HumanEstimateInput";
import { OfflinePill } from "./components/OfflinePill";
import { pesanError1 } from "./lib/pesan";
import { CameraCapture } from "./components/CameraCapture";
import { usePhotoOutbox } from "./hooks/usePhotoOutbox";
import { useVisionVerdict } from "./hooks/useVisionVerdict";

function D01OutcomeSection({ recordId }: { recordId: string | null }) {
  const { loading, verdict, error, refresh } = useVisionVerdict(recordId);
  const [fbMsg, setFbMsg] = useState<string | null>(null);
  const [fbBusy, setFbBusy] = useState(false);
  const [koreksiNote, setKoreksiNote] = useState("");
  const [koreksiOpen, setKoreksiOpen] = useState(false);
  const [fbDone, setFbDone] = useState<"setuju" | "koreksi" | null>(null);
  if (!recordId) return null;
  if (loading) return <p className="mt-2 text-sm text-on-surface-variant">Menilai foto…</p>;
  if (error) return <p className="mt-2 text-sm text-status-error" role="alert">Gagal mengambil verdict. <button type="button" className="underline" onClick={() => refresh()}>Coba lagi</button></p>;
  if (!verdict) return null;

  async function kirimFeedback(keputusan: "setuju" | "koreksi") {
    if (keputusan === "koreksi" && !koreksiNote.trim()) {
      setFbMsg("Tulis dulu apa yang salah — koreksi tanpa catatan tidak bisa ditindaklanjuti.");
      return;
    }
    setFbBusy(true);
    setFbMsg(null);
    try {
      const { sendVerdictFeedback } = await import("./api");
      const r = await sendVerdictFeedback(recordId as string, keputusan, koreksiNote.trim()) as { error?: string };
      if (r.error) { setFbMsg(r.error); return; }
      setFbDone(keputusan);
      setFbMsg(keputusan === "setuju" ? "✓ Disetujui. Terima kasih." : "✓ Koreksi tercatat. Terima kasih.");
      setKoreksiOpen(false);
    } finally {
      setFbBusy(false);
    }
  }

  // Sudah memberi feedback: kartu diganti status selesai (tombol tidak aktif).
  // Micro-interaction: fade+sukses pop — hormat motion-reduce.
  if (fbDone) {
    return (
      <div
        className="motion-safe:animate-[sheet-fade_.25s_ease-out] motion-reduce:animate-none mt-2 rounded-xl border border-[var(--border)] p-3"
        role="status"
      >
        <p className="flex items-center gap-2 text-sm font-semibold">
          <span className="motion-safe:animate-[sheet-up_.25s_cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--primary)] text-[var(--on-primary)]" aria-hidden="true">✓</span>
          {fbDone === "setuju" ? "Anda setuju dengan penilaian ini." : "Koreksi Anda tercatat."}
        </p>
        <p className="hint">Foto ini selesai dinilai. Lanjut ke kiriman berikutnya bila ada.</p>
      </div>
    );
  }

  return (
    <>
      <D01VerdictCard
        verdict={verdict}
        onAgree={() => void kirimFeedback("setuju")}
        onCorrect={() => setKoreksiOpen(true)}
        onRetake={() => document.getElementById("photo-file")?.click()}
      />
      {koreksiOpen && (
        <div className="mt-2 flex flex-col gap-2 rounded-xl border border-[var(--border)] p-3">
          <label className="flex flex-col gap-1">
            <span className="text-sm font-semibold">Apa yang salah menurut Anda?</span>
            <Input value={koreksiNote} onChange={(e) => setKoreksiNote(e.target.value)} placeholder="cth: nasi sebenarnya habis, bukan sisa" maxLength={200} />
          </label>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setKoreksiOpen(false)}>Batal</Button>
            <Button type="button" disabled={fbBusy || !koreksiNote.trim()} onClick={() => void kirimFeedback("koreksi")}>
              {fbBusy ? "Menyimpan…" : "Kirim koreksi"}
            </Button>
          </div>
        </div>
      )}
      {fbMsg && <p className="mt-2 text-sm" role="status">{fbMsg}</p>}
    </>
  );
}

function D01OutboxSection({ quarter, file, recordId, batchId, onRecordId, onPending }: { quarter: Quarter; file: File | null; recordId: string | null; batchId: string; onRecordId: (id: string | null) => void; onPending?: (n: number, retry: () => void) => void }) {
  const outbox = usePhotoOutbox(batchId || undefined);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    void outbox.enqueue({
      clientId: (crypto.randomUUID?.() || `d01-${Date.now()}`),
      quarter,
      blob: file,
      thumbnail: url,
    });
  }, [file]); // eslint-disable-line react-hooks/exhaustive-deps — enqueue stabil per render

  // Flush saat bagian hasil tampil: antrean macet ("Mengirim N bukti…"
  // selamanya) mendapat kesempatan dikirim tanpa menunggu interval 30 detik.
  // Jumlah + retry diteruskan ke App agar OfflinePill bisa diklik.
  useEffect(() => {
    void outbox.flush();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const last = outbox.photos[outbox.photos.length - 1];
  const status = last?.status;
  const pendingCount = outbox.photos.filter((p) => p.status !== "synced").length;
  useEffect(() => {
    onPending?.(pendingCount, () => void outbox.flush());
  }, [pendingCount]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section aria-label="Hasil foto" className="mt-3">
      <PhotoReviewGrid photos={outbox.photos} />
      <D01OutcomeSection recordId={recordId} />
      {status === "synced" && (
        <p className="mt-2 text-sm text-on-surface-variant">✓ Foto tersimpan.</p>
      )}
      {status === "pending" && <p className="mt-2 text-sm text-on-surface-variant">● Foto menunggu</p>}
      {status === "uploading" && <p className="mt-2 text-sm text-on-surface-variant">↑ Mengunggah…</p>}
      {status === "failed" && (
        <div className="mt-2 text-sm text-status-error">
          ✗ Gagal unggah — <button type="button" className="underline" onClick={() => void outbox.flush()}>Coba lagi</button>
        </div>
      )}
    </section>
  );
}

type Tab = "unggah" | "apd" | "nota" | "kamera" | "suhu" | "video" | "zona" | "live" | "tanya" | "lacak" | "labs";

// Bentuk respons backend yang dirender jadi kartu (bukan JSON mentah).
type ZonesResp = { batch_id?: string | null; zones?: Record<string, { tone?: string; gate?: string; text?: string | null; evidence?: unknown[] }> };
type AkgResp = { items?: Array<{ jk?: string; usia_min?: number; usia_max?: number; zat?: Record<string, number> }> };
type LocResp = { items?: Array<Record<string, unknown>> };

const ZONA_LABEL: Record<string, string> = {
  terima: "Terima", simpan: "Simpan", prep: "Persiapan", masak: "Masak", plating: "Plating", kirim: "Kirim",
};
const ZONA_TONE: Record<string, string> = { ok: "status-ok", warn: "status-warn", alert: "status-error", none: "on-surface-variant" };
// Hanya 4 zat yang dibaca kru; sisanya ada di API, tidak perlu di layar.
const ZAT_LABEL: Array<[string, string]> = [
  ["energi", "Energi (kkal)"], ["protein", "Protein (g)"], ["lemak", "Lemak (g)"], ["kh", "Karbohidrat (g)"],
];

// Navigasi: 5 slot di bawah (jangkauan ibu jari), bukan grid 11 tombol di atas
// yang memakan 22% layar (audit 2026-12-02 §P0-1). Semua 11 layar tetap terjangkau.
const NAV_SLOT: Array<[string, Tab[]]> = [
  ["Unggah", ["unggah", "nota"]],
  ["Pantau", ["live", "kamera"]],
  ["Catat", ["suhu", "video", "apd"]],
  ["Lacak", ["lacak", "zona"]],
  ["Lainnya", ["tanya", "labs"]],
];
const TAB_LABEL: Record<Tab, string> = {
  unggah: "Unggah", nota: "Nota", live: "Pantau", kamera: "Kamera",
  suhu: "Suhu", video: "Klip", apd: "APD", lacak: "Lacak", zona: "Zona",
  tanya: "Tanya SOP", labs: "Labs",
};
const SEMUA_TAB: Tab[] = NAV_SLOT.flatMap(([, ids]) => ids);

/** `?tab=` dihormati saat dibuka/di-reload (dulu selalu jatuh ke Unggah). */
function tabDariUrl(): Tab {
  const q = new URLSearchParams(window.location.search).get("tab") as Tab | null;
  return q && SEMUA_TAB.includes(q) ? q : "unggah";
}

// Label hasil AI untuk kru (flow 2.3-2.5). Hasil AI hanya saran; tanpa bukti = perlu verifikasi.
const VERDICT_LABEL: Record<string, [string, string]> = {
  PASS: ["Aman", "ok"], WARN: ["Perlu perhatian", "warn"], FAIL: ["Tidak lolos", "alert"], RETAKE: ["Perlu foto ulang", "warn"],
};
const REASON_LABEL: Record<string, string> = {
  blur: "foto buram", blurry: "foto buram", dark: "terlalu gelap", too_dark: "terlalu gelap", bright: "terlalu terang",
  too_small: "resolusi terlalu kecil", small: "resolusi terlalu kecil",
};
const reasonText = (r: string) => REASON_LABEL[r] || r.replace(/_/g, " ");

function LegacyVerdictCard({ verdict, onPhotoAgain }: { verdict: Verdict & { gate?: string; reasons?: string[] }; onPhotoAgain: () => void }) {
  const key = String(verdict.verdict || "").toUpperCase();
  if (key === "RETAKE") {
    return (
      <div className="verdict WARN" role="status">
        <span className="tag warn">Perlu foto ulang</span>
        <p>{verdict.reasons?.length ? `Alasan: ${verdict.reasons.map(reasonText).join(", ")}.` : "Foto belum bisa dinilai."}</p>
        <button className="btn primary" onClick={onPhotoAgain}>Foto ulang</button>
      </div>
    );
  }
  const [label, tone] = VERDICT_LABEL[key] || ["Perlu ditinjau", "warn"];
  const noEvidence = !verdict.evidence?.length || verdict.gate === "needs_review";
  return (
    <div className={`verdict ${key}`} role="status">
      <span className={`tag ${tone}`}>{label}</span>
      {verdict.confidence != null && <span className="hint">{` · keyakinan ${(verdict.confidence * 100).toFixed(0)}%`}</span>}
      {verdict.evidence?.length ? <p>{verdict.evidence.join(" · ")}</p> : null}
      {noEvidence && <p className="hint"><span className="tag warn">Perlu verifikasi</span> Hasil ini perlu dicek petugas sebelum dipakai.</p>}
      <p className="hint">{`Hasil AI hanya saran. Model ${verdict.model || "-"} · versi ${verdict.prompt_version || "-"}.`}</p>
    </div>
  );
}
type PasskeyState = "idle" | "busy" | "ok" | "failed" | "unsupported";

export default function App() {
  const [tab, setTab] = useState<Tab>(tabDariUrl);
  const [lock, setLock] = useState(false);
  const [pin, setPin] = useState("");
  const [locked, setLocked] = useState(true);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [kuartal, setKuartal] = useState("Q4");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [recordId, setRecordId] = useState<string | null>(null);
  // Antrean foto outbox (untuk OfflinePill yang bisa diklik retry).
  const [fotoPending, setFotoPending] = useState(0);
  const fotoRetry = useRef<() => void>(() => {});
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [queueCount, setQueueCount] = useState(0);
  const [apiStatus, setApiStatus] = useState("");
  // AT-04: konfirmasi suara 2 kalimat setelah voice note tersimpan.
  const [confirmText, setConfirmText] = useState("");
  const [confirmAudio, setConfirmAudio] = useState<string | null>(null);
  const [confirmPesan, setConfirmPesan] = useState("");
  const [suhu, setSuhu] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [photoErr, setPhotoErr] = useState("");
  const [photoWarn, setPhotoWarn] = useState<string[]>([]);
  // Pola DeliveryPicker owner: foto dikaitkan ke batch agar qc_records terkait
  // → triase per-batch terisi. Batch WAJIB (ADR-0006): bukti tanpa batch
  // tidak bisa diaudit; tombol lanjut/kirim terkunci sampai batch dipilih.
  const [uploadBatchId, setUploadBatchId] = useState("");
  const [batchOpts, setBatchOpts] = useState<Array<{ batch_id: string; school_id?: string; tanggal?: string; status?: string }>>([]);
  const [batchLoading, setBatchLoading] = useState(false);
  // Wizard unggah 2 langkah (revisi 2026-12-04, pola flow-forms):
  // Langkah 1 = perkiraan sisa (anti-bias, sebelum AI menilai);
  // Langkah 2 = foto & kirim. Foto boleh dipilih duluan — yang dikunci
  // hanya tombol kirim (syarat: batch + estimasi tersimpan + foto).
  const [step, setStep] = useState<1 | 2>(1);
  const [estimasiOk, setEstimasiOk] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const bisaLanjut = uploadBatchId !== "" && estimasiOk;
  const bisaKirim = uploadBatchId !== "" && estimasiOk && file !== null;
  const adaProgres = estimasiOk || file !== null || note.trim() !== "" || suhu.trim() !== "" || audioBlob !== null;

  function resetWizard() {
    setStep(1);
    setEstimasiOk(false);
    setFile(null);
    setPreview(null);
    setVerdict(null);
    setNote("");
    setSuhu("");
    setAudioBlob(null);
    setConfirmText("");
    setPhotoErr("");
    setPhotoWarn([]);
    clearDraft("mealqc.dapur.draft");
  }

  function tekanTutup() {
    if (adaProgres) { setConfirmReset(true); return; }
    resetWizard();
  }

  const [apd, setApd] = useState({ kepala: false, mask: false, ceram: false });
  const [labsOn, setLabsOn] = useState(false);
  const [labs3d, setLabs3d] = useState(false);
  const [labsClip, setLabsClip] = useState<Blob[]>([]);
  const cupBadges = [{ name: "Biasa masak", unlocked: true, tier: "bronze" as const, sim: true }, { name: "Jaga suhu", unlocked: false, tier: "silver" as const, sim: true }, { name: "Sisa <20%", unlocked: false, tier: "gold" as const, sim: true }];
  const cupBoard = [{ name: "Dapur 02", score: 340, sim: true }, { name: "Dapur 01", score: 310, sim: true }];
  const [timelapse, setTimelapse] = useState<{ count: number; at: string } | null>(null);

  const [notaFile, setNotaFile] = useState<File | null>(null);
  const [notaPreview, setNotaPreview] = useState<string | null>(null);
  const [notaResult, setNotaResult] = useState<{ basis?: string; total_rp?: number; note?: string; rows?: unknown[] } | null>(null);
  const [notaSending, setNotaSending] = useState(false);

  const [policy, setPolicy] = useState<{ policy_version?: string; min_interval_s?: number } | null>(null);
  const [frames, setFrames] = useState<Array<{ id: string; camera_id?: string; rung?: number; bytes?: number; captured_at?: string }>>([]);
  // Gap wiring per persona (dapur): video, kamera, coldchain, zona, akg, lokasi.
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoOut, setVideoOut] = useState("");
  const [videoId, setVideoId] = useState("");
  const [recState, setRecState] = useState<"idle" | "rec" | "siap">("idle");
  const [recBlob, setRecBlob] = useState<Blob | null>(null);
  const [recErr, setRecErr] = useState<string | null>(null);
  const recRef = useState<{ rec: MediaRecorder | null; chunks: Blob[]; stream: MediaStream | null }>({ rec: null, chunks: [], stream: null })[0];
  const [camList, setCamList] = useState<Array<Record<string, unknown>>>([]);
  const [camForm, setCamForm] = useState({ id: "", zona: "" });
  const [camAlertOut, setCamAlertOut] = useState("");
  const [liveAlerts, setLiveAlerts] = useState<Array<Record<string, unknown>>>([]);
  const [coldForm, setColdForm] = useState({ batch_id: "", suhu_c: "", ts: "" });
  const [coldMsg, setColdMsg] = useState("");
  const [zonesOut, setZonesOut] = useState("");
  const [akgOut, setAkgOut] = useState("");
  const [locOut, setLocOut] = useState("");
  // Data terstruktur (bukan JSON string): zona/AKG/lokasi dirender sebagai kartu.
  const [zonesData, setZonesData] = useState<ZonesResp | null>(null);
  const [akgData, setAkgData] = useState<AkgResp | null>(null);
  const [locData, setLocData] = useState<LocResp | null>(null);

  async function doVideo() {
    if (!videoFile) { setVideoOut("Pilih klip dulu."); return; }
    const { result, error } = await uploadVideo(videoFile, "SPPG-01");
    if (error) { setVideoOut(pesanError1(error)); return; }
    const id = String((result as { video_id?: string; id?: string })?.video_id ?? (result as { id?: string })?.id ?? "");
    if (!id) { setVideoOut("Klip gagal diunggah. Coba lagi."); return; }
    setVideoId(id);
    setVideoOut(`Klip terkirim: ${id}`);
  }
  async function doVideoResult() {
    const { result, error } = await getVideoResult(videoId);
    if (error) { setVideoOut(pesanError1(error)); return; }
    setVideoOut(JSON.stringify(result).slice(0, 400));
  }
  async function doVideoDigest() {
    if (!videoId) { setVideoOut("Isi Video ID dulu."); return; }
    const { result, error } = await getVideoDigest(videoId);
    if (error) { setVideoOut(pesanError1(error)); return; }
    const r = result as { video_id?: string; durasi_s?: number; status?: string; temuan?: string[]; n_hasil?: number };
    setVideoOut(`Digest ${r.video_id}: ${r.durasi_s ?? "-"} dtk · ${r.status ?? "-"} · ${r.n_hasil ?? 0} hasil${(r.temuan ?? []).length ? ` · ${(r.temuan ?? []).join(" | ").slice(0, 200)}` : ""}`);
  }
  async function doPlate() {
    if (!videoFile) { setVideoOut("Pilih foto piring dulu (file klip)."); return; }
    const { result, error } = await classifyPlate(videoFile);
    if (error) { setVideoOut(pesanError1(error)); return; }
    const r = result as { kelas?: string; q_estimate?: Record<string, number>; basis?: string; n_deteksi?: number };
    // visualTasks: label Q dari rasio sisa (kontrak plateClassOf).
    const q4 = Number(r.q_estimate?.Q4 ?? 0);
    const label = plateClassOf(r.n_deteksi ?? 1, q4);
    // mealWaste: konteks forecast mingguan (mock ID, bukan angka nyata).
    const ctx = ringkasForecast(mockForecast);
    // processor: digest 1 baris untuk log dapur.
    const an = createAnalytics();
    updateAnalytics([{ object: r.kelas ?? "piring", track_id: null, confidence: 1, bbox: { x1: 0, y1: 0, x2: 0, y2: 0 }, alert: null }], an);
    setVideoOut(`Piring: ${r.kelas} (${label}) · Q ${JSON.stringify(r.q_estimate)} · ${r.basis ?? ""} · ${digestLine(an)} · ctx forecast ${ctx}%`);
  }
  async function doRecStart() {
    setRecErr(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      const r = new MediaRecorder(s, { mimeType: "video/webm" });
      recRef.chunks = []; recRef.stream = s; recRef.rec = r;
      r.ondataavailable = (e) => { if (e.data.size) recRef.chunks.push(e.data); };
      r.onstop = () => {
        const b = new Blob(recRef.chunks, { type: "video/webm" });
        setRecBlob(b); setRecState("siap");
        s.getTracks().forEach((t) => t.stop());
      };
      r.start(); setRecState("rec");
    } catch { setRecErr("Kamera tidak bisa dibuka. Cek izin browser."); }
  }
  function doRecStop() { recRef.rec?.stop(); }
  async function doRecUpload() {
    if (!recBlob) return;
    const f = new File([recBlob], "rekam-dapur.webm", { type: "video/webm" });
    const { result, error } = await uploadVideo(f, "SPPG-01");
    if (error) { setVideoOut(pesanError1(error)); return; }
    const id = String((result as { video_id?: string; id?: string })?.video_id ?? (result as { id?: string })?.id ?? "");
    if (!id) { setVideoOut("Klip gagal diunggah. Coba lagi."); return; }
    setVideoId(id); setRecState("idle"); setRecBlob(null);
    setVideoOut(`Klip terkirim: ${id}`);
  }
  async function doListCams() {
    const { result, error } = await listCameras();
    if (error) { setCamAlertOut(pesanError1(error)); return; }
    setCamList((result as { items?: Array<Record<string, unknown>> })?.items ?? []);
  }
  async function doCreateCam() {
    const id = camForm.id.trim();
    if (!id) { setCamAlertOut("Isi ID kamera dulu."); return; }
    const { error } = await createCamera({ id, dapur_id: "SPPG-01", name: id, zone: camForm.zona || "zona-a", enabled: true });
    if (error) { setCamAlertOut(pesanError1(error)); return; }
    setCamAlertOut("Kamera tercatat."); void doListCams();
  }
  // ID kamera: field bila diisi, kalau tidak kamera pertama yang benar-benar terdaftar.
  // Jangan menebak "cctv1" — ID hantu itu yang membuat alert selalu 404.
  function cameraId(): string {
    const typed = camForm.id.trim();
    if (typed) return typed;
    return String((camList[0]?.id ?? camList[0]?.camera_id ?? "") as string);
  }
  async function doCamAlerts() {
    const id = cameraId();
    if (!id) { setCamAlertOut("Belum ada kamera terdaftar. Tambah kamera dulu."); return; }
    const { result, error } = await listCameraAlerts(id);
    if (error) { setCamAlertOut(pesanError1(error)); return; }
    const items = (result as { items?: unknown[] })?.items ?? [];
    setCamAlertOut(items.length ? `${items.length} alert untuk kamera ${id}.` : `Belum ada alert untuk kamera ${id}.`);
  }
  async function doIngestAlert() {
    const id = cameraId();
    if (!id) { setCamAlertOut("Belum ada kamera terdaftar. Tambah kamera dulu."); return; }
    const { error } = await ingestCameraAlert(id, { zone: camForm.zona || "zona-a", class_: "person", confidence: 0.9 });
    if (error) { setCamAlertOut(pesanError1(error)); return; }
    setCamAlertOut("Alert kamera tercatat.");
  }
  async function doLiveAlerts() {
    const { result, error } = await listLiveAlerts();
    if (error) { setCamAlertOut(pesanError1(error)); return; }
    setLiveAlerts((result as { items?: Array<Record<string, unknown>> })?.items ?? []);
  }
  async function doCold() {
    if (!coldForm.batch_id.trim()) { setColdMsg("Batch belum dipilih. Isi atau pilih batch dulu."); return; }
    if (coldForm.suhu_c.trim() === "" || Number.isNaN(Number(coldForm.suhu_c))) { setColdMsg("Suhu belum diisi dengan angka."); return; }
    // datetime-local tanpa zona = waktu lokal dapur; server menyimpan string apa adanya.
    const ts = coldForm.ts ? new Date(coldForm.ts).toISOString() : new Date().toISOString();
    const { error } = await sendColdchain({ batch_id: coldForm.batch_id.trim(), suhu_c: Number(coldForm.suhu_c), ts });
    if (error) { setColdMsg(pesanError1(error)); return; }
    setColdMsg("Suhu tercatat (masukan manual).");
  }
  async function doZones() {
    const { result, error } = await listZones(recordId ?? undefined);
    if (error) { setZonesOut(pesanError1(error)); setZonesData(null); return; }
    setZonesOut("");
    setZonesData(result as ZonesResp);
  }
  async function doAkg() {
    const { result, error } = await listAkg();
    if (error) { setAkgOut(pesanError1(error)); setAkgData(null); return; }
    setAkgOut("");
    setAkgData(result as AkgResp);
  }
  async function doLocs() {
    // Backend hanya mengenal `sppg|school` (api.py list_locations), bukan `sekolah`.
    const { result, error } = await listLocations("school");
    if (error) { setLocOut(pesanError1(error)); setLocData(null); return; }
    setLocOut("");
    setLocData(result as LocResp);
  }

  // Siaran live persisten (hook di level App): pindah tab tidak memutus stream.
  // ID dipilih di dialog siaran (tab Pantau), bukan dari form tab Kamera.
  const [siaranId, setSiaranId] = useState("cctv");
  const live = useLiveBroadcast(siaranId);

  const [passkeyState, setPasskeyState] = useState<PasskeyState>("idle");
  const [batches, setBatches] = useState<Batch[]>([]);
  // P0: idem stabil per intent (useRef) — klik kedua mengembalikan 200 idempotent, bukan 2 upload baru
  const idemRef = useRef<string | null>(null);

  // packages/networking — badge offline (bukan flag baru)
  const { online } = useConnectivity("/v1/health");

  // packages/audio — hook recorder (flag voice_note, lazy di consumer)
  const recorder = useReactMediaRecorder({
    audio: { echoCancellation: true },
    onStop: (_url, blob) => setAudioBlob(blob),
  });
  const voiceState = recorder.status === "recording" ? "rec" : recorder.status === "stopped" ? "done" : "idle";

  // P1: restore draft (kuartal/note) dari localStorage bila ada — progres tidak hilang diam-diam
  useEffect(() => {
    const draft = loadDraft<{ kuartal?: string; note?: string }>("mealqc.dapur.draft");
    if (draft?.kuartal) setKuartal(draft.kuartal);
    if (draft?.note) setNote(draft.note);
    touchSession();
  }, []);

  // History: tiap pindah tab jadi entri baru, jadi tombol back kembali ke tab sebelumnya
  // (dulu replaceState → back keluar dari aplikasi). Entri pertama tidak didorong.
  const tabPertama = useRef(true);
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    if (tabPertama.current) { tabPertama.current = false; window.history.replaceState(null, "", url.toString()); return; }
    window.history.pushState({ tab }, "", url.toString());
  }, [tab]);
  useEffect(() => {
    const onPop = () => setTab(tabDariUrl());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Draft persistence: simpan setiap perubahan kuartal/note ke localStorage (progres live)
  useEffect(() => {
    saveDraft("mealqc.dapur.draft", { kuartal, note });
  }, [kuartal, note]);

  // Session TTL 10 menit (P4): visibilitychange → refresh queue; expired → locked
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) return;
      if (isSessionExpired()) {
        setLocked(true);
        setApiStatus("Sesi berakhir supaya aman. Masuk dengan PIN lagi.");
        return;
      }
      listPending().then((rows) => setQueueCount(rows.length)).catch(() => {});
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    if (tab !== "live") return;
    const key = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token";
    fetch("/v1/qc/live/policy", { headers: { "X-Api-Key": key } })
      .then((r) => (r.ok ? r.json() : null)).then((j) => j && setPolicy(j)).catch(() => {});
    fetch("/v1/qc/live/frames", { headers: { "X-Api-Key": key } })
      .then((r) => (r.ok ? r.json() : null)).then((j) => j && setFrames(Array.isArray(j.items) ? j.items : [])).catch(() => {});
  }, [tab]);

  async function tryPasskey() {
    if (!navigator.credentials?.get) {
      setPasskeyState("unsupported");
      setApiStatus("Perangkat ini belum mendukung kunci wajah/jari. Pakai PIN dapur.");
      return;
    }
    try {
      setPasskeyState("busy");
      const cred = await navigator.credentials.get({ publicKey: { challenge: new Uint8Array(32), rpId: location.hostname } });
      if (cred) { setLocked(false); setPasskeyState("ok"); }
      else { setPasskeyState("idle"); setApiStatus("Dibatalkan. Coba lagi atau pakai PIN."); }
    } catch (e) {
      setPasskeyState("failed");
      setApiStatus("Kunci wajah/jari gagal. Pakai PIN dapur.");
    }
  }

  function tryPin() {
    const pinParsed = PinSchema.safeParse(pin);
    if (pinParsed.success) { setLocked(false); setApiStatus(""); }
    else setApiStatus("PIN 4 angka. Coba lagi, tidak akan terkunci.");
  }

  function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setVerdict(null);
    setPhotoErr("");
    setPhotoWarn([]);
    // Validasi klien (advisory): backend m1.precheck tetap otoritas ambang (AGENTS.md §3A).
    const buf = f.arrayBuffer().then((b) => new Uint8Array(b)).catch(() => null);
    void buf.then((bytes) => {
      if (!bytes) return;
      try { inspectImage(bytes, f.type); } catch (err) { setPhotoErr((err as Error).message); return; }
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 480 / img.width);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        const ctx = c.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        try {
          const q = assessCapture(w, h, data as Uint8ClampedArray);
          setPhotoWarn(q.warnings);
        } catch { /* abaikan — backend yang memutuskan */ }
        URL.revokeObjectURL(url);
      };
      img.src = url;
    });
  }

  function onNota(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setNotaFile(f);
    setNotaPreview(URL.createObjectURL(f));
    setNotaResult(null);
  }

  // Daftar batch untuk pemilih kiriman (pola DeliveryPicker owner, tanpa search/sort:
  // layar kecil — dropdown + tanggal cukup; batch sedikit per dapur).
  async function loadBatchOpts() {
    setBatchLoading(true);
    try {
      const { result, error } = await import("./api").then((m) => m.listBatches()) as {
        result?: { items?: Array<{ batch_id: string; school_id?: string; tanggal?: string; status?: string }> }; error?: string;
      };
      if (!error && result?.items) setBatchOpts(result.items.slice(0, 60));
    } catch { /* abaikan: dropdown kosong, dialog tambah batch memberi jalan keluar */ }
    finally { setBatchLoading(false); }
  }
  useEffect(() => { if (tab === "unggah") void loadBatchOpts(); }, [tab]);

  // Dialog "Kiriman baru": kru buat batch langsung tanpa lewat owner.
  // SPPG tetap "SPPG-01" (satu dapur), tanggal default minimal H+7.
  const [batchDialog, setBatchDialog] = useState(false);
  const [batchSchool, setBatchSchool] = useState("");
  const [schoolOpts, setSchoolOpts] = useState<string[]>([]);
  // Minimal minggu depan: kiriman dibuat untuk jadwal masak ke depan, bukan hari ini.
  const batchMinDate = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  })();
  const [batchTanggal, setBatchTanggal] = useState(batchMinDate);
  const [batchPorsi, setBatchPorsi] = useState("100");
  const [batchSaving, setBatchSaving] = useState(false);
  const [batchErr, setBatchErr] = useState("");

  async function simpanBatchBaru() {
    const school = batchSchool.trim().toUpperCase();
    const porsi = Number(batchPorsi);
    if (!school) { setBatchErr("Pilih sekolah dulu."); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(batchTanggal)) { setBatchErr("Tanggal harus format YYYY-MM-DD."); return; }
    if (batchTanggal < batchMinDate) { setBatchErr(`Tanggal minimal ${batchMinDate} (minggu depan).`); return; }
    if (!Number.isInteger(porsi) || porsi < 1 || porsi > 5000) { setBatchErr("Porsi 1–5000."); return; }
    setBatchSaving(true);
    setBatchErr("");
    try {
      const { result, error } = await createBatch(school, batchTanggal, porsi);
      if (error || !result?.batch_id) { setBatchErr(error || "Gagal membuat kiriman."); return; }
      setBatchDialog(false);
      setBatchSchool("");
      await loadBatchOpts();
      setUploadBatchId(result.batch_id);
      setApiStatus("Kiriman baru tercatat dan langsung terpilih.");
    } finally {
      setBatchSaving(false);
    }
  }

  // Daftar sekolah untuk dropdown kiriman baru: gabungan lokasi terdaftar +
  // sekolah yang pernah punya batch (DB lokal bisa kosong salah satunya).
  async function loadSchoolOpts() {
    const found = new Set<string>();
    try {
      const loc = await listLocations("school") as { result?: { items?: Array<{ id?: string }> } };
      for (const it of loc.result?.items ?? []) {
        if (it.id) found.add(String(it.id).toUpperCase());
      }
    } catch { /* abaikan */ }
    for (const b of batchOpts) {
      if (b.school_id) found.add(String(b.school_id).toUpperCase());
    }
    setSchoolOpts([...found].sort());
  }

  async function submit() {
    if (!file) { setPhotoErr("Foto ompreng belum ada. Ambil foto dulu, ini bukti utama."); setReviewOpen(false); return; }
    setReviewOpen(false);
    const idem = stableIdem(idemRef);
    // P0: guardedSubmit — klik kedua saat sending diabaikan (aria-live), idem stabil per intent
    return guardedSubmit(sending, setSending, async () => {
      try {
        const { result, error, offline } = await uploadPhoto(file, { idempotencyKey: idem, batchId: uploadBatchId || undefined }) as { result?: unknown; error?: string; offline?: boolean };
        if (offline) {
          // PR #11: tidak tersambung = simpan di antrean, bukan "gagal".
          await enqueue({ type: "photo", idem, kuartal, note, suhu }).catch(() => {});
          setQueueCount((c) => c + 1);
          setApiStatus("Tidak tersambung. Bukti disimpan di HP dan dikirim saat sinyal kembali.");
          return;
        }
        if (error && /^vision_gagal/.test(error)) {
          // Penilaian AI belum aktif (gateway belum dikonfigurasi) BUKAN sinyal jelek.
          // Bukti tetap disimpan supaya tidak hilang; kru diberi tahu sebab sebenarnya.
          await enqueue({ type: "photo", idem, kuartal, note, suhu }).catch(() => {});
          setQueueCount((c) => c + 1);
          setApiStatus("Bukti tersimpan. Penilaian foto belum tersedia, admin perlu menyalakan layanan AI.");
          return;
        }
        if (error) throw new Error(error);
        const verdictParsed = VerdictSchema.safeParse(result);
        if (!verdictParsed.success) throw new Error("hasil penilaian tidak terbaca");
        setVerdict(verdictParsed.data);
        if ((result as { id?: string })?.id) setRecordId((result as { id: string }).id);
        setApiStatus("Bukti terkirim ke owner.");
        await enqueue({ type: "photo", idem, verdict: verdictParsed.data.verdict, kuartal, note, suhu }).catch(() => {});
        setQueueCount((c) => c + 1);
        clearDraft("mealqc.dapur.draft");
        resetIdem(idemRef);
        if (audioBlob) {
          // AT-04 Slice 2: voice -> STT -> log tersimpan -> TTS 2 kalimat -> tampil + putar.
          // Rekaman tidak dihapus sebelum server mengonfirmasi (konfirmasi = respons 201).
          const voiceIdem = `voice-${idem}`;
          const v = await uploadVoice(audioBlob, "SPPG-01", voiceIdem).catch(() => ({ error: "gagal" as const }));
          const logId = (v as { result?: { id?: string } }).result?.id;
          const tts = await requestTtsConfirm(logId || "").catch(() => null);
          if (tts) {
            setConfirmText(tts.teks_konfirmasi || "");
            setConfirmPesan(tts.pesan || "");
            if (tts.audio_base64) {
              const bin = atob(tts.audio_base64);
              const bytes = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
              const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
              setConfirmAudio(url);
              new Audio(url).play().catch(() => { /* autoplay diblokir: tombol putar besar menangani */ });
            }
          } else {
            setConfirmText("");
          }
        }
      } catch (e) {
        setApiStatus(`${pesanError1((e as Error).message)} Bukti tetap di antrean dan bisa dikirim ulang.`);
        await enqueue({ type: "photo", idem, error: (e as Error).message, kuartal, suhu }).catch(() => {});
        setQueueCount((c) => c + 1);
        // idem tidak direset saat gagal persisten — retry dengan key sama mengembalikan 200 idempotent
      }
    }, () => setApiStatus("Sedang mengirim. Tunggu sebentar."));
  }

  async function submitNota() {
    if (!notaFile) { setApiStatus("Pilih foto nota dulu."); return; }
    setNotaSending(true);
    const idem = crypto.randomUUID?.() || `idem-${Date.now()}`;
    try {
      const { result, error, offline } = await uploadInvoice(notaFile, idem) as { result?: unknown; error?: string; offline?: boolean };
      if (offline) { await enqueue({ type: "invoice", idem }).catch(() => {}); setApiStatus("Tidak tersambung. Nota disimpan di HP."); return; }
      if (error) throw new Error(error);
      const parsed = result && typeof result === "object" ? (result as { basis?: string; total_rp?: number; note?: string; rows?: unknown[] }) : null;
      if (!parsed) throw new Error("nota tidak terbaca");
      setNotaResult(parsed);
      setApiStatus(parsed.rows?.length ? "Nota terkirim." : "Nota terkirim, tapi isinya belum terbaca. Cek manual.");
      await enqueue({ type: "invoice", idem, basis: parsed.basis }).catch(() => {});
    } catch (e) { setApiStatus(pesanError1((e as Error).message)); }
    finally { setNotaSending(false); }
  }

  async function captureTimelapse() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      const track = stream.getVideoTracks()[0];
      const framesArr: { at: string; w: number; h: number }[] = [];
      for (let i = 0; i < 5; i++) {
        const settings = track.getSettings();
        const W = settings.width || 640, H = settings.height || 480; const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const cx = cv.getContext("2d"); cx?.drawImage(track as unknown as CanvasImageSource, 0, 0, W, H); const bmp = await createImageBitmap(cv);
        framesArr.push({ at: new Date().toISOString(), w: bmp.width, h: bmp.height });
        await new Promise((r) => setTimeout(r, 800));
      }
      stream.getTracks().forEach((t) => t.stop());
      setTimelapse({ count: framesArr.length, at: new Date().toISOString() });
      setApiStatus(`${framesArr.length} foto berkala tercatat (hanya untuk pemantauan).`);
    } catch { setApiStatus("Kamera tidak tersedia. Ambil foto berkala secara manual."); }
  }

  if (locked) {
    return (
      <div className="phone hud-overlay grid min-h-dvh place-items-center">
        <div className="card w-full max-w-[420px] rounded-2xl p-6 text-center">
          <div className="statusbar"><Clock compact /><LangSwitch /></div>
          <strong className="text-[28px]">D2</strong>
          <h2 className="text-[22px]">Dapur 02</h2>
          <p className="hint">Sesi terkunci · jam WIB · <span className="tnum">{new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span></p>
          <button className="btn primary w-full" onClick={() => void tryPasskey()} disabled={passkeyState === "busy"}>
            {passkeyState === "busy" ? "Menunggu kunci perangkat…" : "Buka dengan wajah / sidik jari"}
          </button>
          <p className="hint mt-2">atau</p>
          <form
            onSubmit={(e) => { e.preventDefault(); tryPin(); }}
            className="mt-3"
          >
            <label htmlFor="pin-dapur" className="hint mb-1 block text-left">PIN dapur (4 angka)</label>
            <div className="flex gap-2">
              <input
                id="pin-dapur"
                name="pin"
                type="password"
                inputMode="numeric"
                autoComplete="current-password"
                maxLength={4}
                placeholder="••••"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="min-h-14 flex-1"
              />
              <button type="submit" className="btn">Pakai PIN</button>
            </div>
          </form>
          <p className="hint">Wajah/sidik jari diproses di perangkat ini saja. Tidak ada foto wajah yang dikirim ke server.</p>
          {apiStatus && <p className="hint" role="status">{apiStatus}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="phone">
      <div className="statusbar"><Clock compact /><LangSwitch /></div>
      <div className="app-head">
        <div><strong>Dapur 02</strong><br /><span className="hint">Sesi aktif</span></div>
        <span className="chip">{`Antrean ${queueCount}`}</span>
        <button className="btn" onClick={() => { setLocked(true); setPin(""); }}>Kunci layar</button>
      </div>
      <main className="phone-body" id="konten">
        {tab === "unggah" && (
          <Card aria-label="Wizard unggah bukti">
            <CardHeader>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <CardTitle>Langkah {step} dari 2 · {step === 1 ? "Perkiraan sisa" : "Foto & kirim"}</CardTitle>
                <CardDescription>
                  {step === 1
                    ? "Pilih kiriman, tebak sisa menurut Anda, simpan."
                    : "Ambil foto ompreng, lalu kirim bukti ke owner."}
                </CardDescription>
              </div>
              <Button type="button" variant="ghost" size="sm" aria-label="Tutup wizard, kembali ke awal" onClick={tekanTutup}>×</Button>
            </CardHeader>
            <CardContent>
              {step === 1 ? (
                <>
                  <label className="flex flex-col gap-1" htmlFor="d01-batch">
                    <span className="text-sm font-semibold">Kiriman (wajib)</span>
                    <Select
                      id="d01-batch"
                      value={uploadBatchId}
                      onChange={(e) => setUploadBatchId(e.target.value)}
                      aria-describedby="d01-batch-hint"
                    >
                      <option value="">{batchLoading ? "Memuat kiriman…" : "— pilih kiriman —"}</option>
                      {batchOpts.map((b) => (
                        <option key={b.batch_id} value={b.batch_id}>
                          {`${b.school_id ?? ""} · ${b.tanggal ?? ""} · ${b.batch_id.slice(-6)}`}
                        </option>
                      ))}
                    </Select>
                  </label>
                  <p className="hint" id="d01-batch-hint">Wajib: tanpa kiriman, bukti tidak masuk hitungan triase.</p>
                  <Button type="button" variant="outline" className="w-full" onClick={() => { setBatchErr(""); setBatchTanggal(batchMinDate); setBatchDialog(true); void loadSchoolOpts(); }}>
                    + Kiriman baru
                  </Button>
                  <QuarterStepper
                    statuses={Object.fromEntries(["Q1","Q2","Q3","Q4"].map((q) => [q, q === kuartal ? "active" : verdict && q === kuartal ? "done" : "pending"] as const)) as Record<Quarter, "done"|"active"|"pending">}
                    selected={kuartal as Quarter}
                    onSelect={(q) => setKuartal(q)}
                  />
                  <HumanEstimateInput
                    inspectionId={`d01-${kuartal}`}
                    quarter={kuartal}
                    batchId={uploadBatchId}
                    saved={estimasiOk}
                    onSaved={() => setEstimasiOk(true)}
                  />
                </>
              ) : (
                <>
                  {preview && <img src={preview} alt="Foto ompreng" className="w-full rounded-lg" />}
                  {/* dua input: kamera (capture) untuk "Foto ulang", galeri tanpa capture untuk "Ambil dari galeri" */}
                  <input id="photo-file" type="file" accept="image/*" capture="environment" hidden onChange={onPhoto} />
                  <input id="photo-gallery" type="file" accept="image/*" hidden onChange={onPhoto} />
                  {photoErr && <Alert variant="destructive"><AlertTitle>Gagal</AlertTitle><AlertDescription>{photoErr}</AlertDescription></Alert>}
                  {photoWarn.length > 0 && <Alert><AlertTitle>ⓘ Foto bisa diperbaiki</AlertTitle><AlertDescription>Tetap bisa dikirim. {photoWarn.join(" ")}</AlertDescription></Alert>}
                  <CameraCapture quarter={kuartal as Quarter} templateSrc="/ghost-wadah.webp" onBlob={(blob) => {
                    const file = new File([blob], `d01-${kuartal}.jpg`, { type: blob.type || "image/jpeg" });
                    setFile(file);
                    setPreview(URL.createObjectURL(file));
                    setVerdict(null);
                  }} onPickGallery={() => document.getElementById("photo-gallery")?.click()} />
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => (voiceState === "rec" ? recorder.stopRecording() : void recorder.startRecording())}
                    aria-pressed={voiceState === "rec"}
                  >
                    <span>{voiceState === "rec" ? "● Merekam… klik untuk berhenti" : voiceState === "done" ? "✓ Rekaman siap" : "Rekam pesan suara (opsional)"}</span>
                  </Button>
                  {voiceState === "rec" && <VoiceWaveform />}
                  {confirmText && (
                    <div className="verdict" role="status">
                      <strong>{confirmText}</strong>
                      <p className="hint">Konfirmasi suara: dengarkan, atau tekan putar bila otomatis diblokir.</p>
                      {confirmPesan && <p className="hint">{confirmPesan}</p>}
                      {confirmAudio && (
                        <audio controls src={confirmAudio} className="min-h-12 w-full">
                          Putar konfirmasi suara
                        </audio>
                      )}
                    </div>
                  )}
                  <label className="flex flex-col gap-1">
                    <span className="hint">Catatan (opsional)</span>
                    <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} aria-describedby="d01-note-hint" />
                    <p className="hint" id="d01-note-hint">Contoh: lauk asin, nasi sisa banyak.</p>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="hint">Suhu °C (opsional)</span>
                    <Input inputMode="decimal" value={suhu} onChange={(e) => setSuhu(e.target.value.replace(/[^0-9.,-]/g, ""))} placeholder="48" />
                  </label>
                  {verdict && <LegacyVerdictCard verdict={verdict} onPhotoAgain={() => document.getElementById("photo-file")?.click()} />}
                  <AiTriageCard triage={verdict ? { category: String((verdict as unknown as { verdict?: string }).verdict || "Q4"), confidence: Number((verdict as unknown as { confidence?: number }).confidence || 0), evidence: Array.isArray((verdict as unknown as { evidence?: unknown }).evidence) ? ((verdict as unknown as { evidence: string[] }).evidence) : [] } : null} />
                  {apiStatus && <p className="hint" role="status">{apiStatus}</p>}
                  <p className="hint">Foto bukan bukti gizi, keracunan, atau kecurangan.</p>
                  <D01OutboxSection quarter={kuartal as Quarter} file={file} recordId={recordId} batchId={uploadBatchId} onRecordId={setRecordId} onPending={(n, retry) => { setFotoPending(n); fotoRetry.current = retry; }} />
                  <OfflinePill online={online} pendingCount={queueCount + fotoPending} onRetry={() => fotoRetry.current()} />
                </>
              )}
            </CardContent>
            <CardFooter className="justify-between">
              {step === 2 ? (
                <Button type="button" variant="outline" onClick={() => setStep(1)}>← Kembali</Button>
              ) : <span />}
              {step === 1 ? (
                <div className="flex flex-col items-end gap-1">
                  <Button type="button" disabled={!bisaLanjut || sending} onClick={() => setStep(2)}>Lanjut ke foto</Button>
                  {!bisaLanjut && <span className="hint">{uploadBatchId === "" ? "Pilih kiriman dulu." : "Simpan perkiraan dulu."}</span>}
                </div>
              ) : (
                <div className="flex flex-col items-end gap-1">
                  <Button
                    type="button"
                    disabled={!bisaKirim || sending}
                    onClick={() => {
                      if (!file) { setPhotoErr("Foto ompreng belum ada. Ambil foto dulu, ini bukti utama."); return; }
                      setReviewOpen(true);
                    }}
                  >{sending ? "Mengirim…" : "Kirim bukti"}</Button>
                  {!bisaKirim && <span className="hint">{!file ? "Ambil foto dulu." : "Lengkapi langkah 1 dulu."}</span>}
                </div>
              )}
            </CardFooter>
          </Card>
        )}
        {tab === "unggah" && (
          <p className="hint">
            {batchLoading ? (
              "Memuat kiriman…"
            ) : uploadBatchId ? (
              <>Kiriman: <strong>{batchOpts.find((b) => b.batch_id === uploadBatchId)?.school_id ?? ""} · {batchOpts.find((b) => b.batch_id === uploadBatchId)?.tanggal ?? ""}</strong></>
            ) : batchOpts.length > 0 ? (
              <>Pilih kiriman di Langkah 1 — {batchOpts.length} kiriman tersedia.</>
            ) : (
              <>Belum ada kiriman. Buat dulu lewat owner atau API.</>
            )}
          </p>
        )}
        {tab === "unggah" && reviewOpen && (
          <Dialog open={reviewOpen} onClose={() => setReviewOpen(false)} label="Kirim bukti ke owner?">
            <DialogTitle>Kirim bukti ke owner?</DialogTitle>
            <DialogDescription>Kiriman {batchOpts.find((b) => b.batch_id === uploadBatchId)?.school_id ?? ""} · kuartal {kuartal}. Foto dinilai AI setelah terkirim.</DialogDescription>
            <dl className="facts">
              <div><dt>Foto</dt><dd>{file ? "Ada" : "Belum ada"}</dd></div>
              <div><dt>Kuartal sisa terbanyak</dt><dd>{kuartal}</dd></div>
              <div><dt>Suara</dt><dd>{audioBlob ? "Ada" : "Tidak ada"}</dd></div>
              <div><dt>Catatan</dt><dd>{note.trim() || "Tidak ada"}</dd></div>
              <div><dt>Suhu makanan</dt><dd>{suhu ? `${suhu} °C` : "Tidak dicatat"}</dd></div>
            </dl>
            <DialogActions>
              <Button variant="outline" onClick={() => setReviewOpen(false)}>Periksa lagi</Button>
              <Button onClick={() => void submit()} disabled={sending}>Kirim sekarang</Button>
            </DialogActions>
          </Dialog>
        )}
        {tab === "unggah" && confirmReset && (
          <Dialog open={confirmReset} onClose={() => setConfirmReset(false)} label="Buang progres?">
            <DialogTitle>Buang progres dan mulai dari awal?</DialogTitle>
            <DialogDescription>Perkiraan tersimpan, foto, catatan, dan suhu akan dihapus dari layar ini. Data yang sudah terkirim ke owner tidak ikut terhapus.</DialogDescription>
            <DialogActions>
              <Button variant="outline" onClick={() => setConfirmReset(false)}>Lanjutkan</Button>
              <Button variant="default" onClick={() => { setConfirmReset(false); resetWizard(); }}>Ya, mulai dari awal</Button>
            </DialogActions>
          </Dialog>
        )}
        {tab === "unggah" && batchDialog && (
          <Dialog open={batchDialog} onClose={() => setBatchDialog(false)} label="Kiriman baru">
            <DialogTitle>Kiriman baru</DialogTitle>
            <DialogDescription>Dapur SPPG-01. Batch langsung terpilih setelah tersimpan.</DialogDescription>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-semibold">Sekolah</span>
              <Select value={batchSchool} onChange={(e) => setBatchSchool(e.target.value)} aria-label="Sekolah">
                <option value="">— pilih sekolah —</option>
                {schoolOpts.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
            </label>
            {schoolOpts.length === 0 && <p className="hint">Belum ada sekolah terdaftar. Daftarkan lewat owner dulu, atau ketik manual di bawah.</p>}
            {schoolOpts.length === 0 && (
              <label className="flex flex-col gap-1">
                <span className="text-sm font-semibold">Kode sekolah manual</span>
                <Input value={batchSchool} onChange={(e) => setBatchSchool(e.target.value.toUpperCase())} placeholder="SDN 05" maxLength={64} />
              </label>
            )}
            <label className="flex flex-col gap-1">
              <span className="text-sm font-semibold">Tanggal (minimal minggu depan)</span>
              <Input type="date" value={batchTanggal} min={batchMinDate} onChange={(e) => setBatchTanggal(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-semibold">Porsi</span>
              <Input inputMode="numeric" value={batchPorsi} onChange={(e) => setBatchPorsi(e.target.value.replace(/[^0-9]/g, ""))} placeholder="100" />
            </label>
            {batchErr && <p className="hint" role="alert">{batchErr}</p>}
            <DialogActions>
              <Button variant="outline" onClick={() => setBatchDialog(false)}>Batal</Button>
              <Button onClick={() => void simpanBatchBaru()} disabled={batchSaving}>{batchSaving ? "Menyimpan…" : "Simpan kiriman"}</Button>
            </DialogActions>
          </Dialog>
        )}
        {tab === "tanya" && (
          <>
            <h1>Tanya SOP dapur</h1>
            <p className="hint">Jawaban disertai sumber, atau jujur bila tidak ada dokumen yang cocok.</p>
            <SoraChat apiKey={(import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token"} sppgId="SPPG-01" />
          </>
        )}
        {tab === "lacak" && (
          <>
            <h1>Lacak batch</h1>
            <BatchConfirm batchId={uploadBatchId || recordId || ""} onTrack={() => setTab("live")} />
            <BatchTimeline steps={[{ t: "06.30", label: "Dimasak", actor: "Dapur" }, { t: "08.50", label: "Dikirim", actor: "Sopir" }, { t: "09.12", label: "Diterima", actor: "Sekolah" }, { t: "09.15", label: "Dinilai", actor: "Dapur" }]} />
          </>
        )}
        {tab === "apd" && (
          <>
            <h1>APD & foto berkala</h1>
            <p className="hint">Penutup kepala, dan foto berkala sebelum serta sesudah masak. Untuk pelatihan, bukan untuk menghukum.</p>
            {(Object.entries(apd) as [string, boolean][]).map(([k, v]) => (
              <label key={k} className="block border-b border-[var(--border)] p-3">
                <input type="checkbox" checked={v} onChange={(e) => setApd({ ...apd, [k]: e.target.checked })} /> {k === "kepala" ? "Penutup kepala" : k === "mask" ? "Masker" : "Kebersihan tangan"}
              </label>
            ))}
            <p className="mt-4"><button className="btn primary" onClick={() => void captureTimelapse()}>Ambil 5 foto berkala</button></p>
            {timelapse && <p className="hint">{`${timelapse.count} foto berkala · ${new Date(timelapse.at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`}</p>}
            {apiStatus && <p className="hint" role="status">{apiStatus}</p>}
          </>
        )}
        {tab === "labs" && (
          <>
            <h1>Labs — simulasi</h1>
            <p className="hint">Eksperimen berlabel simulasi, bukan vonis. Lazy-load: tidak dimuat sebelum dibuka.</p>
            <button className="btn" onClick={() => setLabsOn((v) => !v)}>{labsOn ? "Sembunyikan Labs" : "Tampilkan Labs"}</button>
            {labsOn && (
              <div className="card">
                <p className="hint"><strong>F39 dapur 3D — geometri fiktif 6 zona</strong> (lazy, 0 byte sebelum dibuka)</p>
                <button className="btn" onClick={() => void mountKitchen3d(document.body)}>Buka dapur 3D</button>
                <button className="btn" onClick={() => setLabs3d((v) => !v)}>{labs3d ? "Tutup.dispose()" : "Render zona (fiktif)"}</button>
                <div className="hint">{labs3d ? "zona: terima/simpan/prep/masak/plating/kirim — tone [OK]/[WARN]/[ALERT] · klik tidak menangkap drag orbit" : "3D tidak dimuat (0 byte)."}</div>
              </div>
            )}
            {labsOn && (
              <div className="card">
                <p className="hint"><strong>F42 klip insiden — rekam 30 dtk ke antrean lokal</strong> (tanpa analisis)</p>
                <button className="btn" onClick={async () => {
                  try {
                    const s = await navigator.mediaDevices.getUserMedia({ video: true });
                    const r = new MediaRecorder(s, { mimeType: "video/webm" });
                    const chunks: BlobPart[] = [];
                    r.ondataavailable = (e) => chunks.push(e.data);
                    r.onstop = () => { const b = new Blob(chunks, { type: "video/webm" }); setLabsClip((c) => [...c, b]); s.getTracks().forEach((t) => t.stop()); };
                    r.start(100);
                    setTimeout(() => r.stop(), 3000);
                  } catch { setApiStatus("Kamera tidak tersedia."); }
                }}>Rekam klip 3 dtk (Labs)</button>
                <p className="hint">{labsClip.length} klip di antrean lokal · MAX_CLIP_MS 30000</p>
              </div>
            )}
            {labsOn && <LabsKitchenCup badges={cupBadges} board={cupBoard} />}
            {labsOn && <CctvTileReal />}
            {labsOn && (
              <div className="card">
                <p className="hint"><strong>F42 klip insiden — rekam + upload + VLM advisory</strong> (bukan vonis)</p>
                <button className="btn" onClick={async () => {
                  try {
                    const s = await navigator.mediaDevices.getUserMedia({ video: true });
                    const r = new MediaRecorder(s, { mimeType: "video/webm" });
                    const chunks: BlobPart[] = [];
                    r.ondataavailable = (e) => chunks.push(e.data);
                    r.onstop = () => {
                      const b = new Blob(chunks, { type: "video/webm" });
                      setLabsClip((c) => [...c, b]);
                      s.getTracks().forEach((t) => t.stop());
                      // upload nyata ke POST /v1/qc/photos (mode qc) -> verdict advisory
                      const fd = new FormData();
                      fd.append("file", b, `clip-${Date.now()}.webm`);
                      fd.append("mode", "qc");
                      fetch("/v1/qc/photos", { method: "POST", headers: { "X-Api-Key": (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token" }, body: fd })
                        .then((res) => res.json()).then((j) => setApiStatus(`Klip terkirim: ${String(j.verdict || j.detail || "ok")}`)).catch(() => setApiStatus("Klip gagal terkirim."));
                    };
                    r.start(100);
                    setTimeout(() => r.stop(), 3000);
                  } catch { setApiStatus("Kamera tidak tersedia."); }
                }}>Rekam klip 3 dtk → upload VLM</button>
                <p className="hint">{labsClip.length} klip di antrean lokal · MAX_CLIP_MS 30000</p>
              </div>
            )}
          </>
        )}
        {tab === "nota" && (
          <>
            <h1>Nota supplier</h1>
            <p className="hint">Foto nota dibaca jadi daftar bahan. Total belum final sampai dicek petugas.</p>
            <button
              className="shot"
              onClick={() => {
                const el = document.getElementById("nota-file") as HTMLInputElement | null;
                el?.click();
              }}
            >
              {notaPreview ? <img src={notaPreview} alt="Foto nota" /> : <><strong>Foto nota</strong><br /><span className="hint">Ketuk untuk memotret nota</span></>}
            </button>
            <input id="nota-file" type="file" accept="image/*" capture="environment" hidden onChange={onNota} />
            {notaResult && (
              <div className="verdict WARN">
                {notaResult.rows?.length ? <strong>{`Total perkiraan Rp${notaResult.total_rp?.toLocaleString("id-ID") ?? "-"}`}</strong> : null}
                {notaResult.rows?.length ? (
                  <ul className="nota-rows">
                    {notaResult.rows.map((r, i) => {
                      const row = (r || {}) as Record<string, unknown>;
                      const name = String(row.item ?? row.nama ?? row.name ?? "Bahan");
                      const qty = row.qty ?? row.jumlah ?? "";
                      const price = row.harga ?? row.price ?? row.subtotal;
                      return <li key={i}>{`${name}${qty !== "" ? ` · ${qty}` : ""}${price != null ? ` · Rp${Number(price).toLocaleString("id-ID")}` : ""}`}</li>;
                    })}
                  </ul>
                ) : <p className="hint">Isi nota belum terbaca. Perlu dicek manual, tidak ditebak.</p>}
                <p className="hint">Perlu dicek petugas sebelum dipakai.</p>
              </div>
            )}
            {apiStatus && <p className="hint" role="status">{apiStatus}</p>}
            <button className="btn primary" onClick={() => void submitNota()} disabled={notaSending}>{notaSending ? "Mengirim…" : "Kirim nota"}</button>
          </>
        )}
        {tab === "kamera" && (
          <>
            <h1>Kamera dapur</h1>
            <p className="hint">Daftar kamera, tambah kamera, catat alert, lihat alert live. Gambar hanya pemantauan.</p>
            <button className="btn" onClick={() => void doListCams()}>Muat kamera</button>
            {camList.map((c) => <p key={String(c.id ?? "")} className="hint">{String(c.id ?? "")} · {String(c.zona ?? "")}</p>)}
            <label className="field"><span>ID kamera</span><input value={camForm.id} onChange={(e) => setCamForm({ ...camForm, id: e.target.value })} placeholder="cctv1" /></label>
            <label className="field"><span>Zona</span><input value={camForm.zona} onChange={(e) => setCamForm({ ...camForm, zona: e.target.value })} placeholder="zona-a" /></label>
            <button className="btn primary" onClick={() => void doCreateCam()}>Tambah kamera</button>
            {live.on && <p className="hint" role="status">{`Siaran jalan · ${live.sent} frame terkirim`}</p>}
            <button className="btn" onClick={() => void doCamAlerts()}>Alert per kamera</button>
            <button className="btn" onClick={() => void doIngestAlert()}>Catat alert</button>
            <h2>Alert live</h2>
            <button className="btn" onClick={() => void doLiveAlerts()}>Muat alert live</button>
            {liveAlerts.map((a) => <p key={String(a.id ?? a.alert_id ?? Math.random())} className="hint">{String(a.teks ?? a.text ?? "")} · {String(a.camera_id ?? "")}</p>)}
            {camAlertOut && <p className="msg" role="status">{camAlertOut}</p>}
          </>
        )}
        {tab === "suhu" && (
          <>
            <h1>Kirim suhu cold-chain</h1>
            <p className="hint">Catat suhu yang Anda baca dari termometer. Data sensor otomatis terpisah dari catatan ini.</p>
            {coldMsg && <p className="hint" role="status">{coldMsg}</p>}
            <label className="field"><span>Batch ID</span><input value={coldForm.batch_id} onChange={(e) => setColdForm({ ...coldForm, batch_id: e.target.value })} placeholder="MBG-2026-1202-0042" /></label>
            <label className="field"><span>Suhu °C</span><input type="number" step="any" inputMode="decimal" value={coldForm.suhu_c} onChange={(e) => setColdForm({ ...coldForm, suhu_c: e.target.value })} placeholder="4.5" /></label>
            <label className="field"><span>Waktu catat (kosong = sekarang)</span><input type="datetime-local" value={coldForm.ts} onChange={(e) => setColdForm({ ...coldForm, ts: e.target.value })} /></label>
            <button className="btn primary" onClick={() => void doCold()}>Kirim suhu</button>
          </>
        )}
        {tab === "video" && (
          <>
            <h1>Klip dapur (qc/videos)</h1>
            <h2>Rekam langsung</h2>
            {recState === "rec" ? (
              <button className="btn primary" onClick={doRecStop}>Stop rekam</button>
            ) : (
              <button className="btn primary" onClick={() => void doRecStart()}>Rekam klip</button>
            )}
            {recState === "rec" && <p className="hint" role="status">Merekam… tekan Stop bila cukup.</p>}
            {recState === "siap" && <button className="btn primary" onClick={() => void doRecUpload()}>Unggah hasil rekaman</button>}
            {recErr && <p className="hint" role="alert">{recErr}</p>}
            <h2>Unggah file / digest</h2>
            <label className="field"><span>File klip</span><input type="file" accept="video/*" onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)} /></label>
            <button className="btn primary" onClick={() => void doVideo()}>Unggah klip</button>
            <label className="field"><span>Video ID</span><input value={videoId} onChange={(e) => setVideoId(e.target.value)} /></label>
            <button className="btn" onClick={() => void doVideoResult()}>Lihat hasil kepatuhan</button>{" "}
            <button className="btn" onClick={() => void doVideoDigest()}>Lihat digest</button>{" "}
            <button className="btn" onClick={() => void doPlate()}>Klasifikasi piring</button>
            {videoOut && <p className="msg" role="status">{videoOut}</p>}
          </>
        )}
        {tab === "zona" && (
          <>
            <h1>Zona dapur & AKG</h1>
            <p className="hint">Status zona hanya dari data yang ada. Zona tanpa data ditandai, bukan ditebak.</p>
            <button className="btn" onClick={() => void doZones()}>Status zona</button>
            {zonesOut && <p className="msg" role="alert">{zonesOut}</p>}
            {zonesData?.zones && (
              <ul className="zona-list" aria-label="Status zona dapur">
                {Object.entries(zonesData.zones).map(([id, z]) => (
                  <li key={id} className="zona-row">
                    <span className="zona-nama">{ZONA_LABEL[id] ?? id}</span>
                    <span
                      className="chip"
                      // PRIMITIVE-ALLOW: tone warna zona dinamis runtime dari server
                      style={{ color: `var(--${ZONA_TONE[z.tone ?? "none"]})`, borderColor: `var(--${ZONA_TONE[z.tone ?? "none"]})` }}
                    >
                      {z.tone && z.tone !== "none" ? z.tone : "belum ada data"}
                    </span>
                    {z.text ? <span className="hint">{z.text}</span> : null}
                  </li>
                ))}
              </ul>
            )}
            <h2>AKG per kelompok usia</h2>
            <button className="btn" onClick={() => void doAkg()}>Lihat AKG</button>
            {akgOut && <p className="msg" role="alert">{akgOut}</p>}
            {akgData?.items?.length ? (
              <div className="tabel-wrap">
                <table className="tabel">
                  <caption className="hint">Angka kebutuhan gizi harian (AKG), bukan angka porsi.</caption>
                  <thead>
                    <tr><th scope="col">Usia</th>{ZAT_LABEL.map(([k, l]) => <th key={k} scope="col">{l}</th>)}</tr>
                  </thead>
                  <tbody>
                    {akgData.items.map((it) => (
                      <tr key={`${it.jk ?? ""}-${it.usia_min}-${it.usia_max}`}>
                        <th scope="row">
                          {`${it.usia_min}–${it.usia_max} th`}
                          {it.jk && it.jk !== "semua" ? <span className="hint">{it.jk === "L" ? " (laki-laki)" : " (perempuan)"}</span> : null}
                        </th>
                        {ZAT_LABEL.map(([k]) => <td key={k} className="tnum">{it.zat?.[k] ?? "–"}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            <h2>Lokasi sekolah</h2>
            <button className="btn" onClick={() => void doLocs()}>Muat lokasi sekolah</button>
            {locOut && <p className="msg" role="alert">{locOut}</p>}
            {locData?.items?.length ? (
              <ul className="zona-list" aria-label="Lokasi sekolah">
                {locData.items.map((l, i) => (
                  <li key={String(l.ref_id ?? l.id ?? i)} className="zona-row">
                    <span className="zona-nama">{String(l.ref_id ?? l.id ?? "Sekolah")}</span>
                    <span className="hint tnum">{`${Number(l.lat ?? 0).toFixed(4)}, ${Number(l.lon ?? 0).toFixed(4)}`}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        )}
        {tab === "live" && (
          <>
            <h1>Pantau dapur</h1>
            <p className="hint">Gambar hanya untuk pemantauan, bukan bukti QC. Ukuran gambar menyesuaikan sinyal.</p>
            <LivePreviewDapur broadcast={live} cameraId={siaranId} onPick={setSiaranId} />
            {policy ? <p className="chip">{`Diperbarui paling cepat tiap ${policy.min_interval_s} detik`}</p> : <p className="hint">Memuat pengaturan pantauan…</p>}
            <ul className="m-0 list-none p-0">
              {frames.map((f) => (
                <li key={f.id} className="hint">{`${f.camera_id || "Kamera"} · ${Math.round((f.bytes || 0) / 1024)} KB · ${f.captured_at ? new Date(f.captured_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "-"}`}</li>
              ))}
              {!policy ? (
                <ErrorState title="Pantauan belum diaktifkan" body="Hubungi admin untuk menyalakan pantauan dapur." />
              ) : !frames.length ? (
                <EmptyState title="Belum ada gambar hari ini" body="Gambar akan muncul berkala setelah kamera aktif." />
              ) : (
                <SuccessState title="Pantauan aktif" body={`${frames.length} gambar hari ini.`} />
              )}
            </ul>
            {apiStatus && <p className="hint" role="status">{apiStatus}</p>}
            <DapurLiveCctv dapurId="cctv" />
          </>
        )}
      </main>
      <nav className="bottom-nav" aria-label="Navigasi dapur">
        {NAV_SLOT.some(([, ids]) => ids.includes(tab)) && (
          (NAV_SLOT.find(([, ids]) => ids.includes(tab))?.[1]?.length ?? 0) > 1 && (
            <div className="nav-chips" role="group" aria-label="Pilihan layar">
              {NAV_SLOT.find(([, ids]) => ids.includes(tab))![1].map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-current={tab === id ? "page" : undefined}
                  className="nav-chip"
                  onClick={() => setTab(id)}
                >
                  {TAB_LABEL[id]}
                </button>
              ))}
            </div>
          )
        )}
        <div className="nav-slots">
          {NAV_SLOT.map(([slot, ids]) => {
            const active = ids.includes(tab);
            return (
              <button
                key={slot}
                type="button"
                aria-current={active ? "page" : undefined}
                className={active ? "nav-slot aktif" : "nav-slot"}
                onClick={() => setTab(ids[0])}
              >
                {slot}
              </button>
            );
          })}
        </div>
      </nav>
      <AppFooter />
    </div>
  );
}
