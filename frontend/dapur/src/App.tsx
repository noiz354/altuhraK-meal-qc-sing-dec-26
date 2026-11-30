import { useEffect, useRef, useState } from "react";
import { LangSwitch, t } from "./i18n.js";
import { AppFooter, Clock } from "./shell.js";
import { enqueue, listPending } from "./db.js";
import { uploadPhoto, uploadVoice, requestTtsConfirm, uploadInvoice, type TtsConfirm } from "./api.js";
import { VerdictSchema, type Batch, type Verdict } from "@shared/schemas";
import { PinSchema } from "@shared/forms";
import { useReactMediaRecorder } from "@shared/audio/useAudioRecorder";
import { VoiceWaveform } from "@shared/audio/VoiceWaveform";
import { useConnectivity } from "@shared/networking/useConnectivity";
import { ConnectivityBanner } from "@shared/networking/ConnectivityBanner";
import { EmptyState, ErrorState, SuccessState } from "@shared/states/index";
import { guardedSubmit, stableIdem, resetIdem, saveDraft, loadDraft, clearDraft, SESSION_TTL_MS, SESSION_KEY, isSessionExpired, touchSession } from "@shared/flowGuard";
import { DapurLiveCctv } from "./DapurLiveCctv";

type Tab = "unggah" | "apd" | "nota" | "live";
type PasskeyState = "idle" | "busy" | "ok" | "failed" | "unsupported";

export default function App() {
  const [tab, setTab] = useState<Tab>("unggah");
  const [lock, setLock] = useState(false);
  const [pin, setPin] = useState("");
  const [locked, setLocked] = useState(true);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [kuartal, setKuartal] = useState("Q4");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [queueCount, setQueueCount] = useState(0);
  const [apiStatus, setApiStatus] = useState("");
  // AT-04: konfirmasi suara 2 kalimat setelah voice note tersimpan.
  const [confirmText, setConfirmText] = useState("");
  const [confirmAudio, setConfirmAudio] = useState<string | null>(null);
  const [confirmPesan, setConfirmPesan] = useState("");

  const [apd, setApd] = useState({ kepala: false, mask: false, ceram: false });
  const [timelapse, setTimelapse] = useState<{ count: number; at: string } | null>(null);

  const [notaFile, setNotaFile] = useState<File | null>(null);
  const [notaPreview, setNotaPreview] = useState<string | null>(null);
  const [notaResult, setNotaResult] = useState<{ basis?: string; total_rp?: number; note?: string; rows?: unknown[] } | null>(null);
  const [notaSending, setNotaSending] = useState(false);

  const [policy, setPolicy] = useState<{ policy_version?: string; min_interval_s?: number } | null>(null);
  const [frames, setFrames] = useState<Array<{ id: string; camera_id?: string; rung?: number; bytes?: number; captured_at?: string }>>([]);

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

  // History: tab state direfleksikan ke URL (?tab=) agar hardware back kembali ke tab sebelumnya
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    window.history.replaceState(null, "", url.toString());
  }, [tab]);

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
        setApiStatus("Sesi berakhir (keamanan P4). Masuk PIN lagi.");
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
      setApiStatus("Passkey tidak didukung browser ini — pakai PIN dapur.");
      return;
    }
    try {
      setPasskeyState("busy");
      const cred = await navigator.credentials.get({ publicKey: { challenge: new Uint8Array(32), rpId: location.hostname } });
      if (cred) { setLocked(false); setPasskeyState("ok"); }
      else { setPasskeyState("idle"); setApiStatus("Passkey dibatalkan."); }
    } catch (e) {
      setPasskeyState("failed");
      setApiStatus(`Passkey gagal (${(e as Error).name}) — pakai PIN dapur.`);
    }
  }

  function tryPin() {
    const pinParsed = PinSchema.safeParse(pin);
    if (pinParsed.success) { setLocked(false); setApiStatus("Buka dengan PIN."); }
    else setApiStatus(pinParsed.error.issues[0]?.message ?? "PIN tidak valid.");
  }

  function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setVerdict(null);
  }

  function onNota(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setNotaFile(f);
    setNotaPreview(URL.createObjectURL(f));
    setNotaResult(null);
  }

  async function submit() {
    if (!file) { setApiStatus("Ambil foto dulu."); return; }
    const idem = stableIdem(idemRef);
    // P0: guardedSubmit — klik kedua saat sending diabaikan (aria-live), idem stabil per intent
    return guardedSubmit(sending, setSending, async () => {
      try {
        const { result, error } = await uploadPhoto(file, { idempotencyKey: idem });
        if (error) throw new Error(error);
        const verdictParsed = VerdictSchema.safeParse(result);
        if (!verdictParsed.success) throw new Error("Respons verdict tidak sesuai skema (runtime check).");
        setVerdict(verdictParsed.data);
        setApiStatus("Bukti terkirim.");
        await enqueue({ type: "photo", idem, verdict: verdictParsed.data.verdict, kuartal, note }).catch(() => {});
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
        setApiStatus(`Gagal: ${(e as Error).message} — tersimpan di antrean lokal.`);
        await enqueue({ type: "photo", idem, error: (e as Error).message, kuartal }).catch(() => {});
        // idem tidak direset saat gagal persisten — retry dengan key sama mengembalikan 200 idempotent
      }
    }, () => setApiStatus("Sedang mengirim… ditunggu dulu."));
  }

  async function submitNota() {
    if (!notaFile) { setApiStatus("Pilih foto nota dulu."); return; }
    setNotaSending(true);
    const idem = crypto.randomUUID?.() || `idem-${Date.now()}`;
    try {
      const { result, error } = await uploadInvoice(notaFile, idem);
      if (error) throw new Error(error);
      const parsed = result && typeof result === "object" ? (result as { basis?: string; total_rp?: number; note?: string; rows?: unknown[] }) : null;
      if (!parsed) throw new Error("Respons nota tidak sesuai skema.");
      setNotaResult(parsed);
      setApiStatus("Nota terkirim.");
      await enqueue({ type: "invoice", idem, basis: parsed.basis }).catch(() => {});
    } catch (e) { setApiStatus(`Gagal: ${(e as Error).message}`); }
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
      setApiStatus(`Timelapse ${framesArr.length} frame tercatat (monitoring_only).`);
    } catch { setApiStatus("Kamera tidak tersedia — timelapse manual."); }
  }

  if (locked) {
    return (
      <div className="phone">
        <div className="statusbar"><Clock compact /><span>82</span></div>
        <ConnectivityBanner online={online} />
        <div style={{ padding: 24, textAlign: "center" }}>
          <strong>D2</strong>
          <h2>Dapur 02</h2>
          <p className="hint">Sesi terkunci</p>
          <button className="btn primary" onClick={() => void tryPasskey()} disabled={passkeyState === "busy"}>
            {passkeyState === "busy" ? "Menunggu passkey…" : "Buka dengan wajah/jari (passkey)"}
          </button>
          <div style={{ marginTop: 12 }}>
            <input type="password" inputMode="numeric" placeholder="PIN dapur" value={pin} onChange={(e) => setPin(e.target.value)} />
            <button className="btn" onClick={tryPin}>Pakai PIN dapur</button>
          </div>
          <p className="hint">Biometrik diproses perangkat (passkey). Tidak ada foto/template di server.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="phone">
      <div className="statusbar"><Clock compact /><span>82</span></div>
      <ConnectivityBanner online={online} />
      <div className="app-head">
        <div><strong>Dapur 02</strong><br /><span className="hint">PIN dapur · sesi aktif</span></div>
        <span className="chip">Antrean {queueCount}</span>
      </div>
      <nav style={{ display: "flex", gap: 6, padding: "8px 16px", borderBottom: "1px solid var(--border)" }}>
        {([["unggah", "Unggah"], ["apd", "APD"], ["nota", "Nota"], ["live", "Live"]] as [Tab, string][]).map(([id, label]) => (
          <button key={id} className="btn" style={{ minHeight: 44, background: tab === id ? "var(--primary)" : "var(--card)", color: tab === id ? "var(--on-primary)" : "var(--fg)" }} onClick={() => setTab(id)}>{label}</button>
        ))}
      <Clock compact /><LangSwitch /></nav>
      <div className="phone-body">
        {tab === "unggah" && (
          <>
            <p className="hint">MBG-2026-11-27-A · SDN 05</p>
            <h1>Unggah bukti</h1>
            <p>Tangan basah? Tombol besar, tanpa mengetik.</p>
            <button
              className="shot"
              onClick={() => {
                const el = document.getElementById("photo-file") as HTMLInputElement | null;
                el?.click();
              }}
            >
              {preview ? <img src={preview} alt="Foto ompreng" /> : <><strong>Ambil foto ompreng</strong><br /><span className="hint">Cahaya cukup · fokus ke sisa makanan</span></>}
            </button>
            <input id="photo-file" type="file" accept="image/*" capture="environment" hidden onChange={onPhoto} />
            <fieldset className="quarters">
              <legend>Kuartal dengan sisa terbanyak</legend>
              {["Q1", "Q2", "Q3", "Q4"].map((q) => (
                <label key={q}>
                  <input type="radio" name="q" value={q} checked={kuartal === q} onChange={() => setKuartal(q)} />
                  <span>{q}</span>
                </label>
              ))}
            </fieldset>
            <button className="voice" onClick={() => (voiceState === "rec" ? recorder.stopRecording() : void recorder.startRecording())} aria-pressed={voiceState === "rec"}>
              <span>{voiceState === "rec" ? "● Merekam… klik untuk berhenti" : voiceState === "done" ? "✓ Rekaman siap" : "Rekam pesan suara"}</span>
            </button>
            {voiceState === "rec" && <VoiceWaveform />}
            {confirmText && (
              <div className="verdict" role="status">
                <strong>{confirmText}</strong>
                <p className="hint">Konfirmasi suara: dengarkan, atau tekan putar bila otomatis diblokir.</p>
                {confirmPesan && <p className="hint">{confirmPesan}</p>}
                {confirmAudio && (
                  <audio controls src={confirmAudio} style={{ width: "100%", minHeight: 48 }}>
                    Putar konfirmasi suara
                  </audio>
                )}
              </div>
            )}
            <label style={{ display: "block", marginTop: 12 }}>
              <span className="hint">Catatan (opsional)</span>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Contoh: lauk terasa asin, nasi sisa banyak" />
            </label>
            {verdict && (
              <div className={`verdict ${verdict.verdict}`}>
                <strong>{verdict.verdict}</strong> · confidence {verdict.confidence?.toFixed(2) ?? "—"}
                {verdict.evidence?.length ? <p>{verdict.evidence.join(" · ")}</p> : <p className="hint">Tanpa evidence → needs_review (P4).</p>}
                {verdict.reasons?.length ? <p className="hint">Alasan: {verdict.reasons.join(", ")}</p> : null}
                <p className="hint">model {verdict.model} · {verdict.prompt_version}</p>
              </div>
            )}
            {apiStatus && <p className="hint" role="status">{apiStatus}</p>}
            <button className="btn primary" onClick={() => void submit()} disabled={sending}>{sending ? "Mengirim…" : "Kirim bukti"}</button>
            <p className="hint">Bukti masuk antrean; aman saat sinyal buruk.</p>
          </>
        )}
        {tab === "apd" && (
          <>
            <h1>APD & timelapse</h1>
            <p className="hint">Penutup kepala + timelapse sebelum/sesudah masak (F03/D03).</p>
            {(Object.entries(apd) as [string, boolean][]).map(([k, v]) => (
              <label key={k} style={{ display: "block", padding: 12, borderBottom: "1px solid var(--border)" }}>
                <input type="checkbox" checked={v} onChange={(e) => setApd({ ...apd, [k]: e.target.checked })} /> {k === "kepala" ? "Penutup kepala" : k === "mask" ? "Masker" : "Ceramah/kebersihan"}
              </label>
            ))}
            <p style={{ marginTop: 16 }}><button className="btn primary" onClick={() => void captureTimelapse()}>Rekam timelapse (5 frame)</button></p>
            {timelapse && <p className="hint">Timelapse {timelapse.count} frame · {timelapse.at}</p>}
            {apiStatus && <p className="hint" role="status">{apiStatus}</p>}
          </>
        )}
        {tab === "nota" && (
          <>
            <h1>Nota supplier (OCR)</h1>
            <p className="hint">Foto nota → baris terstruktur; total tidak final sampai konfirmasi (P4).</p>
            <button
              className="shot"
              onClick={() => {
                const el = document.getElementById("nota-file") as HTMLInputElement | null;
                el?.click();
              }}
            >
              {notaPreview ? <img src={notaPreview} alt="Foto nota" /> : <><strong>Foto nota</strong><br /><span className="hint">Beras 25 kg · klik untuk pilih</span></>}
            </button>
            <input id="nota-file" type="file" accept="image/*" capture="environment" hidden onChange={onNota} />
            {notaResult && (
              <div className="verdict WARN">
                <strong>basis: {notaResult.basis}</strong> · total Rp{notaResult.total_rp?.toLocaleString("id-ID")}
                <p className="hint">{notaResult.note}</p>
                {notaResult.rows?.map((r, i) => <p key={i} className="hint">{JSON.stringify(r)}</p>)}
              </div>
            )}
            {apiStatus && <p className="hint" role="status">{apiStatus}</p>}
            <button className="btn primary" onClick={() => void submitNota()} disabled={notaSending}>{notaSending ? "Mengirim…" : "Kirim nota"}</button>
          </>
        )}
        {tab === "live" && (
          <>
            <h1>Live pantau (D05)</h1>
            <p className="hint">Pemantauan — bukan bukti QC. Chip rung dari server.</p>
            {policy ? <p className="chip">policy {policy.policy_version} · min {policy.min_interval_s} dtk</p> : <p className="hint">Memuat policy…</p>}
            <ul style={{ listStyle: "none", padding: 0 }}>
              {frames.map((f) => (
                <li key={f.id} className="hint">{f.camera_id || "cam"} · rung {f.rung} · {f.bytes} B · {f.captured_at}</li>
              ))}
              {!policy ? (
                <ErrorState title="Fitur live belum diaktifkan" body="LIVE_ENABLED belum aktif di server. Hubungi admin infra (ADR-0005 snapshot, bukan WebRTC)." />
              ) : !frames.length ? (
                <EmptyState title="Belum ada frame hari ini" body="Policy aktif — kamera akan memutar snapshot setiap interval server." action={<span className="chip">policy {policy.policy_version} · min {policy.min_interval_s} dtk</span>} />
              ) : (
                <SuccessState title="Live aktif" body={`${frames.length} frame dari server.`} />
              )}
            </ul>
            {apiStatus && <p className="hint" role="status">{apiStatus}</p>}
            <DapurLiveCctv dapurId="sppg-01" />
          </>
        )}
      </div>
      <AppFooter />
    </div>
  );
}
